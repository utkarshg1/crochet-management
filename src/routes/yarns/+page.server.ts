import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
	await ensureDb();
	const filter = url.searchParams.get('filter') || 'All';
	const q = (url.searchParams.get('q') || '').trim().toLowerCase();
	let sql = `SELECT * FROM yarns`;
	const args: any[] = [];
	if (filter === 'Low Stock') sql += ` WHERE quantity <= low_stock_threshold`;
	else if (filter === 'In Stock') sql += ` WHERE quantity > low_stock_threshold`;
	sql += ` ORDER BY (quantity <= low_stock_threshold) DESC, name ASC`;
	const res = await db.execute({ sql, args });
	let yarns = res.rows as any[];
	if (q) yarns = yarns.filter((y) => [y.name, y.brand, y.color, y.fiber_weight, y.product_code].some((v) => String(v || '').toLowerCase().includes(q)));
	return { yarns, filter, q };
};

export const actions: Actions = {
	save: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const name = String(fd.get('name') || '').trim();
		if (!name) return fail(400, { message: 'Name is required' });
		const payload = {
			name,
			brand: String(fd.get('brand') || '').trim() || null,
			color: String(fd.get('color') || '').trim() || null,
			fiber_weight: String(fd.get('fiber_weight') || '').trim() || null,
			quantity: Number(fd.get('quantity') || 0),
			unit: String(fd.get('unit') || 'skeins'),
			cost_per_unit: Number(fd.get('cost_per_unit') || 0),
			low_stock_threshold: Number(fd.get('low_stock_threshold') || 0),
			product_code: String(fd.get('product_code') || '').trim() || null
		};
		if (id) {
			await db.execute({ sql: `UPDATE yarns SET name=?, brand=?, color=?, fiber_weight=?, quantity=?, unit=?, cost_per_unit=?, low_stock_threshold=?, product_code=? WHERE id=?`,
				args: [payload.name, payload.brand, payload.color, payload.fiber_weight, payload.quantity, payload.unit, payload.cost_per_unit, payload.low_stock_threshold, payload.product_code, Number(id)] });
		} else {
			await db.execute({ sql: `INSERT INTO yarns (name, brand, color, fiber_weight, quantity, unit, cost_per_unit, low_stock_threshold, product_code) VALUES (?,?,?,?,?,?,?,?,?)`,
				args: [payload.name, payload.brand, payload.color, payload.fiber_weight, payload.quantity, payload.unit, payload.cost_per_unit, payload.low_stock_threshold, payload.product_code] });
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


