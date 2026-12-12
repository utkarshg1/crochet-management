<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let showForm = $state(false);
	let editing: any = $state(null);

	let fId = $state('');
	let fTitle = $state('');
	let fCategoryId = $state('');
	let fPrice = $state(0);
	let fStock = $state(0);
	let fType = $state('Ready-Made');

	function openNew() {
		editing = null; fId=''; fTitle=''; fCategoryId=''; fPrice=0; fStock=0; fType='Ready-Made'; showForm = true;
	}
	function openEdit(p: any) {
		editing = p;
		fId=String(p.id); fTitle=p.title||''; fCategoryId=p.category_id ? String(p.category_id) : '';
		fPrice=Number(p.default_price||0);
		fStock=Number(p.ready_stock||0); fType=p.product_type||'Ready-Made';
		showForm = true;
	}
	function close() { showForm = false; }
	function money(n: number) { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0); }
	function showStockControls(type: string) { return type !== 'Made-to-Order'; }
	function typePillClass(type: string) { return type === 'Ready-Made' ? 'pill-ready' : type === 'Exhibition' ? 'pill-progress' : 'pill-new'; }
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Products</h1>
			<p class="page-sub">Your catalog & ready stock.</p>
		</div>
		<a class="btn btn-soft btn-sm" href="/categories">Categories</a>
	</div>

	<div class="search-wrap">
		<form method="GET" class="search-form">
			{#if data.filter && data.filter !== 'All'}<input type="hidden" name="type" value={data.filter} />{/if}
			<input class="input" name="q" placeholder="Search products..." value={data.q} />
		</form>
	</div>
	<div class="filter-bar">
		{#each ['All','Ready-Made','Made-to-Order','Exhibition'] as t}
			<a class="chip" class:selected={data.filter === t} href={'/products?type=' + encodeURIComponent(t) + (data.q ? '&q=' + encodeURIComponent(data.q) : '')}>{t}</a>
		{/each}
	</div>

	<div class="list">
		{#if data.products.length === 0}
			<div class="empty"><span class="empty-icon">🧺</span>No products yet. Add what you make.</div>
		{:else}
			{#each data.products as p (p.id)}
				<div class="card product-card">
					<div class="order-top">
						<div class="list-item-main">
							<p class="list-item-title">{p.title}</p>
							<div class="list-item-meta">
								{#if p.category_name || p.category_size}<span>{p.category_name || p.category_size}</span>{/if}
								<span class="pill {typePillClass(p.product_type)}">{p.product_type}</span>
							</div>
						</div>
						<div class="price">{money(p.default_price)}</div>
					</div>

					<div class="yarn-stock">
						<div class="stock-info">
							<span class="stock-num">{Number(p.ready_stock)}</span>
							<span class="stock-unit">{p.product_type === 'Exhibition' ? 'pieces' : 'ready'}</span>
						</div>
						{#if showStockControls(p.product_type)}
							<div class="stepper">
								<form method="POST" action="?/adjustStock" use:enhance>
									<input type="hidden" name="id" value={p.id} />
									<input type="hidden" name="delta" value="-1" />
									<button class="stepper-btn" type="submit" aria-label="Decrease">−</button>
								</form>
								<form method="POST" action="?/adjustStock" use:enhance>
									<input type="hidden" name="id" value={p.id} />
									<input type="hidden" name="delta" value="1" />
									<button class="stepper-btn" type="submit" aria-label="Increase">+</button>
								</form>
							</div>
						{:else}
							<span class="muted" style="font-size:12px;">Made to order</span>
						{/if}
					</div>

					<div class="order-actions">
						<button class="btn btn-soft btn-sm" type="button" onclick={() => openEdit(p)}>Edit</button>
					</div>
				</div>
			{/each}
		{/if}
	</div>
</div>

<button class="fab" type="button" aria-label="Add product" onclick={openNew}>+</button>

{#if showForm}
	<div class="sheet-backdrop" onclick={(e) => { if (e.target === e.currentTarget) close(); }} role="presentation">
		<div class="sheet">
			<div class="sheet-handle"></div>
			<h2 class="sheet-title">{editing ? 'Edit product' : 'Add product'}</h2>
			<form method="POST" action="?/save" class="sheet-form" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }}>
				<input type="hidden" name="id" value={fId} />
				<div class="field">
					<label for="p-title">Product title *</label>
					<input id="p-title" class="input" name="title" bind:value={fTitle} required placeholder="e.g. Sunflower keychain" />
				</div>
				<div class="field-row">
					<div class="field">
						<div class="label-row">
							<label for="p-cat">Category</label>
							<a class="link-small" href="/categories">Manage</a>
						</div>
						<select id="p-cat" class="input" name="category_id" bind:value={fCategoryId}>
							<option value="">No category</option>
							{#each data.categories as c (c.id)}
								<option value={String(c.id)}>{c.name}</option>
							{/each}
						</select>
						{#if data.categories.length === 0}
							<p class="muted" style="font-size:12px;margin:6px 0 0;">No categories yet. Tap Manage to add one.</p>
						{/if}
					</div>
					<div class="field">
						<label for="p-type">Type</label>
						<select id="p-type" class="input" name="product_type" bind:value={fType}>
							<option>Ready-Made</option>
							<option>Made-to-Order</option>
							<option>Exhibition</option>
						</select>
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label for="p-price">Default price (₹)</label>
						<input id="p-price" class="input" type="number" min="0" step="1" name="default_price" bind:value={fPrice} />
					</div>
					<div class="field">
						<label for="p-stock">{fType === 'Exhibition' ? 'Pieces / stock' : 'Ready-to-ship stock'}</label>
						<input id="p-stock" class="input" type="number" min="0" step="1" name="ready_stock" bind:value={fStock} />
					</div>
				</div>
				<div class="sheet-actions">
					{#if editing}
						<button type="button" class="btn btn-danger" onclick={() => {
							if (!confirm('Delete this product?')) return;
							const f = document.getElementById('delete-product-form');
							if (f) (f as HTMLFormElement).requestSubmit();
						}}>Delete</button>
					{/if}
					<button type="button" class="btn btn-soft" onclick={close}>Cancel</button>
					<button type="submit" class="btn btn-primary">Save</button>
				</div>
			</form>
			{#if editing}
				<form id="delete-product-form" method="POST" action="?/delete" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }} style="display:none;">
					<input type="hidden" name="id" value={fId} />
				</form>
			{/if}
		</div>
	</div>
{/if}

<style>
	.product-card { display: flex; flex-direction: column; gap: 10px; }
	.price { font-size: 18px; font-weight: 800; color: #3a2f2b; white-space: nowrap; }
	.yarn-stock { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; background: #fbf7f3; border-radius: 12px; }
	.stock-info { display: flex; align-items: baseline; gap: 6px; }
	.stock-num { font-size: 22px; font-weight: 800; color: #3a2f2b; }
	.stock-unit { font-size: 13px; color: var(--muted); font-weight: 600; }
.label-row { display:flex; align-items:center; justify-content:space-between; gap:8px; }
	.link-small { font-size:12px; font-weight:700; color: var(--rose-600, #a86e67); text-decoration:none; }
</style>
