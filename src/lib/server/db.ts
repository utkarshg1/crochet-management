import { createClient, type Client } from '@libsql/client';
import { env as privateEnv } from '$env/dynamic/private';
import fs from 'node:fs';
import path from 'node:path';

let _db: Client | null = null;

function readDotEnvFile(): Record<string, string> {
	try {
		// Walk up from cwd to find .env (works in dev and common deploys)
		const candidates = [
			path.resolve('.env'),
			path.resolve(process.cwd(), '.env')
		];
		for (const p of candidates) {
			if (!fs.existsSync(p)) continue;
			const out: Record<string, string> = {};
			for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
				const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
				if (!m) continue;
				let val = m[2] ?? '';
				if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
					val = val.slice(1, -1);
				}
				out[m[1]] = val;
			}
			return out;
		}
	} catch {
		// ignore
	}
	return {};
}

function readEnv(name: string): string | undefined {
	// 1) SvelteKit private env (works when platform adapter provides it)
	try {
		const v = (privateEnv as Record<string, string | undefined>)[name];
		if (v) return v;
	} catch {}
	// 2) process.env
	try {
		const p = (globalThis as any).process;
		if (p?.env?.[name]) return p.env[name];
	} catch {}
	// 3) .env file fallback (local dev / simple deploys)
	const file = readDotEnvFile();
	if (file[name]) return file[name];
	return undefined;
}

export function getDb(): Client {
	if (!_db) {
		const url = readEnv('DB_URI');
		const authToken = readEnv('DB_TOKEN');
		if (!url) {
			throw new Error('DB_URI is not set. Add DB_URI and DB_TOKEN to your .env file.');
		}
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
		`CREATE TABLE IF NOT EXISTS orders (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			customer_name TEXT NOT NULL,
			contact_channel TEXT,
			product_notes TEXT,
			due_date TEXT,
			advance_paid REAL NOT NULL DEFAULT 0,
			total_price REAL NOT NULL DEFAULT 0,
			status TEXT NOT NULL DEFAULT 'New',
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
			created_at TEXT NOT NULL DEFAULT (datetime('now'))
		)`
	]);
	initialized = true;
}

export function todayISO() {
	return new Date().toISOString().slice(0, 10);
}

export function monthStartISO() {
	const d = new Date();
	return new Date(d.getFullYear(), d.getMonth(), 1).toISOString().slice(0, 10);
}
