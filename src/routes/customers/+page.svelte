<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let showForm = $state(false);
	let editing: any = $state(null);
	let fId = $state(''); let fFirst = $state(''); let fLast = $state(''); let fContact = $state('');

	function openNew() { editing = null; fId=''; fFirst=''; fLast=''; fContact=''; showForm = true; }
	function openEdit(c: any) { editing = c; fId = String(c.id); fFirst = c.first_name || ''; fLast = c.last_name || ''; fContact = c.contact || ''; showForm = true; }
	function close() { showForm = false; }
	function nameOf(c: any) { return [c.first_name, c.last_name].filter(Boolean).join(' '); }
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Customers</h1>
			<p class="page-sub">People you make for.</p>
		</div>
	</div>

	<div class="search-wrap">
		<form method="GET"><input class="input" name="q" placeholder="Search name or contact..." value={data.q} /></form>
	</div>

	<div class="list">
		{#if data.customers.length === 0}
			<div class="empty"><span class="empty-icon">👤</span>No customers yet. Add your first one.</div>
		{:else}
			{#each data.customers as c (c.id)}
				<button class="card row-btn" type="button" onclick={() => openEdit(c)}>
					<div class="list-item-main">
						<p class="list-item-title">{nameOf(c)}</p>
						<div class="list-item-meta">
							{#if c.contact}<span>{c.contact}</span>{:else}<span class="muted">No contact added</span>{/if}
						</div>
					</div>
					<span class="muted" style="font-size:18px;">›</span>
				</button>
			{/each}
		{/if}
	</div>
</div>

<button class="fab" type="button" aria-label="Add customer" onclick={openNew}>+</button>

{#if showForm}
	<div class="sheet-backdrop" onclick={(e) => { if (e.target === e.currentTarget) close(); }} role="presentation">
		<div class="sheet">
			<div class="sheet-handle"></div>
			<h2 class="sheet-title">{editing ? 'Edit customer' : 'Add customer'}</h2>
			<form method="POST" action="?/save" class="sheet-form" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }}>
				<input type="hidden" name="id" value={fId} />
				<div class="field-row">
					<div class="field">
						<label for="c-first">First name *</label>
						<input id="c-first" class="input" name="first_name" bind:value={fFirst} required placeholder="First name" />
					</div>
					<div class="field">
						<label for="c-last">Last name</label>
						<input id="c-last" class="input" name="last_name" bind:value={fLast} placeholder="Last name" />
					</div>
				</div>
				<div class="field">
					<label for="c-contact">Contact</label>
					<input id="c-contact" class="input" name="contact" bind:value={fContact} placeholder="Phone, Instagram, WhatsApp..." />
				</div>
				<div class="sheet-actions">
					{#if editing}
						<button type="button" class="btn btn-danger" onclick={() => { if (confirm('Delete this customer?')) (document.getElementById('del-customer') as HTMLFormElement).requestSubmit(); }}>Delete</button>
					{/if}
					<button type="button" class="btn btn-soft" onclick={close}>Cancel</button>
					<button type="submit" class="btn btn-primary">Save</button>
				</div>
			</form>
			{#if editing}
				<form id="del-customer" method="POST" action="?/delete" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }} style="display:none;">
					<input type="hidden" name="id" value={fId} />
				</form>
			{/if}
		</div>
	</div>
{/if}

<style>
	.row-btn { width: 100%; text-align: left; cursor: pointer; border: 1px solid var(--border); display:flex; align-items:center; gap:10px; }
	.row-btn:active { background: #fffaf7; }
</style>
