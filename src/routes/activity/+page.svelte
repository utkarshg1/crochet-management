<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let showPurchase = $state(false);
	let showSale = $state(false);
	let editingPurchase: any = $state(null);
	let editingSale: any = $state(null);

	// purchase form
	let pId = $state('');
	let pDate = $state('');
	let pSupplier = $state('');
	let pYarnMode = $state<'existing'|'new'>('existing');
	let pYarnId = $state('');
	let pNewYarnName = $state('');
	let pNewYarnUnit = $state('skeins');
	let pQty = $state(1);
	let pCost = $state(0);
	let pNotes = $state('');

	// sale form
	let sId = $state('');
	let sDate = $state('');
	let sOrderId = $state('');
	let sProductId = $state('');
	let sProductName = $state('');
	let sQty = $state(1);
	let sAmount = $state(0);
	let sMode = $state('UPI');
	let sStatus = $state('Paid');

	function money(n: number) { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0); }
	function fmtDate(d: string) { if (!d) return ''; return new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }

	function openNewPurchase() {
		editingPurchase = null; pId=''; pDate=data.today; pSupplier=''; pYarnMode='existing'; pYarnId=''; pNewYarnName=''; pNewYarnUnit='skeins'; pQty=1; pCost=0; pNotes=''; showPurchase = true;
	}
	function openEditPurchase(p: any) {
		editingPurchase = p; pId=String(p.id); pDate=p.date||data.today; pSupplier=p.supplier||''; pYarnMode='existing'; pYarnId=p.yarn_id?String(p.yarn_id):''; pNewYarnName=''; pNewYarnUnit='skeins'; pQty=Number(p.quantity||0); pCost=Number(p.total_cost||0); pNotes=p.notes||''; showPurchase = true;
	}
	function openNewSale() {
		editingSale = null; sId=''; sDate=data.today; sOrderId=''; sProductId=''; sProductName=''; sQty=1; sAmount=0; sMode='UPI'; sStatus='Paid'; showSale = true;
	}
	function openEditSale(s: any) {
		editingSale = s; sId=String(s.id); sDate=s.date||data.today; sOrderId=s.order_id?String(s.order_id):''; sProductId=s.product_id?String(s.product_id):''; sProductName=s.product_name||''; sQty=Number(s.quantity||1); sAmount=Number(s.amount_received||0); sMode=s.payment_mode||'UPI'; sStatus=s.payment_status||'Paid'; showSale = true;
	}

	function onSaleProductChange() {
		const prod = data.products.find((p: any) => String(p.id) === String(sProductId));
		if (prod) {
			sProductName = prod.title;
			if (!editingSale && Number(prod.default_price) > 0) sAmount = Number(prod.default_price) * Number(sQty || 1);
		}
	}
	function onSaleOrderChange() {
		const o = data.orders.find((x: any) => String(x.id) === String(sOrderId));
		if (o && !sProductName) sProductName = o.product_notes || 'Order';
		if (o && !editingSale && Number(o.total_price) > 0) sAmount = Number(o.total_price);
	}

	const net = $derived(data.monthSales - data.monthSpend);
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Activity</h1>
			<p class="page-sub">Purchases & sales in one place.</p>
		</div>
	</div>

	<section class="summary-grid">
		<div class="summary-card green">
			<div class="summary-label">Sales this month</div>
			<div class="summary-value" style="font-size:20px;">{money(data.monthSales)}</div>
		</div>
		<div class="summary-card accent">
			<div class="summary-label">Yarn spend</div>
			<div class="summary-value" style="font-size:20px;">{money(data.monthSpend)}</div>
		</div>
		<div class="summary-card" style="grid-column: span 2;">
			<div class="summary-label">Net this month</div>
			<div class="summary-value" style="font-size:22px; color:{net >= 0 ? '#4f8a6e' : '#c95f5f'}">{money(net)}</div>
			<div class="summary-meta">A simple view (not accounting).</div>
		</div>
	</section>

	<div class="segmented">
		<a class="seg" class:active={data.tab === 'sales'} href="/activity?tab=sales">Sales</a>
		<a class="seg" class:active={data.tab === 'purchases'} href="/activity?tab=purchases">Purchases</a>
	</div>

	{#if data.tab === 'purchases'}
		<div class="list">
			{#if data.purchases.length === 0}
				<div class="empty"><span class="empty-icon">🧾</span>No purchases logged yet.</div>
			{:else}
				{#each data.purchases as p (p.id)}
					<button class="card row-btn" type="button" onclick={() => openEditPurchase(p)}>
						<div class="list-item-main">
							<div class="row-top">
								<p class="list-item-title">{p.yarn_name || 'Yarn purchase'}</p>
								<span class="amount spend">-{money(p.total_cost)}</span>
							</div>
							<div class="list-item-meta">
								<span>{fmtDate(p.date)}</span>
								{#if p.supplier}<span>{p.supplier}</span>{/if}
								<span>{Number(p.quantity)} {p.yarn_unit || 'units'}</span>
							</div>
							{#if p.notes}<p class="note">{p.notes}</p>{/if}
						</div>
					</button>
				{/each}
			{/if}
		</div>
		<button class="fab" type="button" aria-label="Add purchase" onclick={openNewPurchase}>+</button>
	{:else}
		<div class="list">
			{#if data.sales.length === 0}
				<div class="empty"><span class="empty-icon">💰</span>No sales recorded yet.</div>
			{:else}
				{#each data.sales as s (s.id)}
					<button class="card row-btn" type="button" onclick={() => openEditSale(s)}>
						<div class="list-item-main">
							<div class="row-top">
								<p class="list-item-title">{s.product_name || 'Sale'}{s.quantity > 1 ? ` ×${s.quantity}` : ''}</p>
								<span class="amount income">+{money(s.amount_received)}</span>
							</div>
							<div class="list-item-meta">
								<span>{fmtDate(s.date)}</span>
								{#if s.payment_mode}<span>{s.payment_mode}</span>{/if}
								<span class="pill {s.payment_status === 'Paid' ? 'pill-paid' : s.payment_status === 'Partial' ? 'pill-partial' : 'pill-pending'}">{s.payment_status}</span>
								{#if s.order_customer}<span>for {s.order_customer}</span>{/if}
							</div>
						</div>
					</button>
				{/each}
			{/if}
		</div>
		<button class="fab" type="button" aria-label="Add sale" onclick={openNewSale}>+</button>
	{/if}
</div>

{#if showPurchase}
	<div class="sheet-backdrop" onclick={(e) => { if (e.target === e.currentTarget) showPurchase = false; }} role="presentation">
		<div class="sheet">
			<div class="sheet-handle"></div>
			<h2 class="sheet-title">{editingPurchase ? 'Edit purchase' : 'Add purchase'}</h2>
			<form method="POST" action="?/savePurchase" class="sheet-form" use:enhance={() => { return async ({ update }) => { await update(); showPurchase = false; }; }}>
				<input type="hidden" name="id" value={pId} />
				<div class="field-row">
					<div class="field">
						<label for="pu-date">Date</label>
						<input id="pu-date" class="input" type="date" name="date" bind:value={pDate} />
					</div>
					<div class="field">
						<label for="pu-supplier">Supplier / shop</label>
						<input id="pu-supplier" class="input" name="supplier" bind:value={pSupplier} placeholder="e.g. Local yarn shop" />
					</div>
				</div>

				<div class="field">
					<label>Yarn</label>
					<div class="chips" style="margin-bottom:8px;">
						<button type="button" class="chip" class:selected={pYarnMode === 'existing'} onclick={() => (pYarnMode = 'existing')}>Pick existing</button>
						<button type="button" class="chip" class:selected={pYarnMode === 'new'} onclick={() => (pYarnMode = 'new')}>+ New yarn</button>
					</div>
					<input type="hidden" name="yarn_mode" value={pYarnMode} />
					{#if pYarnMode === 'existing'}
						<select class="input" name="yarn_id" bind:value={pYarnId}>
							<option value="">Select a yarn...</option>
							{#each data.yarns as y}<option value={y.id}>{y.name} ({Number(y.quantity)} {y.unit})</option>{/each}
						</select>
					{:else}
						<div class="field-row">
							<input class="input" name="new_yarn_name" bind:value={pNewYarnName} placeholder="New yarn name" />
							<select class="input" name="new_yarn_unit" bind:value={pNewYarnUnit}>
								<option>skeins</option><option>balls</option><option>grams</option><option>cones</option>
							</select>
						</div>
						<p class="muted" style="font-size:12px;margin:6px 0 0;">New yarn will be created and stock will be added automatically.</p>
					{/if}
				</div>

				<div class="field-row">
					<div class="field">
						<label for="pu-qty">Quantity bought</label>
						<input id="pu-qty" class="input" type="number" min="0" step="0.5" name="quantity" bind:value={pQty} />
					</div>
					<div class="field">
						<label for="pu-cost">Total cost (₹)</label>
						<input id="pu-cost" class="input" type="number" min="0" step="1" name="total_cost" bind:value={pCost} />
					</div>
				</div>
				<div class="field">
					<label for="pu-notes">Notes</label>
					<textarea id="pu-notes" class="input" name="notes" bind:value={pNotes} placeholder="Optional notes"></textarea>
				</div>
				<p class="muted" style="font-size:12px;margin:0;">Saving will add the quantity to the yarn's stock.</p>
				<div class="sheet-actions">
					{#if editingPurchase}
						<button type="button" class="btn btn-danger" onclick={() => { if(confirm('Delete this purchase? This will also reverse its stock effect.')) (document.getElementById('del-purchase') as HTMLFormElement).requestSubmit(); }}>Delete</button>
					{/if}
					<button type="button" class="btn btn-soft" onclick={() => (showPurchase = false)}>Cancel</button>
					<button type="submit" class="btn btn-primary">Save</button>
				</div>
			</form>
			{#if editingPurchase}
				<form id="del-purchase" method="POST" action="?/deletePurchase" use:enhance={() => { return async ({ update }) => { await update(); showPurchase = false; }; }} style="display:none;">
					<input type="hidden" name="id" value={pId} />
				</form>
			{/if}
		</div>
	</div>
{/if}

{#if showSale}
	<div class="sheet-backdrop" onclick={(e) => { if (e.target === e.currentTarget) showSale = false; }} role="presentation">
		<div class="sheet">
			<div class="sheet-handle"></div>
			<h2 class="sheet-title">{editingSale ? 'Edit sale' : 'Record sale'}</h2>
			<form method="POST" action="?/saveSale" class="sheet-form" use:enhance={() => { return async ({ update }) => { await update(); showSale = false; }; }}>
				<input type="hidden" name="id" value={sId} />
				<div class="field-row">
					<div class="field">
						<label for="s-date">Date</label>
						<input id="s-date" class="input" type="date" name="date" bind:value={sDate} />
					</div>
					<div class="field">
						<label for="s-mode">Payment mode</label>
						<select id="s-mode" class="input" name="payment_mode" bind:value={sMode}>
							<option>UPI</option><option>Cash</option><option>Card</option><option>Bank</option>
						</select>
					</div>
				</div>
				<div class="field">
					<label for="s-order">Linked order (optional)</label>
					<select id="s-order" class="input" name="order_id" bind:value={sOrderId} onchange={onSaleOrderChange}>
						<option value="">No linked order (walk-in / direct)</option>
						{#each data.orders as o}<option value={o.id}>{o.customer_name} — {o.product_notes || 'Order'}</option>{/each}
					</select>
				</div>
				<div class="field-row">
					<div class="field">
						<label for="s-product">Product (optional)</label>
						<select id="s-product" class="input" name="product_id" bind:value={sProductId} onchange={onSaleProductChange}>
							<option value="">Custom / not listed</option>
							{#each data.products as p}<option value={p.id}>{p.title} ({p.ready_stock} ready)</option>{/each}
						</select>
					</div>
					<div class="field">
						<label for="s-pname">Product name</label>
						<input id="s-pname" class="input" name="product_name" bind:value={sProductName} placeholder="e.g. Sunflower keychain" />
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label for="s-qty">Quantity</label>
						<input id="s-qty" class="input" type="number" min="1" step="1" name="quantity" bind:value={sQty} />
					</div>
					<div class="field">
						<label for="s-amt">Amount received (₹)</label>
						<input id="s-amt" class="input" type="number" min="0" step="1" name="amount_received" bind:value={sAmount} />
					</div>
				</div>
				<div class="field">
					<label>Payment status</label>
					<div class="chips">
						{#each ['Paid','Partial','Pending'] as st}
							<button type="button" class="chip" class:selected={sStatus === st} onclick={() => (sStatus = st)}>{st}</button>
						{/each}
					</div>
					<input type="hidden" name="payment_status" value={sStatus} />
				</div>
				<p class="muted" style="font-size:12px;margin:0;">If a ready-made product is selected, its stock will be reduced automatically.</p>
				<div class="sheet-actions">
					{#if editingSale}
						<button type="button" class="btn btn-danger" onclick={() => { if(confirm('Delete this sale? Stock will be restored if applicable.')) (document.getElementById('del-sale') as HTMLFormElement).requestSubmit(); }}>Delete</button>
					{/if}
					<button type="button" class="btn btn-soft" onclick={() => (showSale = false)}>Cancel</button>
					<button type="submit" class="btn btn-primary">Save</button>
				</div>
			</form>
			{#if editingSale}
				<form id="del-sale" method="POST" action="?/deleteSale" use:enhance={() => { return async ({ update }) => { await update(); showSale = false; }; }} style="display:none;">
					<input type="hidden" name="id" value={sId} />
				</form>
			{/if}
		</div>
	</div>
{/if}

<style>
	.segmented { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 4px; background: #f1e8df; border-radius: 14px; }
	.seg { min-height: 44px; display: inline-flex; align-items: center; justify-content: center; border-radius: 10px; text-decoration: none; font-weight: 800; color: #7a706b; font-size: 14px; }
	.seg.active { background: #fff; color: #3a2f2b; box-shadow: 0 1px 4px rgba(0,0,0,0.06); }
	.row-btn { width: 100%; text-align: left; cursor: pointer; border: 1px solid var(--border); }
	.row-btn:active { background: #fffaf7; }
	.row-top { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; }
	.amount { font-weight: 800; white-space: nowrap; font-size: 15px; }
	.amount.income { color: #4f8a6e; }
	.amount.spend { color: #c06a4a; }
	.note { margin: 6px 0 0; font-size: 12px; color: var(--muted); }
</style>


