import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
	await ensureDb();
	const filter = url.searchParams.get('filter') || 'All';
	const q = (url.searchParams.get('q') || '').trim().toLowerCase();
	let sql = `SELECT y.*, c.name as category_name FROM yarns y LEFT JOIN categories c ON c.id = y.category_id`;
	const args: any[] = [];
	if (filter === 'Low Stock') sql += ` WHERE y.quantity <= y.low_stock_threshold`;
	else if (filter === 'In Stock') sql += ` WHERE y.quantity > y.low_stock_threshold`;
	sql += ` ORDER BY (y.quantity <= y.low_stock_threshold) DESC, y.name ASC`;
	const [res, catRes] = await Promise.all([
		db.execute({ sql, args }),
		db.execute(`SELECT id, name FROM categories ORDER BY lower(name) ASC`)
	]);
	let yarns = res.rows as any[];
	if (q) yarns = yarns.filter((y) => [y.name, y.brand, y.color, y.fiber_weight, y.product_code, y.item_type, y.category_name].some((v) => String(v || '').toLowerCase().includes(q)));
	return { yarns, categories: catRes.rows as any[], filter, q };
};

export const actions: Actions = {
	save: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const name = String(fd.get('name') || '').trim();
		if (!name) return fail(400, { message: 'Name is required' });
		const categoryIdRaw = String(fd.get('category_id') || '').trim();
		const category_id = categoryIdRaw ? Number(categoryIdRaw) : null;
		let category_name: string | null = null;
		if (category_id) {
			const cat = await db.execute({ sql: `SELECT name FROM categories WHERE id=?`, args: [category_id] });
			category_name = (cat.rows[0] as any)?.name ? String((cat.rows[0] as any).name) : null;
		}
		// keep item_type in sync for existing analytics/records
		const item_type = category_name || 'Uncategorized';
		const payload = {
			name,
			brand: String(fd.get('brand') || '').trim() || null,
			color: String(fd.get('color') || '').trim() || null,
			fiber_weight: String(fd.get('fiber_weight') || '').trim() || null,
			quantity: Number(fd.get('quantity') || 0),
			unit: String(fd.get('unit') || 'skeins'),
			cost_per_unit: Number(fd.get('cost_per_unit') || 0),
			low_stock_threshold: Number(fd.get('low_stock_threshold') || 0),
			product_code: String(fd.get('product_code') || '').trim() || null,
			item_type,
			category_id
		};
		if (id) {
			await db.execute({ sql: `UPDATE yarns SET name=?, brand=?, color=?, fiber_weight=?, quantity=?, unit=?, cost_per_unit=?, low_stock_threshold=?, product_code=?, item_type=?, category_id=? WHERE id=?`,
				args: [payload.name, payload.brand, payload.color, payload.fiber_weight, payload.quantity, payload.unit, payload.cost_per_unit, payload.low_stock_threshold, payload.product_code, payload.item_type, payload.category_id, Number(id)] });
		} else {
			await db.execute({ sql: `INSERT INTO yarns (name, brand, color, fiber_weight, quantity, unit, cost_per_unit, low_stock_threshold, product_code, item_type, category_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
				args: [payload.name, payload.brand, payload.color, payload.fiber_weight, payload.quantity, payload.unit, payload.cost_per_unit, payload.low_stock_threshold, payload.product_code, payload.item_type, payload.category_id] });
		}
		return { ok: true };
	},
	adjust: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = Number(fd.get('id'));
		const delta = Number(fd.get('delta'));
		await db.execute({ sql: `UPDATE yarns SET quantity = MAX(0, quantity + ?) WHERE id = ?`, args: [delta, id] });
		return { ok: true };
	},
	delete: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		await db.execute({ sql: `DELETE FROM yarns WHERE id=?`, args: [Number(fd.get('id'))] });
		return { ok: true };
	},
	restockTask: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const name = String(fd.get('name') || 'Yarn');
		const color = String(fd.get('color') || '').trim();
		const title = `Restock: ${name}${color ? ' (' + color + ')' : ''}`;
		await db.execute({ sql: `INSERT INTO tasks (title, category, due_date) VALUES (?,?,date('now'))`, args: [title, 'Restock'] });
		return { ok: true, taskAdded: true };
	}
};


