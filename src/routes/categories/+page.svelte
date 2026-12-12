<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps, ActionData } from './$types';

	let { data, form }: { data: PageProps['data']; form: ActionData } = $props();

	let showForm = $state(false);
	let editing: any = $state(null);
	let name = $state('');

	function openNew() { editing = null; name = ''; showForm = true; }
	function openEdit(c: any) { editing = c; name = c.name || ''; showForm = true; }
	function close() { showForm = false; }
	function usage(c: any) { return Number(c.product_count || 0) + Number(c.purchased_count || 0); }
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Categories</h1>
			<p class="page-sub">Shared for products & purchased items.</p>
		</div>
		<a class="btn btn-soft btn-sm" href="/products">Done</a>
	</div>

	{#if form?.message}
		<div class="notice error">{form.message}</div>
	{/if}

	<div class="list">
		{#if data.categories.length === 0}
			<div class="empty"><span class="empty-icon">🏷️</span>No categories yet. Add one to use in dropdowns.</div>
		{:else}
			{#each data.categories as c (c.id)}
				<div class="card row">
					<div class="main">
						<p class="list-item-title">{c.name}</p>
						<div class="list-item-meta">
							<span>{Number(c.product_count || 0)} products</span>
							<span>{Number(c.purchased_count || 0)} purchased</span>
						</div>
					</div>
					<div class="actions">
						<span class="pill {usage(c) > 0 ? 'pill-progress' : 'pill-ready'}">{usage(c)} used</span>
						<button class="btn btn-soft btn-sm" type="button" onclick={() => openEdit(c)}>Edit</button>
					</div>
				</div>
			{/each}
		{/if}
	</div>
</div>

<button class="fab" type="button" aria-label="Add category" onclick={openNew}>+</button>

{#if showForm}
	<div class="sheet-backdrop" onclick={(e) => { if (e.target === e.currentTarget) close(); }} role="presentation">
		<div class="sheet">
			<div class="sheet-handle"></div>
			<h2 class="sheet-title">{editing ? 'Edit category' : 'Add category'}</h2>
			<form method="POST" action="?/save" class="sheet-form" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }}>
				<input type="hidden" name="id" value={editing ? editing.id : ''} />
				<div class="field">
					<label for="cat-name">Category name *</label>
					<input id="cat-name" class="input" name="name" bind:value={name} required placeholder="e.g. Yarn, Keychain, Packaging" />
				</div>
				<div class="sheet-actions">
					{#if editing}
						<button type="button" class="btn btn-danger" onclick={() => {
							if (!confirm('Delete this category? If it is used, deletion will be blocked.')) return;
							const f = document.getElementById('delete-cat-form');
							if (f) (f as HTMLFormElement).requestSubmit();
						}}>Delete</button>
					{/if}
					<button type="button" class="btn btn-soft" onclick={close}>Cancel</button>
					<button type="submit" class="btn btn-primary">Save</button>
				</div>
			</form>
			{#if editing}
				<form id="delete-cat-form" method="POST" action="?/delete" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }} style="display:none;">
					<input type="hidden" name="id" value={editing.id} />
				</form>
			{/if}
		</div>
	</div>
{/if}

<style>
	.row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
	.main { min-width: 0; }
	.actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
	.notice { margin: 0 0 10px; padding: 10px 12px; border-radius: 12px; font-size: 13px; font-weight: 700; }
	.notice.error { background: #fdeceb; color: #9b3f36; border: 1px solid #f4d2ce; }
</style>
