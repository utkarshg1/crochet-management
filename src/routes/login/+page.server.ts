import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { createSession, findUserByUsername, getAllowedUsername, getSessionCookieName, getSessionCookieOptions, verifyPassword } from '#lib/server/auth';

export const load: PageServerLoad = async () => {
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const fd = await request.formData();
		const username = String(fd.get('username') || '').trim();
		const password = String(fd.get('password') || '');

		const allowed = getAllowedUsername();
		// Case-sensitive username check, and only the configured username is allowed.
		if (username !== allowed) {
			return fail(400, { message: 'Invalid username or password.', username });
		}

		const user = await findUserByUsername(username);
		if (!user || !verifyPassword(password, String(user.password_hash || ''))) {
			return fail(400, { message: 'Invalid username or password.', username });
		}

		const sessionId = await createSession(Number(user.id));
		cookies.set(getSessionCookieName(), sessionId, getSessionCookieOptions());
		throw redirect(303, '/');
	}
};
