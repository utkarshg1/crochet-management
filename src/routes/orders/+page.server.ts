import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb, todayISO } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
	await ensureDb();
	const filter = url.searchParams.get('status') || 'All';
	const q = (url.searchParams.get('q') || '').trim();
	const highlight = url.searchParams.get('highlight') || '';

	let sql = `SELECT * FROM orders WHERE 1=1`;
	const args: any[] = [];
	if (filter && filter !== 'All') { sql += ` AND status = ?`; args.push(filter); }
	if (q) { sql += ` AND (lower(customer_name) LIKE ? OR lower(product_notes) LIKE ? OR lower(contact_channel) LIKE ?)`; const like = `%${q.toLowerCase()}%`; args.push(like, like, like); }
	sql += ` ORDER BY CASE status WHEN 'New' THEN 0 WHEN 'In Progress' THEN 1 WHEN 'Ready' THEN 2 WHEN 'Delivered' THEN 3 ELSE 4 END, CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC, id DESC`;
	const res = await db.execute({ sql, args });

	const products = await db.execute(`SELECT id, title, default_price, ready_stock, product_type FROM products ORDER BY title ASC`);
	return { orders: res.rows as any[], filter, q, highlight, today: todayISO(), products: products.rows as any[] };
};

export const actions: Actions = {
	save: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const customer_name = String(fd.get('customer_name') || '').trim();
		if (!customer_name) return fail(400, { message: 'Customer name is required' });
		const data = {
			customer_name,
			contact_channel: String(fd.get('contact_channel') || '').trim() || null,
			product_notes: String(fd.get('product_notes') || '').trim() || null,
			due_date: String(fd.get('due_date') || '').trim() || null,
			advance_paid: Number(fd.get('advance_paid') || 0),
			total_price: Number(fd.get('total_price') || 0),
			status: String(fd.get('status') || 'New')
		};
		if (id) {
			await db.execute({ sql: `UPDATE orders SET customer_name=?, contact_channel=?, product_notes=?, due_date=?, advance_paid=?, total_price=?, status=? WHERE id=?`,
				args: [data.customer_name, data.contact_channel, data.product_notes, data.due_date, data.advance_paid, data.total_price, data.status, Number(id)] });
		} else {
			await db.execute({ sql: `INSERT INTO orders (customer_name, contact_channel, product_notes, due_date, advance_paid, total_price, status) VALUES (?,?,?,?,?,?,?)`,
				args: [data.customer_name, data.contact_channel, data.product_notes, data.due_date, data.advance_paid, data.total_price, data.status] });
		}
		return { ok: true };
	},
	setStatus: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		await db.execute({ sql: `UPDATE orders SET status=? WHERE id=?`, args: [String(fd.get('status')), Number(fd.get('id'))] });
		return { ok: true };
	},
	delete: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		await db.execute({ sql: `DELETE FROM orders WHERE id=?`, args: [Number(fd.get('id'))] });
		return { ok: true };
	},
	addTaskForOrder: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const orderId = Number(fd.get('id'));
		const name = String(fd.get('customer_name') || 'order');
		const note = String(fd.get('product_notes') || '').trim();
		const title = `Follow up: ${name}${note ? ' — ' + note.slice(0, 40) : ''}`;
		await db.execute({ sql: `INSERT INTO tasks (title, category, order_id, due_date) VALUES (?,?,?,?)`, args: [title, 'Making', orderId, String(fd.get('due_date') || '') || null] });
		return { ok: true, taskAdded: true };
	},
	convertToSale: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const orderId = Number(fd.get('id'));
		const amount = Number(fd.get('amount') || 0);
		const date = String(fd.get('date') || todayISO());
		const productName = String(fd.get('product_name') || 'Order');
		const paymentMode = String(fd.get('payment_mode') || 'Cash');
		const paymentStatus = String(fd.get('payment_status') || 'Paid');
		await db.execute({ sql: `INSERT INTO sales (date, order_id, product_name, quantity, amount_received, payment_mode, payment_status) VALUES (?,?,?,?,?,?,?)`,
			args: [date, orderId, productName, 1, amount, paymentMode, paymentStatus] });
		await db.execute({ sql: `UPDATE orders SET status='Delivered' WHERE id=?`, args: [orderId] });
		return { ok: true, converted: true };
	}
};


