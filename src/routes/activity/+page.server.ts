import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb, todayISO } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
	await ensureDb();
	const tab = url.searchParams.get('tab') || 'sales';
	const [purchasesRes, salesRes, yarnsRes, productsRes, ordersRes] = await Promise.all([
		db.execute(`SELECT p.*, y.name as yarn_name, y.unit as yarn_unit FROM purchases p LEFT JOIN yarns y ON y.id = p.yarn_id ORDER BY p.date DESC, p.id DESC LIMIT 100`),
		db.execute(`SELECT s.*, o.customer_name as order_customer FROM sales s LEFT JOIN orders o ON o.id = s.order_id ORDER BY s.date DESC, s.id DESC LIMIT 100`),
		db.execute(`SELECT id, name, unit, color, quantity, cost_per_unit FROM yarns ORDER BY name ASC`),
		db.execute(`SELECT id, title, default_price, ready_stock, product_type FROM products ORDER BY title ASC`),
		db.execute(`SELECT id, customer_name, product_notes, total_price FROM orders WHERE status IN ('New','In Progress','Ready','Delivered') ORDER BY id DESC LIMIT 100`)
	]);

	const monthStart = new Date();
	const ms = new Date(monthStart.getFullYear(), monthStart.getMonth(), 1).toISOString().slice(0, 10);
	const monthSales = (salesRes.rows as any[]).filter((r) => String(r.date) >= ms).reduce((a, r) => a + Number(r.amount_received || 0), 0);
	const monthSpend = (purchasesRes.rows as any[]).filter((r) => String(r.date) >= ms).reduce((a, r) => a + Number(r.total_cost || 0), 0);

	return {
		tab,
		today: todayISO(),
		purchases: purchasesRes.rows as any[],
		sales: salesRes.rows as any[],
		yarns: yarnsRes.rows as any[],
		products: productsRes.rows as any[],
		orders: ordersRes.rows as any[],
		monthSales,
		monthSpend
	};
};

export const actions: Actions = {
	savePurchase: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const date = String(fd.get('date') || todayISO());
		const supplier = String(fd.get('supplier') || '').trim() || null;
		const quantity = Number(fd.get('quantity') || 0);
		const total_cost = Number(fd.get('total_cost') || 0);
		const notes = String(fd.get('notes') || '').trim() || null;

		// inline yarn creation
		let yarnId: number | null = null;
		const yarnMode = String(fd.get('yarn_mode') || 'existing');
		if (yarnMode === 'new') {
			const newName = String(fd.get('new_yarn_name') || '').trim();
			if (newName) {
				const unit = String(fd.get('new_yarn_unit') || 'skeins');
				const costPerUnit = quantity > 0 ? total_cost / quantity : 0;
				const ins = await db.execute({ sql: `INSERT INTO yarns (name, unit, quantity, cost_per_unit) VALUES (?,?,?,?)`, args: [newName, unit, 0, costPerUnit] });
				yarnId = Number(ins.lastInsertRowid);
			}
		} else {
			const raw = String(fd.get('yarn_id') || '').trim();
			yarnId = raw ? Number(raw) : null;
		}

		if (!id) {
			// new purchase: increment stock and update cost
			await db.execute({ sql: `INSERT INTO purchases (date, supplier, yarn_id, quantity, total_cost, notes) VALUES (?,?,?,?,?,?)`,
				args: [date, supplier, yarnId, quantity, total_cost, notes] });
			if (yarnId && quantity > 0) {
				const unitCost = total_cost / quantity;
				await db.execute({ sql: `UPDATE yarns SET quantity = quantity + ?, cost_per_unit = ? WHERE id = ?`, args: [quantity, unitCost, yarnId] });
			}
		} else {
			// edit: adjust stock by delta (simple approach: reverse old, apply new)
			const old = await db.execute({ sql: `SELECT yarn_id, quantity FROM purchases WHERE id = ?`, args: [Number(id)] });
			const oldRow = old.rows[0] as any;
			if (oldRow?.yarn_id && Number(oldRow.quantity) > 0) {
				await db.execute({ sql: `UPDATE yarns SET quantity = MAX(0, quantity - ?) WHERE id = ?`, args: [Number(oldRow.quantity), Number(oldRow.yarn_id)] });
			}
			await db.execute({ sql: `UPDATE purchases SET date=?, supplier=?, yarn_id=?, quantity=?, total_cost=?, notes=? WHERE id=?`,
				args: [date, supplier, yarnId, quantity, total_cost, notes, Number(id)] });
			if (yarnId && quantity > 0) {
				const unitCost = total_cost / quantity;
				await db.execute({ sql: `UPDATE yarns SET quantity = quantity + ?, cost_per_unit = ? WHERE id = ?`, args: [quantity, unitCost, yarnId] });
			}
		}
		return { ok: true };
	},
	deletePurchase: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = Number(fd.get('id'));
		const old = await db.execute({ sql: `SELECT yarn_id, quantity FROM purchases WHERE id=?`, args: [id] });
		const row = old.rows[0] as any;
		if (row?.yarn_id && Number(row.quantity) > 0) {
			await db.execute({ sql: `UPDATE yarns SET quantity = MAX(0, quantity - ?) WHERE id=?`, args: [Number(row.quantity), Number(row.yarn_id)] });
		}
		await db.execute({ sql: `DELETE FROM purchases WHERE id=?`, args: [id] });
		return { ok: true };
	},
	saveSale: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const date = String(fd.get('date') || todayISO());
		const orderIdRaw = String(fd.get('order_id') || '').trim();
		const order_id = orderIdRaw ? Number(orderIdRaw) : null;
		const productIdRaw = String(fd.get('product_id') || '').trim();
		const product_id = productIdRaw ? Number(productIdRaw) : null;
		const product_name = String(fd.get('product_name') || '').trim() || null;
		const quantity = Math.max(1, Number(fd.get('quantity') || 1));
		const amount_received = Number(fd.get('amount_received') || 0);
		const payment_mode = String(fd.get('payment_mode') || '').trim() || null;
		const payment_status = String(fd.get('payment_status') || 'Paid');

		if (!id) {
			await db.execute({ sql: `INSERT INTO sales (date, order_id, product_id, product_name, quantity, amount_received, payment_mode, payment_status) VALUES (?,?,?,?,?,?,?,?)`,
				args: [date, order_id, product_id, product_name, quantity, amount_received, payment_mode, payment_status] });
			// decrement ready stock for ready-made product
			if (product_id) {
				const p = await db.execute({ sql: `SELECT product_type FROM products WHERE id=?`, args: [product_id] });
				const pt = (p.rows[0] as any)?.product_type;
				if (pt === 'Ready-Made') {
					await db.execute({ sql: `UPDATE products SET ready_stock = MAX(0, ready_stock - ?) WHERE id=?`, args: [quantity, product_id] });
				}
			}
		} else {
			// simple edit: reverse old product decrement then apply new
			const old = await db.execute({ sql: `SELECT product_id, quantity FROM sales WHERE id=?`, args: [Number(id)] });
			const oldRow = old.rows[0] as any;
			if (oldRow?.product_id) {
				const p = await db.execute({ sql: `SELECT product_type FROM products WHERE id=?`, args: [Number(oldRow.product_id)] });
				if ((p.rows[0] as any)?.product_type === 'Ready-Made') {
					await db.execute({ sql: `UPDATE products SET ready_stock = ready_stock + ? WHERE id=?`, args: [Number(oldRow.quantity || 1), Number(oldRow.product_id)] });
				}
			}
			await db.execute({ sql: `UPDATE sales SET date=?, order_id=?, product_id=?, product_name=?, quantity=?, amount_received=?, payment_mode=?, payment_status=? WHERE id=?`,
				args: [date, order_id, product_id, product_name, quantity, amount_received, payment_mode, payment_status, Number(id)] });
			if (product_id) {
				const p = await db.execute({ sql: `SELECT product_type FROM products WHERE id=?`, args: [product_id] });
				if ((p.rows[0] as any)?.product_type === 'Ready-Made') {
					await db.execute({ sql: `UPDATE products SET ready_stock = MAX(0, ready_stock - ?) WHERE id=?`, args: [quantity, product_id] });
				}
			}
		}
		return { ok: true };
	},
	deleteSale: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = Number(fd.get('id'));
		const old = await db.execute({ sql: `SELECT product_id, quantity FROM sales WHERE id=?`, args: [id] });
		const row = old.rows[0] as any;
		if (row?.product_id) {
			const p = await db.execute({ sql: `SELECT product_type FROM products WHERE id=?`, args: [Number(row.product_id)] });
			if ((p.rows[0] as any)?.product_type === 'Ready-Made') {
				await db.execute({ sql: `UPDATE products SET ready_stock = ready_stock + ? WHERE id=?`, args: [Number(row.quantity || 1), Number(row.product_id)] });
			}
		}
		await db.execute({ sql: `DELETE FROM sales WHERE id=?`, args: [id] });
		return { ok: true };
	}
};


