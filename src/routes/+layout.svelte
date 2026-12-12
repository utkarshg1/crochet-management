<script lang="ts">
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';
	import { page, navigating } from '$app/state';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const tabs = [
		{ href: '/', label: 'Today', icon: '🧶' },
		{ href: '/orders', label: 'Orders', icon: '📦' },
		{ href: '/purchased-products', label: 'Purchased Products', icon: '🧵' },
		{ href: '/products', label: 'Products', icon: '🧺' },
		{ href: '/customers', label: 'Customers', icon: '👤' },
		{ href: '/activity', label: 'Activity', icon: '📒' },
		{ href: '/insights', label: 'Insights', icon: '📈' }
	] as const;

	let showSpinner = $state(false);
	let timer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		if (navigating.to) {
			if (!timer) timer = setTimeout(() => { showSpinner = true; }, 120);
		} else {
			if (timer) { clearTimeout(timer); timer = null; }
			showSpinner = false;
		}
		return () => { if (timer) { clearTimeout(timer); timer = null; } };
	});

	function isActive(href: string, path: string) {
		if (href === '/') return path === '/';
		return path.startsWith(href);
	}
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="theme-color" content="#fbf7f2" />
	<title>Krafted Loops Studio Crochet Manager</title>
</svelte:head>

<div class="app">
	<header class="topbar">
		<div class="brand">
			<span class="brand-mark">🧶</span>
			<div>
				<p class="brand-name">Krafted Loops Studio</p>
				<p class="brand-sub">Crochet Manager</p>
			</div>
		</div>
		{#if data.user}
			<form method="POST" action="/logout">
				<button class="btn btn-ghost btn-sm logout-btn" type="submit">Sign out</button>
			</form>
		{/if}
	</header>

	<main class="main" class:main-login={!data.user}>
		{@render children()}
	</main>

	{#if data.user}
		<nav class="bottom-nav safe-bottom" aria-label="Main navigation">
			{#each tabs as tab}
				<a class="tab" class:active={isActive(tab.href, page.url.pathname)} href={tab.href} aria-current={isActive(tab.href, page.url.pathname) ? 'page' : undefined}>
					<span class="tab-icon" aria-hidden="true">{tab.icon}</span>
					<span class="tab-label">{tab.label}</span>
				</a>
			{/each}
		</nav>
	{/if}

	{#if showSpinner}
		<div class="nav-loader" aria-live="polite" aria-busy="true">
			<div class="nav-loader-card">
				<div class="yarn-spinner" aria-hidden="true">
					<span class="yarn-ring"></span>
					<span class="yarn-core">🧶</span>
				</div>
				<p class="nav-loader-text">Working on it<span class="dots"><span>.</span><span>.</span><span>.</span></span></p>
			</div>
		</div>
	{/if}
</div>

<style>
	.app { min-height: 100dvh; background: var(--bg); }
	.topbar { position: sticky; top: 0; z-index: 20; background: color-mix(in srgb, var(--bg) 92%, white); backdrop-filter: blur(8px); border-bottom: 1px solid var(--border); padding: 14px 16px 10px; display: flex; align-items: center; justify-content: space-between; gap: 10px; }
	.brand { display: flex; align-items: center; gap: 10px; }
	.brand-mark { width: 40px; height: 40px; border-radius: 12px; background: var(--accent-soft); display: grid; place-items: center; font-size: 20px; }
	.brand-name { margin: 0; font-weight: 700; font-size: 18px; line-height: 1.1; color: #3a2f2b; letter-spacing: 0.2px; }
	.brand-sub { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
	.logout-btn { color: #8a7f79; }
	.main { padding: 14px 14px calc(96px + env(safe-area-inset-bottom)); max-width: 860px; margin: 0 auto; }
	.main-login { padding-bottom: 24px; }
	.bottom-nav { position: fixed; left: 0; right: 0; bottom: 0; z-index: 30; display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; padding: 8px 4px 10px; background: rgba(255,255,255,0.96); border-top: 1px solid var(--border); backdrop-filter: blur(10px); box-shadow: 0 -6px 20px rgba(60,40,20,0.05); }
	.tab { min-height: 56px; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; text-decoration: none; color: #8a7f79; font-size: 9px; font-weight: 700; transition: all 0.15s ease; padding: 4px 2px; min-width: 0; }
	.tab-icon { font-size: 17px; line-height: 1; }
	.tab-label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; line-height: 1.2; }
	.tab.active { color: var(--accent); background: var(--accent-soft); }
	.tab:active { transform: scale(0.97); }

	/* Global loading overlay (nav + form submissions) */
	.nav-loader { position: fixed; inset: 0; z-index: 80; display: grid; place-items: center; background: rgba(251, 247, 242, 0.45); backdrop-filter: blur(2px); pointer-events: all; }
	.nav-loader-card { display: flex; align-items: center; gap: 14px; padding: 14px 18px; background: rgba(255,255,255,0.96); border: 1px solid var(--border); border-radius: 18px; box-shadow: 0 10px 30px rgba(60,40,20,0.12); }
	.yarn-spinner { position: relative; width: 44px; height: 44px; display: grid; place-items: center; flex-shrink: 0; }
	.yarn-ring { position: absolute; inset: 0; border-radius: 50%; border: 3px solid #f3e3db; border-top-color: var(--accent); border-right-color: #e8b8a8; animation: spin 0.8s linear infinite; }
	.yarn-core { font-size: 20px; line-height: 1; animation: bob 0.9s ease-in-out infinite; filter: drop-shadow(0 2px 2px rgba(0,0,0,0.06)); }
	.nav-loader-text { margin: 0; font-size: 14px; font-weight: 700; color: #5a4a44; letter-spacing: 0.1px; white-space: nowrap; }
	.dots span { display: inline-block; animation: dot 1.2s infinite; opacity: 0.25; }
	.dots span:nth-child(2) { animation-delay: 0.2s; }
	.dots span:nth-child(3) { animation-delay: 0.4s; }
	@keyframes spin { to { transform: rotate(360deg); } }
	@keyframes bob { 0%,100% { transform: translateY(0) scale(1); } 50% { transform: translateY(-2px) scale(1.05); } }
	@keyframes dot { 0%, 20% { opacity: 0.2; transform: translateY(0); } 50% { opacity: 1; transform: translateY(-1px); } 100% { opacity: 0.2; transform: translateY(0); } }

	@media (min-width: 900px) {
		.main { padding-bottom: 40px; }
		.main-login { padding-bottom: 40px; }
		.bottom-nav { left: 50%; transform: translateX(-50%); max-width: 760px; bottom: 14px; border: 1px solid var(--border); border-radius: 22px; box-shadow: 0 10px 30px rgba(60,40,20,0.08); padding: 8px 8px 10px; gap: 4px; }
		.tab { font-size: 10px; }
	}
</style>
