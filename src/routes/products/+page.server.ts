import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
	await ensureDb();
	const filter = url.searchParams.get('type') || 'All';
	const q = (url.searchParams.get('q') || '').trim().toLowerCase();
	let sql = `SELECT p.id, p.title, p.category_size, p.category_id, p.default_price, p.ready_stock, p.product_type, p.created_at, c.name as category_name
		FROM products p LEFT JOIN categories c ON c.id = p.category_id`;
	const args: any[] = [];
	if (filter !== 'All') { sql += ` WHERE p.product_type = ?`; args.push(filter); }
	sql += ` ORDER BY p.created_at DESC`;
	const [res, catRes] = await Promise.all([
		db.execute({ sql, args }),
		db.execute(`SELECT id, name FROM categories ORDER BY lower(name) ASC`)
	]);
	let products = res.rows as any[];
	if (q) products = products.filter((p) => [p.title, p.category_name, p.category_size].some((v) => String(v || '').toLowerCase().includes(q)));
	return { products, categories: catRes.rows as any[], filter, q };
};

export const actions: Actions = {
	save: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const title = String(fd.get('title') || '').trim();
		if (!title) return fail(400, { message: 'Title is required' });
		const categoryIdRaw = String(fd.get('category_id') || '').trim();
		const category_id = categoryIdRaw ? Number(categoryIdRaw) : null;
		let category_size: string | null = null;
		if (category_id) {
			const cat = await db.execute({ sql: `SELECT name FROM categories WHERE id=?`, args: [category_id] });
			category_size = (cat.rows[0] as any)?.name ? String((cat.rows[0] as any).name) : null;
		}
		const payload = {
			title,
			category_size,
			category_id,
			default_price: Number(fd.get('default_price') || 0),
			ready_stock: Number(fd.get('ready_stock') || 0),
			product_type: String(fd.get('product_type') || 'Ready-Made')
		};
		if (id) {
			await db.execute({ sql: `UPDATE products SET title=?, category_size=?, category_id=?, default_price=?, ready_stock=?, product_type=? WHERE id=?`,
				args: [payload.title, payload.category_size, payload.category_id, payload.default_price, payload.ready_stock, payload.product_type, Number(id)] });
		} else {
			await db.execute({ sql: `INSERT INTO products (title, category_size, category_id, default_price, ready_stock, product_type) VALUES (?,?,?,?,?,?)`,
				args: [payload.title, payload.category_size, payload.category_id, payload.default_price, payload.ready_stock, payload.product_type] });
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
