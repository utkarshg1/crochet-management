import { createClient, type Client } from '@libsql/client';
import fs from 'node:fs';
import path from 'node:path';

let _db: Client | null = null;

function readDotEnvFile(): Record<string, string> {
	try {
		const candidates = [path.resolve('.env'), path.resolve(process.cwd(), '.env')];
		for (const p of candidates) {
			if (!fs.existsSync(p)) continue;
			const out: Record<string, string> = {};
			for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
				const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
				if (!m) continue;
				let val = m[2] ?? '';
				if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
				out[m[1]] = val;
			}
			return out;
		}
	} catch {}
	return {};
}

export function readEnv(name: string): string | undefined {
	try {
		const p = (globalThis as any).process;
		if (p?.env?.[name]) return p.env[name];
	} catch {}
	const file = readDotEnvFile();
	if (file[name]) return file[name];
	return undefined;
}

export function getDb(): Client {
	if (!_db) {
		const url = readEnv('DB_URI');
		const authToken = readEnv('DB_TOKEN');
		if (!url) throw new Error('DB_URI is not set. Add DB_URI and DB_TOKEN to your .env file.');
		_db = createClient({ url, authToken });
	}
	return _db;
}

export const db = new Proxy({} as Client, {
	get(_target, prop) {
		const real = getDb() as any;
		const value = real[prop];
		return typeof value === 'function' ? value.bind(real) : value;
	}
}) as Client;

let initialized = false;

async function ensureColumn(client: Client, table: string, column: string, def: string) {
	try {
		const info = await client.execute(`PRAGMA table_info(${table})`);
		const has = info.rows.some((r: any) => String(r.name) === column);
		if (!has) await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${def}`);
	} catch { /* ignore */ }
}

export async function ensureDb() {
	if (initialized) return;
	const client = getDb();
	await client.batch([
		`CREATE TABLE IF NOT EXISTS tasks (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			title TEXT NOT NULL,
			category TEXT,
			due_date TEXT,
			order_id INTEGER,
			completed INTEGER NOT NULL DEFAULT 0,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS customers (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			first_name TEXT NOT NULL,
			last_name TEXT,
			contact TEXT,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS orders (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			customer_name TEXT NOT NULL,
			contact_channel TEXT,
			product_notes TEXT,
			due_date TEXT,
			advance_paid REAL NOT NULL DEFAULT 0,
			total_price REAL NOT NULL DEFAULT 0,
			shipping_charge REAL NOT NULL DEFAULT 0,
			status TEXT NOT NULL DEFAULT 'New',
			customer_id INTEGER,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS yarns (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			brand TEXT,
			color TEXT,
			fiber_weight TEXT,
			quantity REAL NOT NULL DEFAULT 0,
			unit TEXT NOT NULL DEFAULT 'skeins',
			cost_per_unit REAL NOT NULL DEFAULT 0,
			low_stock_threshold REAL NOT NULL DEFAULT 1,
			product_code TEXT,
			item_type TEXT NOT NULL DEFAULT 'Yarn',
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS products (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			title TEXT NOT NULL,
			category_size TEXT,
			default_price REAL NOT NULL DEFAULT 0,
			ready_stock INTEGER NOT NULL DEFAULT 0,
			product_type TEXT NOT NULL DEFAULT 'Ready-Made',
			linked_yarn_id INTEGER,
			estimated_yarn_usage REAL,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS purchases (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			date TEXT NOT NULL,
			supplier TEXT,
			yarn_id INTEGER,
			quantity REAL NOT NULL DEFAULT 0,
			total_cost REAL NOT NULL DEFAULT 0,
			notes TEXT,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS sales (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			date TEXT NOT NULL,
			order_id INTEGER,
			product_id INTEGER,
			product_name TEXT,
			quantity INTEGER NOT NULL DEFAULT 1,
			amount_received REAL NOT NULL DEFAULT 0,
			payment_mode TEXT,
			payment_status TEXT NOT NULL DEFAULT 'Paid',
			customer_id INTEGER,
			total_amount REAL NOT NULL DEFAULT 0,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			username TEXT NOT NULL UNIQUE,
			password_hash TEXT NOT NULL,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS sessions (
			id TEXT PRIMARY KEY,
			user_id INTEGER NOT NULL,
			expires_at TEXT NOT NULL,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS order_items (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			order_id INTEGER NOT NULL,
			product_id INTEGER,
			product_name TEXT NOT NULL,
			quantity INTEGER NOT NULL DEFAULT 1,
			unit_price REAL NOT NULL DEFAULT 0,
			line_total REAL NOT NULL DEFAULT 0,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`,
		`CREATE TABLE IF NOT EXISTS categories (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL UNIQUE COLLATE NOCASE,
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`
	]);
	await ensureColumn(client, 'orders', 'customer_id', 'INTEGER');
	await ensureColumn(client, 'orders', 'shipping_charge', 'REAL NOT NULL DEFAULT 0');
	await ensureColumn(client, 'sales', 'customer_id', 'INTEGER');
	await ensureColumn(client, 'sales', 'total_amount', 'REAL NOT NULL DEFAULT 0');
	await ensureColumn(client, 'yarns', 'product_code', 'TEXT');
	await ensureColumn(client, 'yarns', 'item_type', "TEXT NOT NULL DEFAULT 'Yarn'");
	await ensureColumn(client, 'yarns', 'category_id', 'INTEGER');
	await ensureColumn(client, 'products', 'category_id', 'INTEGER');

	// Seed/migrate categories from existing data (idempotent)
	const defaults = ['Yarn', 'Product', 'Accessory', 'Packaging', 'Other'];
	for (const name of defaults) {
		try { await client.execute({ sql: `INSERT OR IGNORE INTO categories (name) VALUES (?)`, args: [name] }); } catch {}
	}
	try {
		const yr = await client.execute(`SELECT DISTINCT item_type as name FROM yarns WHERE item_type IS NOT NULL AND TRIM(item_type) <> ''`);
		for (const r of yr.rows as any[]) { const name = String(r.name || '').trim(); if (name) try { await client.execute({ sql: `INSERT OR IGNORE INTO categories (name) VALUES (?)`, args: [name] }); } catch {} }
	} catch {}
	try {
		const pr = await client.execute(`SELECT DISTINCT category_size as name FROM products WHERE category_size IS NOT NULL AND TRIM(category_size) <> ''`);
		for (const r of pr.rows as any[]) { const name = String(r.name || '').trim(); if (name) try { await client.execute({ sql: `INSERT OR IGNORE INTO categories (name) VALUES (?)`, args: [name] }); } catch {} }
	} catch {}
	// Backfill category_id from legacy fields where missing
	try { await client.execute(`UPDATE yarns SET category_id = (SELECT id FROM categories WHERE lower(categories.name)=lower(yarns.item_type)) WHERE category_id IS NULL AND item_type IS NOT NULL AND TRIM(item_type) <> ''`); } catch {}
	try { await client.execute(`UPDATE products SET category_id = (SELECT id FROM categories WHERE lower(categories.name)=lower(products.category_size)) WHERE category_id IS NULL AND category_size IS NOT NULL AND TRIM(category_size) <> ''`); } catch {}
	initialized = true;
}

export function todayISO() { return new Date().toISOString().slice(0, 10); }
export function monthStartISO() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10); }
