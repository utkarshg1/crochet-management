import type { PageServerLoad } from './$types';
import { db, ensureDb } from '#lib/server/db';

export const load: PageServerLoad = async () => {
	await ensureDb();
	const [salesRes, purchasesRes, productsRes, yarnsRes, ordersRes] = await Promise.all([
		db.execute(`SELECT id, date, order_id, product_id, product_name, quantity, amount_received, payment_mode, payment_status, customer_id, total_amount FROM sales ORDER BY date DESC, id DESC`),
		db.execute(`SELECT p.id, p.date, p.supplier, p.yarn_id, p.quantity, p.total_cost, p.notes, y.name as yarn_name FROM purchases p LEFT JOIN yarns y ON y.id = p.yarn_id ORDER BY p.date DESC, p.id DESC`),
		db.execute(`SELECT id, title, category_size, default_price, ready_stock, product_type, linked_yarn_id, estimated_yarn_usage FROM products ORDER BY title ASC`),
		db.execute(`SELECT id, name, brand, color, quantity, unit, cost_per_unit, low_stock_threshold FROM yarns ORDER BY name ASC`),
		db.execute(`SELECT id, customer_name, product_notes, total_price, status, created_at, due_date FROM orders ORDER BY id DESC`)
	]);

	return {
		sales: salesRes.rows as any[],
		purchases: purchasesRes.rows as any[],
		products: productsRes.rows as any[],
		yarns: yarnsRes.rows as any[],
		orders: ordersRes.rows as any[]
	};
};
