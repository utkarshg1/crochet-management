import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const qs = url.searchParams.toString();
	throw redirect(308, '/purchased-products' + (qs ? '?' + qs : ''));
};
