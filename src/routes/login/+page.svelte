<script lang="ts">
	import type { ActionData } from './$types';
	let { form }: { form: ActionData } = $props();
</script>

<svelte:head>
	<title>Sign in | Krafted Loops Studio Crochet Manager</title>
</svelte:head>

<div class="login-wrap">
	<div class="card login-card">
		<div class="login-head">
			<div class="login-mark">🧶</div>
			<h1 class="login-title">Krafted Loops Studio</h1>
			<p class="login-sub">Crochet Manager — sign in to continue</p>
		</div>

		<form method="POST" class="sheet-form">
			{#if form?.message}
				<div class="error-msg" role="alert">{form.message}</div>
			{/if}
			<div class="field">
				<label for="username">Username</label>
				<input id="username" class="input" name="username" autocomplete="username" required value={form?.username ?? ''} />
			</div>
			<div class="field">
				<label for="password">Password</label>
				<input id="password" class="input" type="password" name="password" autocomplete="current-password" required />
			</div>
			<button class="btn btn-primary" type="submit" style="width:100%; margin-top:4px;">Sign in</button>
		</form>
	</div>
</div>

<style>
	.login-wrap { min-height: calc(100dvh - 140px); display: grid; place-items: center; padding: 24px 0; }
	.login-card { width: 100%; max-width: 420px; padding: 22px; }
	.login-head { text-align: center; margin-bottom: 18px; }
	.login-mark { width: 56px; height: 56px; margin: 0 auto 10px; border-radius: 16px; background: var(--accent-soft); display: grid; place-items: center; font-size: 28px; }
	.login-title { margin: 0; font-size: 26px; color: #3a2f2b; }
	.login-sub { margin: 6px 0 0; color: var(--muted); font-size: 13px; }
	.error-msg { background: #fdeceb; color: #b34b4b; border: 1px solid #f3d3d1; padding: 10px 12px; border-radius: 10px; font-size: 13px; font-weight: 600; }
</style>
