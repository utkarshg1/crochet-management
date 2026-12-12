import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb, todayISO } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
	await ensureDb();
	const filter = url.searchParams.get('status') || 'All';
	const q = (url.searchParams.get('q') || '').trim();
	const highlight = url.searchParams.get('highlight') || '';

	let sql = `SELECT o.*, c.first_name as cust_first, c.last_name as cust_last, c.contact as cust_contact
		FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE 1=1`;
	const args: any[] = [];
	if (filter && filter !== 'All') { sql += ` AND o.status = ?`; args.push(filter); }
	if (q) { sql += ` AND (lower(o.customer_name) LIKE ? OR lower(o.product_notes) LIKE ? OR lower(o.contact_channel) LIKE ? OR lower(COALESCE(c.first_name,'')) LIKE ? OR lower(COALESCE(c.last_name,'')) LIKE ?)`; const like = `%${q.toLowerCase()}%`; args.push(like, like, like, like, like); }
	sql += ` ORDER BY CASE o.status WHEN 'New' THEN 0 WHEN 'In Progress' THEN 1 WHEN 'Ready' THEN 2 WHEN 'Delivered' THEN 3 ELSE 4 END, CASE WHEN o.due_date IS NULL THEN 1 ELSE 0 END, o.due_date ASC, o.id DESC`;
	const [res, itemsRes, products, customers] = await Promise.all([
		db.execute({ sql, args }),
		db.execute(`SELECT id, order_id, product_id, product_name, quantity, unit_price, line_total FROM order_items ORDER BY id ASC`),
		db.execute(`SELECT id, title, default_price, ready_stock, product_type FROM products ORDER BY title ASC`),
		db.execute(`SELECT id, first_name, last_name, contact FROM customers ORDER BY first_name ASC, last_name ASC`)
	]);
	const itemsByOrder = new Map<number, any[]>();
	for (const it of itemsRes.rows as any[]) {
		const k = Number(it.order_id);
		if (!itemsByOrder.has(k)) itemsByOrder.set(k, []);
		itemsByOrder.get(k)!.push(it);
	}
	const orders = (res.rows as any[]).map((o) => ({ ...o, items: itemsByOrder.get(Number(o.id)) || [] }));
	return { orders, filter, q, highlight, today: todayISO(), products: products.rows as any[], customers: customers.rows as any[] };
};

export const actions: Actions = {
	save: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const customer_id_raw = String(fd.get('customer_id') || '').trim();
		const customer_id = customer_id_raw ? Number(customer_id_raw) : null;
		let customer_name = String(fd.get('customer_name') || '').trim();
		if (customer_id) {
			const c = await db.execute({ sql: `SELECT first_name, last_name FROM customers WHERE id=?`, args: [customer_id] });
			const row = c.rows[0] as any;
			if (row) customer_name = [row.first_name, row.last_name].filter(Boolean).join(' ');
		}
		if (!customer_name) return fail(400, { message: 'Customer is required' });

		// line items (optional)
		const itemNames = fd.getAll('item_name').map((v) => String(v || '').trim());
		const itemProductIds = fd.getAll('item_product_id').map((v) => String(v || '').trim());
		const itemQtys = fd.getAll('item_qty').map((v) => Math.max(1, Number(v || 1)));
		const itemPrices = fd.getAll('item_price').map((v) => Number(v || 0));
		const items = itemNames.map((name, i) => {
			const quantity = itemQtys[i] ?? 1;
			const unit_price = itemPrices[i] ?? 0;
			const product_id_raw = itemProductIds[i] || '';
			return {
				product_id: product_id_raw ? Number(product_id_raw) : null,
				product_name: name,
				quantity,
				unit_price,
				line_total: Number((quantity * unit_price).toFixed(2))
			};
		}).filter((it) => it.product_name || it.product_id);

		// if product selected but no name typed, fill from products table
		for (const it of items) {
			if (!it.product_name && it.product_id) {
				const p = await db.execute({ sql: `SELECT title FROM products WHERE id=?`, args: [it.product_id] });
				it.product_name = String((p.rows[0] as any)?.title || 'Product');
			}
		}
		const cleanItems = items.filter((it) => it.product_name);
		const itemsTotal = cleanItems.reduce((a, it) => a + it.line_total, 0);
		const total_price_input = Number(fd.get('total_price') || 0);
		const total_price = cleanItems.length > 0 ? itemsTotal : total_price_input;

			const shipping_charge = Math.max(0, Number(fd.get('shipping_charge') || 0));
		const data = {
			customer_name,
			contact_channel: String(fd.get('contact_channel') || '').trim() || null,
			product_notes: String(fd.get('product_notes') || '').trim() || null,
			due_date: String(fd.get('due_date') || '').trim() || null,
			advance_paid: Number(fd.get('advance_paid') || 0),
			total_price: Number((total_price + shipping_charge).toFixed(2)),
			shipping_charge,
			status: String(fd.get('status') || 'New'),
			customer_id
		};

		let orderId = id ? Number(id) : 0;
		if (id) {
			await db.execute({ sql: `UPDATE orders SET customer_name=?, contact_channel=?, product_notes=?, due_date=?, advance_paid=?, total_price=?, shipping_charge=?, status=?, customer_id=? WHERE id=?`,
				args: [data.customer_name, data.contact_channel, data.product_notes, data.due_date, data.advance_paid, data.total_price, data.shipping_charge, data.status, data.customer_id, orderId] });
			await db.execute({ sql: `DELETE FROM order_items WHERE order_id=?`, args: [orderId] });
		} else {
			const ins = await db.execute({ sql: `INSERT INTO orders (customer_name, contact_channel, product_notes, due_date, advance_paid, total_price, shipping_charge, status, customer_id) VALUES (?,?,?,?,?,?,?,?,?)`,
				args: [data.customer_name, data.contact_channel, data.product_notes, data.due_date, data.advance_paid, data.total_price, data.shipping_charge, data.status, data.customer_id] });
			orderId = Number(ins.lastInsertRowid);
		}
		for (const it of cleanItems) {
			await db.execute({ sql: `INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, line_total) VALUES (?,?,?,?,?,?)`,
				args: [orderId, it.product_id, it.product_name, it.quantity, it.unit_price, it.line_total] });
		}
		return { ok: true };
	},
	setStatus: async ({ request }) => { await ensureDb(); const fd = await request.formData(); await db.execute({ sql: `UPDATE orders SET status=? WHERE id=?`, args: [String(fd.get('status')), Number(fd.get('id'))] }); return { ok: true }; },
	delete: async ({ request }) => { await ensureDb(); const fd = await request.formData(); const id = Number(fd.get('id')); await db.execute({ sql: `DELETE FROM order_items WHERE order_id=?`, args: [id] }); await db.execute({ sql: `DELETE FROM orders WHERE id=?`, args: [id] }); return { ok: true }; },
	addTaskForOrder: async ({ request }) => {
		await ensureDb(); const fd = await request.formData(); const orderId = Number(fd.get('id'));
		const name = String(fd.get('customer_name') || 'order'); const note = String(fd.get('product_notes') || '').trim();
		const title = `Follow up: ${name}${note ? ' - ' + note.slice(0, 40) : ''}`;
		await db.execute({ sql: `INSERT INTO tasks (title, category, order_id, due_date) VALUES (?,?,?,?)`, args: [title, 'Making', orderId, String(fd.get('due_date') || '') || null] });
		return { ok: true, taskAdded: true };
	},
	convertToSale: async ({ request }) => {
		await ensureDb(); const fd = await request.formData();
		const orderId = Number(fd.get('id'));
		const amount = Number(fd.get('amount') || 0);
		const totalInput = Number(fd.get('total_amount') || amount);
		const date = String(fd.get('date') || todayISO());
		const fallbackName = String(fd.get('product_name') || 'Order');
		const paymentMode = String(fd.get('payment_mode') || 'Cash');
		const paymentStatus = String(fd.get('payment_status') || 'Paid');
		const customerIdRaw = String(fd.get('customer_id') || '').trim();
		const customer_id = customerIdRaw ? Number(customerIdRaw) : null;

		const itemsRes = await db.execute({ sql: `SELECT product_id, product_name, quantity, unit_price, line_total FROM order_items WHERE order_id=? ORDER BY id ASC`, args: [orderId] });
		const items = (itemsRes.rows as any[]).map((it) => ({
			product_id: it.product_id == null ? null : Number(it.product_id),
			product_name: String(it.product_name || 'Order'),
			quantity: Math.max(1, Number(it.quantity || 1)),
			line_total: Number(it.line_total || 0)
		}));

		const shipRow = (await db.execute({ sql: `SELECT shipping_charge FROM orders WHERE id=?`, args: [orderId] })).rows[0] as any;
		const ship = Number(shipRow?.shipping_charge || 0);
		const rows = items.length > 0 ? [...items] : [{ product_id: null, product_name: fallbackName, quantity: 1, line_total: Math.max(0, totalInput - ship) }];
		if (ship > 0) rows.push({ product_id: null, product_name: 'Shipping charges', quantity: 1, line_total: ship });
		const rowsTotal = rows.reduce((a, r) => a + (Number(r.line_total) || 0), 0) || totalInput || amount;
		let remaining = amount;

		for (let i = 0; i < rows.length; i++) {
			const r = rows[i];
			const lineTotal = Number(r.line_total || 0);
			let received = 0;
			if (paymentStatus === 'Paid') received = lineTotal;
			else if (paymentStatus === 'Pending') received = 0;
			else {
				// Partial: allocate proportionally; last row gets remainder
				if (i === rows.length - 1) received = Math.max(0, Number(remaining.toFixed(2)));
				else {
					const share = rowsTotal > 0 ? (lineTotal / rowsTotal) * amount : 0;
					received = Math.min(lineTotal, Math.max(0, Number(share.toFixed(2))));
					remaining = Number((remaining - received).toFixed(2));
				}
			}
			const status = received >= lineTotal && lineTotal > 0 ? 'Paid' : received <= 0 ? 'Pending' : 'Partial';
			await db.execute({ sql: `INSERT INTO sales (date, order_id, product_id, product_name, quantity, amount_received, payment_mode, payment_status, customer_id, total_amount) VALUES (?,?,?,?,?,?,?,?,?,?)`,
				args: [date, orderId, r.product_id, r.product_name, r.quantity, received, paymentMode, status, customer_id, lineTotal] });
			if (r.product_id) {
				const p = await db.execute({ sql: `SELECT product_type FROM products WHERE id=?`, args: [r.product_id] });
				if ((p.rows[0] as any)?.product_type === 'Ready-Made') {
					await db.execute({ sql: `UPDATE products SET ready_stock = MAX(0, ready_stock - ?) WHERE id=?`, args: [r.quantity, r.product_id] });
				}
			}
		}
		await db.execute({ sql: `UPDATE orders SET status='Delivered' WHERE id=?`, args: [orderId] });
		return { ok: true, converted: true };
	}
};
