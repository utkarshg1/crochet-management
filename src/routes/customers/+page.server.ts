import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async ({ url }) => {
	await ensureDb();
	const q = (url.searchParams.get('q') || '').trim().toLowerCase();
	const res = await db.execute(`SELECT * FROM customers ORDER BY created_at DESC, id DESC`);
	let customers = res.rows as any[];
	if (q) customers = customers.filter((c) => [c.first_name, c.last_name, c.contact].some((v) => String(v || '').toLowerCase().includes(q)));
	return { customers, q };
};

export const actions: Actions = {
	save: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = String(fd.get('id') || '').trim();
		const first_name = String(fd.get('first_name') || '').trim();
		const last_name = String(fd.get('last_name') || '').trim() || null;
		const contact = String(fd.get('contact') || '').trim() || null;
		if (!first_name) return fail(400, { message: 'First name is required' });
		if (id) {
			await db.execute({ sql: `UPDATE customers SET first_name=?, last_name=?, contact=? WHERE id=?`, args: [first_name, last_name, contact, Number(id)] });
		} else {
			await db.execute({ sql: `INSERT INTO customers (first_name, last_name, contact) VALUES (?,?,?)`, args: [first_name, last_name, contact] });
		}
		return { ok: true };
	},
	delete: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		await db.execute({ sql: `DELETE FROM customers WHERE id=?`, args: [Number(fd.get('id'))] });
		return { ok: true };
	}
};
