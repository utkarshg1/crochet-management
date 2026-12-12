import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async () => {
	await ensureDb();
	const [catsRes, usageRes] = await Promise.all([
		db.execute(`SELECT c.id, c.name, c.created_at,
			(SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) as product_count,
			(SELECT COUNT(*) FROM yarns y WHERE y.category_id = c.id) as purchased_count
			FROM categories c ORDER BY lower(c.name) ASC`),
		db.execute(`SELECT COUNT(*) as c FROM products WHERE category_id IS NULL AND category_size IS NOT NULL AND TRIM(category_size) <> ''`)
	]);
	return { categories: catsRes.rows as any[] };
};

export const actions: Actions = {
	save: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const name = String(fd.get('name') || '').trim();
		if (!name) return fail(400, { message: 'Category name is required' });
		try {
			if (id) {
				await db.execute({ sql: `UPDATE categories SET name=? WHERE id=?`, args: [name, Number(id)] });
				// keep legacy text fields in sync for older views/exports
				await db.execute({ sql: `UPDATE products SET category_size=? WHERE category_id=?`, args: [name, Number(id)] });
				await db.execute({ sql: `UPDATE yarns SET item_type=? WHERE category_id=?`, args: [name, Number(id)] });
			} else {
				await db.execute({ sql: `INSERT INTO categories (name) VALUES (?)`, args: [name] });
			}
		} catch (e: any) {
			const msg = String(e?.message || e || '');
			if (msg.toLowerCase().includes('unique')) return fail(400, { message: 'Category already exists' });
			return fail(400, { message: 'Could not save category' });
		}
		return { ok: true };
	},
	delete: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = Number(fd.get('id'));
		if (!id) return fail(400, { message: 'Invalid category' });
		const used = await db.execute({
			sql: `SELECT
				(SELECT COUNT(*) FROM products WHERE category_id = ?) +
				(SELECT COUNT(*) FROM yarns WHERE category_id = ?) as c`,
			args: [id, id]
		});
		const count = Number((used.rows[0] as any)?.c || 0);
		if (count > 0) return fail(400, { message: `Cannot delete: category is used by ${count} item(s). Reassign them first.` });
		await db.execute({ sql: `DELETE FROM categories WHERE id=?`, args: [id] });
		return { ok: true };
	}
};
