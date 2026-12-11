import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, url }) => {
	const isLogin = url.pathname === '/login';
	if (!locals.user && !isLogin) {
		throw redirect(303, '/login');
	}
	if (locals.user && isLogin) {
		throw redirect(303, '/');
	}
	return { user: locals.user };
};
