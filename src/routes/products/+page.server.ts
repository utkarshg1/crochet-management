import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
	await ensureDb();
	const filter = url.searchParams.get('type') || 'All';
	const q = (url.searchParams.get('q') || '').trim().toLowerCase();
	let sql = `SELECT p.*, y.name as yarn_name FROM products p LEFT JOIN yarns y ON y.id = p.linked_yarn_id`;
	const args: any[] = [];
	if (filter !== 'All') { sql += ` WHERE p.product_type = ?`; args.push(filter); }
	sql += ` ORDER BY p.created_at DESC`;
	const res = await db.execute({ sql, args });
	let products = res.rows as any[];
	if (q) products = products.filter((p) => [p.title, p.category_size, p.yarn_name].some((v) => String(v || '').toLowerCase().includes(q)));
	const yarns = await db.execute(`SELECT id, name, color FROM yarns ORDER BY name ASC`);
	return { products, yarns: yarns.rows as any[], filter, q };
};

export const actions: Actions = {
	save: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const title = String(fd.get('title') || '').trim();
		if (!title) return fail(400, { message: 'Title is required' });
		const payload = {
			title,
			category_size: String(fd.get('category_size') || '').trim() || null,
			default_price: Number(fd.get('default_price') || 0),
			ready_stock: Number(fd.get('ready_stock') || 0),
			product_type: String(fd.get('product_type') || 'Ready-Made'),
			linked_yarn_id: String(fd.get('linked_yarn_id') || '').trim() ? Number(fd.get('linked_yarn_id')) : null,
			estimated_yarn_usage: String(fd.get('estimated_yarn_usage') || '').trim() ? Number(fd.get('estimated_yarn_usage')) : null
		};
		if (id) {
			await db.execute({ sql: `UPDATE products SET title=?, category_size=?, default_price=?, ready_stock=?, product_type=?, linked_yarn_id=?, estimated_yarn_usage=? WHERE id=?`,
				args: [payload.title, payload.category_size, payload.default_price, payload.ready_stock, payload.product_type, payload.linked_yarn_id, payload.estimated_yarn_usage, Number(id)] });
		} else {
			await db.execute({ sql: `INSERT INTO products (title, category_size, default_price, ready_stock, product_type, linked_yarn_id, estimated_yarn_usage) VALUES (?,?,?,?,?,?,?)`,
				args: [payload.title, payload.category_size, payload.default_price, payload.ready_stock, payload.product_type, payload.linked_yarn_id, payload.estimated_yarn_usage] });
		}
		return { ok: true };
	},
	adjustStock: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		await db.execute({ sql: `UPDATE products SET ready_stock = MAX(0, ready_stock + ?) WHERE id=?`, args: [Number(fd.get('delta')), Number(fd.get('id'))] });
		return { ok: true };
	},
	delete: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		await db.execute({ sql: `DELETE FROM products WHERE id=?`, args: [Number(fd.get('id'))] });
		return { ok: true };
	}
};


