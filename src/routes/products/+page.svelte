<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let showForm = $state(false);
	let editing: any = $state(null);

	let fId = $state('');
	let fTitle = $state('');
	let fCategory = $state('');
	let fPrice = $state(0);
	let fStock = $state(0);
	let fType = $state('Ready-Made');
	let fYarnId = $state('');
	let fUsage = $state<number | ''>('');

	function openNew() {
		editing = null; fId=''; fTitle=''; fCategory=''; fPrice=0; fStock=0; fType='Ready-Made'; fYarnId=''; fUsage=''; showForm = true;
	}
	function openEdit(p: any) {
		editing = p;
		fId=String(p.id); fTitle=p.title||''; fCategory=p.category_size||''; fPrice=Number(p.default_price||0);
		fStock=Number(p.ready_stock||0); fType=p.product_type||'Ready-Made'; fYarnId=p.linked_yarn_id ? String(p.linked_yarn_id) : '';
		fUsage = p.estimated_yarn_usage != null ? Number(p.estimated_yarn_usage) : '';
		showForm = true;
	}
	function close() { showForm = false; }
	function money(n: number) { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0); }
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Products</h1>
			<p class="page-sub">Your catalog & ready stock.</p>
		</div>
	</div>

	<div class="search-wrap">
		<form method="GET" class="search-form">
			{#if data.filter && data.filter !== 'All'}<input type="hidden" name="type" value={data.filter} />{/if}
			<input class="input" name="q" placeholder="Search products..." value={data.q} />
		</form>
	</div>
	<div class="filter-bar">
		{#each ['All','Ready-Made','Made-to-Order'] as t}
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
								{#if p.category_size}<span>{p.category_size}</span>{/if}
								<span class="pill {p.product_type === 'Ready-Made' ? 'pill-ready' : 'pill-new'}">{p.product_type}</span>
							</div>
						</div>
						<div class="price">{money(p.default_price)}</div>
					</div>

					{#if p.yarn_name}
						<div class="muted" style="font-size:12px;">🧶 {p.yarn_name}{p.estimated_yarn_usage ? ` · ~${p.estimated_yarn_usage} used` : ''}</div>
					{/if}

					<div class="yarn-stock">
						<div class="stock-info">
							<span class="stock-num">{Number(p.ready_stock)}</span>
							<span class="stock-unit">ready</span>
						</div>
						{#if p.product_type === 'Ready-Made'}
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
						<label for="p-cat">Category / size</label>
						<input id="p-cat" class="input" name="category_size" bind:value={fCategory} placeholder="e.g. Amigurumi, S" />
					</div>
					<div class="field">
						<label for="p-type">Type</label>
						<select id="p-type" class="input" name="product_type" bind:value={fType}>
							<option>Ready-Made</option>
							<option>Made-to-Order</option>
						</select>
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label for="p-price">Default price (₹)</label>
						<input id="p-price" class="input" type="number" min="0" step="1" name="default_price" bind:value={fPrice} />
					</div>
					<div class="field">
						<label for="p-stock">Ready-to-ship stock</label>
						<input id="p-stock" class="input" type="number" min="0" step="1" name="ready_stock" bind:value={fStock} />
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label for="p-yarn">Linked yarn (optional)</label>
						<select id="p-yarn" class="input" name="linked_yarn_id" bind:value={fYarnId}>
							<option value="">None</option>
							{#each data.yarns as y}<option value={y.id}>{y.name}</option>{/each}
						</select>
					</div>
					<div class="field">
						<label for="p-usage">Est. yarn usage</label>
						<input id="p-usage" class="input" type="number" min="0" step="0.1" name="estimated_yarn_usage" bind:value={fUsage} placeholder="e.g. 0.5" />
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
</style>


