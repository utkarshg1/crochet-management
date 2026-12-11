import { getSessionCookieName, getSessionUser } from '#lib/server/auth';

/** @type {import('@sveltejs/kit').Handle} */
export async function handle({ event, resolve }) {
	const sid = event.cookies.get(getSessionCookieName());
	event.locals.user = await getSessionUser(sid);
	return resolve(event);
}
