import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { deleteSession, getSessionCookieName, getSessionCookieOptions } from '#lib/server/auth';

export const actions: Actions = {
	default: async ({ cookies }) => {
		const sid = cookies.get(getSessionCookieName());
		await deleteSession(sid);
		cookies.delete(getSessionCookieName(), { path: getSessionCookieOptions().path });
		throw redirect(303, '/login');
	}
};
