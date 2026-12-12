<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let showForm = $state(false);
	let editing: any = $state(null);

	let fId = $state('');
	let fName = $state('');
	let fBrand = $state('');
	let fColor = $state('#d8a7a0');
	let fFiber = $state('');
	let fQty = $state(0);
	let fUnit = $state('skeins');
	let fCost = $state(0);
	let fThreshold = $state(1);
	let fProductCode = $state('');
	let fCategoryId = $state('');

	const units = ['skeins', 'balls', 'grams', 'cones', 'pieces', 'packs'];

	function openNew() {
		editing = null;
		fId=''; fName=''; fBrand=''; fColor='#d8a7a0'; fFiber=''; fQty=0; fUnit='skeins'; fCost=0; fThreshold=1; fProductCode=''; fCategoryId='';
		showForm = true;
	}
	function openEdit(y: any) {
		editing = y;
		fId = String(y.id); fName = y.name || ''; fBrand = y.brand || ''; fColor = y.color || '#d8a7a0';
		fFiber = y.fiber_weight || ''; fQty = Number(y.quantity || 0); fUnit = y.unit || 'skeins';
		fCost = Number(y.cost_per_unit || 0); fThreshold = Number(y.low_stock_threshold || 0); fProductCode = y.product_code || ''; fCategoryId = y.category_id ? String(y.category_id) : '';
		showForm = true;
	}
	function close() { showForm = false; }
	function isLow(y: any) { return Number(y.quantity) <= Number(y.low_stock_threshold); }
	function money(n: number) { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0); }
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Purchased Products</h1>
			<p class="page-sub">Yarns, supplies, and other purchased items.</p>
		</div>
		<a class="btn btn-soft btn-sm" href="/categories">Categories</a>
	</div>

	<div class="search-wrap">
		<form method="GET" class="search-form">
			{#if data.filter && data.filter !== 'All'}<input type="hidden" name="filter" value={data.filter} />{/if}
			<input class="input" name="q" placeholder="Search name, brand, code, category..." value={data.q} />
		</form>
	</div>

	<div class="filter-bar">
		{#each ['All', 'Low Stock', 'In Stock'] as f}
			<a class="chip" class:selected={data.filter === f} href={'/purchased-products?filter=' + encodeURIComponent(f) + (data.q ? '&q=' + encodeURIComponent(data.q) : '')}>{f}</a>
		{/each}
	</div>

	<div class="list">
		{#if data.yarns.length === 0}
			<div class="empty"><span class="empty-icon">🛍️</span>No purchased items yet. Add yarns, supplies, or other products you buy.</div>
		{:else}
			{#each data.yarns as y (y.id)}
				<div class="card yarn-card">
					<div class="yarn-top">
						<div class="swatch" style="background:{y.color || '#e8ddd3'}" aria-label="Color swatch"></div>
						<div class="list-item-main">
							<p class="list-item-title">{y.name}</p>
							<div class="list-item-meta">
								<span class="pill pill-progress">{y.category_name || y.item_type || 'Uncategorized'}</span>
								{#if y.brand}<span>{y.brand}</span>{/if}
								{#if y.fiber_weight}<span>{y.fiber_weight}</span>{/if}
								{#if y.product_code}<span>Code: {y.product_code}</span>{/if}
								{#if y.cost_per_unit}<span>{money(y.cost_per_unit)} / {y.unit}</span>{/if}
							</div>
						</div>
						<span class="pill {isLow(y) ? 'pill-low' : 'pill-ok'}">{isLow(y) ? 'Low' : 'OK'}</span>
					</div>

					<div class="yarn-stock">
						<div class="stock-info">
							<span class="stock-num">{Number(y.quantity)}</span>
							<span class="stock-unit">{y.unit}</span>
							<span class="muted" style="font-size:12px;">· threshold {Number(y.low_stock_threshold)}</span>
						</div>
						<div class="stepper">
							<form method="POST" action="?/adjust" use:enhance>
								<input type="hidden" name="id" value={y.id} />
								<input type="hidden" name="delta" value="-1" />
								<button class="stepper-btn" type="submit" aria-label="Decrease">−</button>
							</form>
							<form method="POST" action="?/adjust" use:enhance>
								<input type="hidden" name="id" value={y.id} />
								<input type="hidden" name="delta" value="1" />
								<button class="stepper-btn" type="submit" aria-label="Increase">+</button>
							</form>
						</div>
					</div>

					<div class="order-actions">
						<button class="btn btn-soft btn-sm" type="button" onclick={() => openEdit(y)}>Edit</button>
						{#if isLow(y)}
							<form method="POST" action="?/restockTask" use:enhance>
								<input type="hidden" name="name" value={y.name} />
								<input type="hidden" name="color" value={y.color || ''} />
								<button class="btn btn-soft btn-sm" type="submit">+ Restock to-do</button>
							</form>
						{/if}
					</div>
				</div>
			{/each}
		{/if}
	</div>
</div>

<button class="fab" type="button" aria-label="Add purchased item" onclick={openNew}>+</button>

{#if showForm}
	<div class="sheet-backdrop" onclick={(e) => { if (e.target === e.currentTarget) close(); }} role="presentation">
		<div class="sheet">
			<div class="sheet-handle"></div>
			<h2 class="sheet-title">{editing ? 'Edit purchased item' : 'Add purchased item'}</h2>
			<form method="POST" action="?/save" class="sheet-form" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }}>
				<input type="hidden" name="id" value={fId} />
				<div class="field">
					<label for="y-name">Item name *</label>
					<input id="y-name" class="input" name="name" bind:value={fName} required placeholder="e.g. Milk Cotton / Safety eyes / Gift box" />
				</div>
				<div class="field-row">
					<div class="field">
						<label for="y-brand">Brand</label>
						<input id="y-brand" class="input" name="brand" bind:value={fBrand} placeholder="Optional" />
					</div>
					<div class="field">
						<label for="y-fiber">Fiber / weight</label>
						<input id="y-fiber" class="input" name="fiber_weight" bind:value={fFiber} placeholder="e.g. Cotton DK" />
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<div class="label-row">
							<label for="y-type">Category</label>
							<a class="link-small" href="/categories">Manage</a>
						</div>
						<select id="y-type" class="input" name="category_id" bind:value={fCategoryId}>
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
						<label for="y-code">Product code (for repurchase)</label>
						<input id="y-code" class="input" name="product_code" bind:value={fProductCode} placeholder="e.g. SKU / item code" />
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label for="y-color">Color (swatch)</label>
						<div class="color-row">
							<input id="y-color" class="color-input" type="color" name="color" bind:value={fColor} />
							<span class="muted" style="font-size:13px;">{fColor}</span>
						</div>
					</div>
					<div class="field">
						<label for="y-unit">Unit</label>
						<select id="y-unit" class="input" name="unit" bind:value={fUnit}>
							{#each units as u}<option value={u}>{u}</option>{/each}
						</select>
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label>Quantity</label>
						<div class="stepper">
							<button type="button" class="stepper-btn" onclick={() => (fQty = Math.max(0, Number(fQty) - 1))}>−</button>
							<input class="input stepper-input" type="number" min="0" step="0.5" name="quantity" bind:value={fQty} />
							<button type="button" class="stepper-btn" onclick={() => (fQty = Number(fQty) + 1)}>+</button>
						</div>
					</div>
					<div class="field">
						<label>Low-stock threshold</label>
						<div class="stepper">
							<button type="button" class="stepper-btn" onclick={() => (fThreshold = Math.max(0, Number(fThreshold) - 1))}>−</button>
							<input class="input stepper-input" type="number" min="0" step="0.5" name="low_stock_threshold" bind:value={fThreshold} />
							<button type="button" class="stepper-btn" onclick={() => (fThreshold = Number(fThreshold) + 1)}>+</button>
						</div>
					</div>
				</div>
				<div class="field">
					<label for="y-cost">Cost per unit (₹)</label>
					<input id="y-cost" class="input" type="number" min="0" step="1" name="cost_per_unit" bind:value={fCost} />
				</div>
				<div class="sheet-actions">
					{#if editing}
						<button type="button" class="btn btn-danger" onclick={() => {
							if (!confirm('Delete this yarn?')) return;
							const f = document.getElementById('delete-yarn-form');
							if (f) (f as HTMLFormElement).requestSubmit();
						}}>Delete</button>
					{/if}
					<button type="button" class="btn btn-soft" onclick={close}>Cancel</button>
					<button type="submit" class="btn btn-primary">Save</button>
				</div>
			</form>
			{#if editing}
				<form id="delete-yarn-form" method="POST" action="?/delete" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }} style="display:none;">
					<input type="hidden" name="id" value={fId} />
				</form>
			{/if}
		</div>
	</div>
{/if}

<style>
	.yarn-card { display: flex; flex-direction: column; gap: 12px; }
	.yarn-top { display: flex; gap: 12px; align-items: flex-start; }
	.swatch { width: 38px; height: 38px; border-radius: 12px; border: 2px solid rgba(0,0,0,0.06); flex-shrink: 0; }
	.yarn-stock { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; background: #fbf7f3; border-radius: 12px; }
	.stock-info { display: flex; align-items: baseline; gap: 6px; }
	.stock-num { font-size: 22px; font-weight: 800; color: #3a2f2b; }
	.stock-unit { font-size: 13px; color: var(--muted); font-weight: 600; }
	.color-row { display: flex; align-items: center; gap: 10px; min-height: 46px; }
	.color-input { width: 52px; height: 46px; border: 1px solid var(--border); border-radius: 12px; padding: 4px; background: #fff; }
	.stepper-input { width: 72px; text-align: center; padding: 8px 6px; }
.label-row { display:flex; align-items:center; justify-content:space-between; gap:8px; }
	.link-small { font-size:12px; font-weight:700; color: var(--rose-600, #a86e67); text-decoration:none; }
</style>


