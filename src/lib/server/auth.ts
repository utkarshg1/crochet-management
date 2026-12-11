import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, ensureDb, readEnv } from './db';

const SESSION_COOKIE = 'session';
const SESSION_DAYS = 30;

function nowIso() { return new Date().toISOString(); }

function sessionExpiryIso() {
	const d = new Date();
	d.setDate(d.getDate() + SESSION_DAYS);
	return d.toISOString();
}

export function getSessionCookieName() { return SESSION_COOKIE; }

export function getSessionCookieOptions() {
	return {
		path: '/',
		httpOnly: true,
		sameSite: 'lax' as const,
		secure: false,
		maxAge: 60 * 60 * 24 * SESSION_DAYS
	};
}

export function getAllowedUsername(): string {
	const u = readEnv('AUTH_USERNAME');
	return (u || 'kalyani');
}

export function verifyPassword(password: string, stored: string): boolean {
	try {
		const [scheme, saltB64, hashB64] = String(stored || '').split(':');
		if (scheme !== 'scrypt' || !saltB64 || !hashB64) return false;
		const salt = Buffer.from(saltB64, 'base64');
		const expected = Buffer.from(hashB64, 'base64');
		const actual = scryptSync(password, salt, expected.length);
		return timingSafeEqual(actual, expected);
	} catch {
		return false;
	}
}

export async function findUserByUsername(username: string) {
	await ensureDb();
	const res = await db.execute({ sql: `SELECT id, username, password_hash FROM users WHERE username = ? LIMIT 1`, args: [username] });
	return (res.rows[0] as any) || null;
}

export async function createSession(userId: number): Promise<string> {
	await ensureDb();
	const id = randomBytes(32).toString('hex');
	await db.execute({ sql: `INSERT INTO sessions (id, user_id, expires_at) VALUES (?,?,?)`, args: [id, userId, sessionExpiryIso()] });
	return id;
}

export async function getSessionUser(sessionId: string | undefined | null) {
	if (!sessionId) return null;
	await ensureDb();
	const res = await db.execute({
		sql: `SELECT s.id as session_id, s.expires_at, u.id as id, u.username
		      FROM sessions s JOIN users u ON u.id = s.user_id
		      WHERE s.id = ? LIMIT 1`,
		args: [sessionId]
	});
	const row = res.rows[0] as any;
	if (!row) return null;
	if (String(row.expires_at) <= nowIso()) {
		await db.execute({ sql: `DELETE FROM sessions WHERE id = ?`, args: [sessionId] }).catch(() => {});
		return null;
	}
	return { id: Number(row.id), username: String(row.username) };
}

export async function deleteSession(sessionId: string | undefined | null) {
	if (!sessionId) return;
	await ensureDb();
	await db.execute({ sql: `DELETE FROM sessions WHERE id = ?`, args: [sessionId] });
}
