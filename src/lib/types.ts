export type TaskCategory = 'Making' | 'Restock' | 'Packing' | 'Admin' | '';
export type OrderStatus = 'New' | 'In Progress' | 'Ready' | 'Delivered' | 'Cancelled';
export type PaymentMode = 'UPI' | 'Cash' | 'Card' | 'Bank' | '';
export type PaymentStatus = 'Paid' | 'Partial' | 'Pending';
export type ProductType = 'Ready-Made' | 'Made-to-Order';

export interface Task {
	id: number;
	title: string;
	category: string | null;
	due_date: string | null;
	order_id: number | null;
	completed: number;
	created_at: string;
	order_customer?: string | null;
}
export interface Order {
	id: number;
	customer_name: string;
	contact_channel: string | null;
	product_notes: string | null;
	due_date: string | null;
	advance_paid: number;
	total_price: number;
	status: string;
	created_at: string;
}
export interface Yarn {
	id: number;
	name: string;
	brand: string | null;
	color: string | null;
	fiber_weight: string | null;
	quantity: number;
	unit: string;
	cost_per_unit: number;
	low_stock_threshold: number;
	created_at: string;
}
export interface Product {
	id: number;
	title: string;
	category_size: string | null;
	default_price: number;
	ready_stock: number;
	product_type: string;
	linked_yarn_id: number | null;
	estimated_yarn_usage: number | null;
	created_at: string;
	yarn_name?: string | null;
}
export interface Purchase {
	id: number;
	date: string;
	supplier: string | null;
	yarn_id: number | null;
	quantity: number;
	total_cost: number;
	notes: string | null;
	created_at: string;
	yarn_name?: string | null;
}
export interface Sale {
	id: number;
	date: string;
	order_id: number | null;
	product_id: number | null;
	product_name: string | null;
	quantity: number;
	amount_received: number;
	payment_mode: string | null;
	payment_status: string;
	created_at: string;
}


