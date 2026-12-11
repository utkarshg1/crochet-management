import type { Actions, PageServerLoad } from './$types';
import { db, ensureDb, monthStartISO, todayISO } from '#lib/server/db';
import { fail } from '@sveltejs/kit';

export const load: PageServerLoad = async () => {
	await ensureDb();
	const today = todayISO();
	const monthStart = monthStartISO();

	const [tasksRes, ordersRes, lowYarnRes, monthSalesRes, monthSpendRes, activeOrdersRes] = await Promise.all([
		db.execute({
			sql: `SELECT t.*, o.customer_name as order_customer
			      FROM tasks t LEFT JOIN orders o ON o.id = t.order_id
			      ORDER BY t.completed ASC,
			        CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END,
			        t.due_date ASC, t.id DESC`,
			args: []
		}),
		db.execute({
			sql: `SELECT id, customer_name, due_date, status, product_notes, total_price
			      FROM orders
			      WHERE status IN ('New','In Progress','Ready')
			      ORDER BY CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC
			      LIMIT 6`,
			args: []
		}),
		db.execute(`SELECT COUNT(*) as c FROM yarns WHERE quantity <= low_stock_threshold`),
		db.execute({ sql: `SELECT COALESCE(SUM(amount_received),0) as total FROM sales WHERE date >= ?`, args: [monthStart] }),
		db.execute({ sql: `SELECT COALESCE(SUM(total_cost),0) as total FROM purchases WHERE date >= ?`, args: [monthStart] }),
		db.execute(`SELECT id, customer_name, product_notes, status FROM orders WHERE status IN ('New','In Progress','Ready') ORDER BY due_date IS NULL, due_date ASC, id DESC LIMIT 50`)
	]);

	const tasks = tasksRes.rows as any[];
	const openTasks = tasks.filter((t) => Number(t.completed) === 0);
	const doneTasks = tasks.filter((t) => Number(t.completed) === 1);

	return {
		today,
		openTasks,
		doneTasks,
		urgentOrders: ordersRes.rows as any[],
		lowStockCount: Number(lowYarnRes.rows[0]?.c ?? 0),
		monthSales: Number(monthSalesRes.rows[0]?.total ?? 0),
		monthSpend: Number(monthSpendRes.rows[0]?.total ?? 0),
		activeOrders: activeOrdersRes.rows as any[]
	};
};

export const actions: Actions = {
	addTask: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const title = String(fd.get('title') || '').trim();
		if (!title) return fail(400, { message: 'Title is required' });
		const category = String(fd.get('category') || '').trim() || null;
		const due = String(fd.get('due_date') || '').trim() || null;
		const orderIdRaw = String(fd.get('order_id') || '').trim();
		const order_id = orderIdRaw ? Number(orderIdRaw) : null;
		await db.execute({
			sql: `INSERT INTO tasks (title, category, due_date, order_id) VALUES (?, ?, ?, ?)`,
			args: [title, category, due, order_id]
		});
		return { ok: true };
	},
	toggleTask: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = Number(fd.get('id'));
		const completed = Number(fd.get('completed')) === 1 ? 0 : 1;
		await db.execute({ sql: `UPDATE tasks SET completed = ? WHERE id = ?`, args: [completed, id] });
		return { ok: true };
	},
	deleteTask: async ({ request }) => {
		await ensureDb();
		const fd = await request.formData();
		const id = Number(fd.get('id'));
		await db.execute({ sql: `DELETE FROM tasks WHERE id = ?`, args: [id] });
		return { ok: true };
	},
	clearDone: async () => {
		await ensureDb();
		await db.execute(`DELETE FROM tasks WHERE completed = 1`);
		return { ok: true };
	}
};


