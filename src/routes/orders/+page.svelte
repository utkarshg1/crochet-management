<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const statuses = ['All', 'New', 'In Progress', 'Ready', 'Delivered', 'Cancelled'] as const;
	const channels = ['Instagram', 'WhatsApp', 'Commission', 'Craft Fair', 'Walk-in', 'Other'] as const;

	let showForm = $state(false);
	let editing: any = $state(null);
	let showConvert: any = $state(null);

	// form fields
	let fId = $state('');
	let fCustomerId = $state('');
	let fName = $state('');
	let fChannel = $state('');
	let fNotes = $state('');
	let fDue = $state('');
	let fAdvance = $state(0);
	let fShipping = $state(0);
	let fTotal = $state(0);
	let fStatus = $state('New');
	type LineItem = { product_id: string; product_name: string; quantity: number; unit_price: number };
	let fItems = $state<LineItem[]>([]);

	// convert form
	let cAmount = $state(0);
	let cStatus = $state('Paid');

	function emptyItem(): LineItem { return { product_id: '', product_name: '', quantity: 1, unit_price: 0 }; }
	function addItem() { fItems = [...fItems, emptyItem()]; recalcTotalFromItems(); }
	function removeItem(i: number) {
		const next = fItems.filter((_, idx) => idx !== i);
		fItems = next.length > 0 ? next : [emptyItem()];
		recalcTotalFromItems();
	}
	function onItemProductChange(i: number) {
		const it = fItems[i];
		const p = data.products.find((x: any) => String(x.id) === String(it.product_id));
		if (p) {
			it.product_name = p.title || it.product_name;
			if (!it.unit_price) it.unit_price = Number(p.default_price || 0);
		}
		fItems = [...fItems];
		recalcTotalFromItems();
	}
	function recalcTotalFromItems() {
		const itemsTotal = fItems.reduce((a, it) => a + (Number(it.quantity)||0) * (Number(it.unit_price)||0), 0);
		fTotal = Number((itemsTotal + (Number(fShipping) || 0)).toFixed(2));
	}

	function openNew() {
		editing = null;
		fId = ''; fCustomerId=''; fName = ''; fChannel = ''; fNotes = ''; fDue = ''; fAdvance = 0; fShipping = 0; fTotal = 0; fStatus = 'New';
		fItems = [emptyItem()];
		showForm = true;
	}
	function openEdit(o: any) {
		editing = o;
		fId = String(o.id); fCustomerId = o.customer_id ? String(o.customer_id) : ''; fName = o.customer_name || ''; fChannel = o.contact_channel || '';
		fNotes = o.product_notes || ''; fDue = o.due_date || ''; fAdvance = Number(o.advance_paid || 0);
		fShipping = Number(o.shipping_charge || 0);
		fStatus = o.status || 'New';
		const items = (o.items || []).map((it: any) => ({ product_id: it.product_id ? String(it.product_id) : '', product_name: it.product_name || '', quantity: Number(it.quantity || 1), unit_price: Number(it.unit_price || 0) }));
		if (items.length > 0) {
			fItems = items;
		} else {
			// Legacy orders (no line items): seed one line so total stays auto-calculated
			const legacyTotal = Math.max(0, Number(o.total_price || 0) - Number(o.shipping_charge || 0));
			fItems = [{ product_id: '', product_name: o.product_notes || 'Custom order', quantity: 1, unit_price: legacyTotal }];
		}
		fTotal = Number((fItems.reduce((a, it) => a + (Number(it.quantity)||0) * (Number(it.unit_price)||0), 0) + (Number(fShipping)||0)).toFixed(2));
		showForm = true;
	}
	function openConvert(o: any) {
		showConvert = o;
		cAmount = Number(o.total_price || 0);
		cStatus = 'Paid';
	}
	function close() { showForm = false; }

	function onCustomerChange() {
		const c = data.customers.find((x: any) => String(x.id) === String(fCustomerId));
		if (c) fName = [c.first_name, c.last_name].filter(Boolean).join(' ');
	}

	function formatDate(d: string | null) { if (!d) return ''; return new Date(d + 'T00:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
	function money(n: number) { return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0); }
	function pillClass(s: string) { return s === 'New' ? 'pill-new' : s === 'In Progress' ? 'pill-progress' : s === 'Ready' ? 'pill-ready' : s === 'Delivered' ? 'pill-delivered' : 'pill-cancelled'; }
	const filteredCount = $derived(data.orders.length);
	const cTotal = $derived(showConvert ? Number(showConvert.total_price || 0) : 0);
	const cPending = $derived(Math.max(0, cTotal - Number(cAmount || 0)));
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Orders</h1>
			<p class="page-sub">{filteredCount} order{filteredCount === 1 ? '' : 's'} in view</p>
		</div>
	</div>

	<div class="search-wrap">
		<form method="GET" class="search-form">
			{#if data.filter && data.filter !== 'All'}<input type="hidden" name="status" value={data.filter} />{/if}
			<input class="input" name="q" placeholder="Search customer or notes..." value={data.q} />
		</form>
	</div>

	<div class="filter-bar gap-2 overflow-x-auto" role="tablist" aria-label="Order status filter">
		{#each statuses as s}
			<a
				class="chip whitespace-nowrap shrink-0 text-xs px-3 py-1.5"
				class:selected={data.filter === s}
				role="tab"
				aria-selected={data.filter === s}
				href={'/orders?status=' + encodeURIComponent(s) + (data.q ? '&q=' + encodeURIComponent(data.q) : '')}
			>{s}</a>
		{/each}
	</div>

	<div class="list">
		{#if data.orders.length === 0}
			<div class="empty"><span class="empty-icon">🧾</span>No orders found. Tap + to add one.</div>
		{:else}
			{#each data.orders as o (o.id)}
				<div class="card order-card" class:highlight={String(o.id) === String(data.highlight)} id={'order-' + o.id}>
					<div class="order-top">
						<div class="list-item-main">
							<p class="list-item-title">{o.customer_name}</p>
							<div class="list-item-meta">
								{#if o.contact_channel}<span>{o.contact_channel}</span>{/if}
								{#if o.due_date}<span>Due {formatDate(o.due_date)}</span>{/if}
							</div>
						</div>
						<span class="pill {pillClass(o.status)}">{o.status}</span>
					</div>
					{#if o.items && o.items.length > 0}
						<div class="order-items">
							{#each o.items as it}
								<div class="order-item-row">
									<span class="order-item-name">{it.product_name}</span>
									<span class="order-item-meta">x{Number(it.quantity || 1)} · {money(it.line_total || (Number(it.quantity||1)*Number(it.unit_price||0)))}</span>
								</div>
							{/each}
						</div>
					{/if}
					{#if o.product_notes}<p class="order-notes">{o.product_notes}</p>{/if}
					<div class="order-money">
						<span>Total <strong>{money(o.total_price)}</strong></span>
						{#if Number(o.shipping_charge || 0) > 0}<span class="muted">incl. shipping {money(o.shipping_charge)}</span>{/if}
						<span class="muted">·</span>
						<span>Advance <strong>{money(o.advance_paid)}</strong></span>
						{#if Number(o.total_price) - Number(o.advance_paid) > 0}
							<span class="balance">Balance {money(Number(o.total_price) - Number(o.advance_paid))}</span>
						{/if}
					</div>
					<div class="order-actions">
						<button class="btn btn-soft btn-sm" type="button" onclick={() => openEdit(o)}>Edit</button>
						<form method="POST" action="?/addTaskForOrder" use:enhance>
							<input type="hidden" name="id" value={o.id} />
							<input type="hidden" name="customer_name" value={o.customer_name} />
							<input type="hidden" name="product_notes" value={o.product_notes || ''} />
							<input type="hidden" name="due_date" value={o.due_date || ''} />
							<button class="btn btn-soft btn-sm" type="submit">+ To-do</button>
						</form>
						{#if o.status !== 'Delivered' && o.status !== 'Cancelled'}
							<button class="btn btn-soft btn-sm" type="button" onclick={() => openConvert(o)}>Convert to sale</button>
						{/if}
					</div>
					<div class="status-row">
						<span class="muted" style="font-size:11px;font-weight:700;">Move to:</span>
						<div class="chips">
							{#each ['New','In Progress','Ready','Delivered','Cancelled'] as s}
								{#if s !== o.status}
									<form method="POST" action="?/setStatus" use:enhance style="display:inline;">
										<input type="hidden" name="id" value={o.id} />
										<input type="hidden" name="status" value={s} />
										<button class="chip" type="submit" style="min-height:32px;padding:4px 10px;">{s}</button>
									</form>
								{/if}
							{/each}
						</div>
					</div>
				</div>
			{/each}
		{/if}
	</div>
</div>

<button class="fab" type="button" aria-label="Add order" onclick={openNew}>+</button>

{#if showForm}
	<div class="sheet-backdrop" onclick={(e) => { if (e.target === e.currentTarget) close(); }} role="presentation">
		<div class="sheet">
			<div class="sheet-handle"></div>
			<h2 class="sheet-title">{editing ? 'Edit order' : 'New order'}</h2>
			<form method="POST" action="?/save" class="sheet-form" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }}>
				<input type="hidden" name="id" value={fId} />
				<div class="field">
					<label for="o-cust">Customer (from list)</label>
					<select id="o-cust" class="input" name="customer_id" bind:value={fCustomerId} onchange={onCustomerChange}>
						<option value="">— Select or type below —</option>
						{#each data.customers as c}
							<option value={c.id}>{c.first_name} {c.last_name || ''}{c.contact ? ` (${c.contact})` : ''}</option>
						{/each}
					</select>
					<p class="muted" style="font-size:11px;margin:4px 0 0;">Manage customers in the Customers tab.</p>
				</div>
				<div class="field">
					<label for="o-name">Customer name / handle *</label>
					<input id="o-name" class="input" name="customer_name" bind:value={fName} required placeholder="e.g. Priya / @priya.knits" />
				</div>
				<div class="field">
					<label>Channel</label>
					<div class="chips">
						{#each channels as c}
							<button type="button" class="chip" class:selected={fChannel === c} onclick={() => (fChannel = fChannel === c ? '' : c)}>{c}</button>
						{/each}
					</div>
					<input type="hidden" name="contact_channel" value={fChannel} />
				</div>
				<div class="field">
					<div class="label-row">
						<label>Products</label>
						<button type="button" class="btn btn-soft btn-sm" onclick={addItem}>+ Add product</button>
					</div>
					<div class="items-editor">
						{#each fItems as it, i (i)}
							<div class="item-row">
								<div class="item-main">
									<select class="input" name="item_product_id" bind:value={it.product_id} onchange={() => onItemProductChange(i)}>
										<option value="">Custom item</option>
										{#each data.products as p (p.id)}
											<option value={String(p.id)}>{p.title}{p.default_price ? ' - ' + money(p.default_price) : ''}</option>
										{/each}
									</select>
									<input class="input" name="item_name" bind:value={it.product_name} placeholder="Product name / details" oninput={() => recalcTotalFromItems()} />
								</div>
								<div class="item-sub">
									<label class="mini-label">Qty
										<input class="input" type="number" min="1" step="1" name="item_qty" bind:value={it.quantity} oninput={recalcTotalFromItems} />
									</label>
									<label class="mini-label">Price (₹)
										<input class="input" type="number" min="0" step="1" name="item_price" bind:value={it.unit_price} oninput={recalcTotalFromItems} />
									</label>
									<div class="line-total">
										<span class="mini-label">Line</span>
										<strong>{money((Number(it.quantity)||0) * (Number(it.unit_price)||0))}</strong>
									</div>
									{#if fItems.length > 1}
										<button type="button" class="btn btn-ghost btn-sm remove-btn" aria-label="Remove item" onclick={() => removeItem(i)}>✕</button>
									{/if}
								</div>
							</div>
						{/each}
					</div>
					<p class="muted" style="font-size:11px;margin:6px 0 0;">Add multiple products with quantity. Total auto-calculates from items.</p>
				</div>
				<div class="field">
					<label for="o-notes">Notes / custom details</label>
					<textarea id="o-notes" class="input" name="product_notes" bind:value={fNotes} placeholder="Colors, size, delivery notes..."></textarea>
				</div>
				<div class="field-row">
					<div class="field">
						<label for="o-due">Due date</label>
						<input id="o-due" class="input" type="date" name="due_date" bind:value={fDue} />
					</div>
					<div class="field">
						<label for="o-status">Status</label>
						<select id="o-status" class="input" name="status" bind:value={fStatus}>
							<option>New</option><option>In Progress</option><option>Ready</option><option>Delivered</option><option>Cancelled</option>
						</select>
					</div>
				</div>
				<div class="field-row">
					<div class="field">
						<label for="o-adv">Advance paid (₹)</label>
						<input id="o-adv" class="input" type="number" min="0" step="1" name="advance_paid" bind:value={fAdvance} />
					</div>
					<div class="field">
						<label for="o-ship">Shipping charges (₹) <span class="muted" style="font-weight:600;">(optional)</span></label>
						<input id="o-ship" class="input" type="number" min="0" step="1" name="shipping_charge" bind:value={fShipping} oninput={recalcTotalFromItems} />
					</div>
				</div>
				<div class="field">
					<label for="o-total">Total price (₹) (auto)</label>
					<input id="o-total" class="input input-readonly" type="number" min="0" step="1" name="total_price" bind:value={fTotal} readonly tabindex="-1" aria-readonly="true" />
					<p class="muted" style="font-size:11px;margin:4px 0 0;">Calculated as line items total + shipping.</p>
				</div>
				<div class="sheet-actions">
					{#if editing}
						<button type="button" class="btn btn-danger" onclick={() => { if (!confirm('Delete this order?')) return; (document.getElementById('delete-order-form') as HTMLFormElement).requestSubmit(); }}>Delete</button>
					{/if}
					<button type="button" class="btn btn-soft" onclick={close}>Cancel</button>
					<button type="submit" class="btn btn-primary">Save</button>
				</div>
			</form>
			{#if editing}
				<form id="delete-order-form" method="POST" action="?/delete" use:enhance={() => { return async ({ update }) => { await update(); close(); }; }} style="display:none;">
					<input type="hidden" name="id" value={fId} />
				</form>
			{/if}
		</div>
	</div>
{/if}

{#if showConvert}
	<div class="sheet-backdrop" onclick={(e) => { if (e.target === e.currentTarget) showConvert = null; }} role="presentation">
		<div class="sheet">
			<div class="sheet-handle"></div>
			<h2 class="sheet-title">Convert to sale</h2>
			<p class="muted" style="margin:-6px 0 14px;font-size:13px;">Mark <strong>{showConvert.customer_name}</strong>'s order as delivered and record the sale.</p>
			<form method="POST" action="?/convertToSale" class="sheet-form" use:enhance={() => { return async ({ update }) => { await update(); showConvert = null; }; }}>
				<input type="hidden" name="id" value={showConvert.id} />
				<input type="hidden" name="customer_id" value={showConvert.customer_id || ''} />
				<input type="hidden" name="product_name" value={showConvert.product_notes || 'Custom order'} />
				<input type="hidden" name="total_amount" value={cTotal} />
				<div class="field">
					<label for="c-date">Date</label>
					<input id="c-date" class="input" type="date" name="date" value={data.today} />
				</div>
				<div class="field">
					<label for="c-total">Total amount (₹)</label>
					<input id="c-total" class="input" type="number" min="0" step="1" value={cTotal} readonly />
				</div>
				<div class="field-row">
					<div class="field">
						<label for="c-status">Payment status</label>
						<select id="c-status" class="input" name="payment_status" bind:value={cStatus} onchange={() => { if (cStatus === 'Paid') cAmount = cTotal; if (cStatus === 'Pending') cAmount = 0; }}>
							<option>Paid</option><option>Partial</option><option>Pending</option>
						</select>
					</div>
					<div class="field">
						<label for="c-mode">Payment mode</label>
						<select id="c-mode" class="input" name="payment_mode">
							<option>UPI</option><option>Cash</option><option>Card</option><option>Bank</option>
						</select>
					</div>
				</div>
				<div class="field">
					<label for="c-amt">Amount received now (₹)</label>
					<input id="c-amt" class="input" type="number" min="0" max={cTotal} step="1" name="amount" bind:value={cAmount} oninput={() => { if (cAmount >= cTotal && cTotal > 0) cStatus = 'Paid'; else if (cAmount <= 0) cStatus = 'Pending'; else cStatus = 'Partial'; }} />
				</div>
				{#if cStatus === 'Partial' || (cPending > 0 && cStatus !== 'Paid')}
					<div class="pending-box">Pending amount: <strong>{money(cPending)}</strong></div>
				{/if}
				<div class="sheet-actions">
					<button type="button" class="btn btn-soft" onclick={() => (showConvert = null)}>Cancel</button>
					<button type="submit" class="btn btn-primary">Record sale</button>
				</div>
			</form>
		</div>
	</div>
{/if}

<style>
	.search-wrap { margin-top: -4px; }
	.search-form { display: flex; gap: 8px; }
	.order-card { display: flex; flex-direction: column; gap: 10px; padding: 14px; }
	.order-card.highlight { outline: 2px solid #f0cfc2; background: #fffaf8; }
	.order-top { display: flex; gap: 10px; align-items: flex-start; justify-content: space-between; }
	.order-notes { margin: 0; font-size: 13px; color: #5a504b; background: #fbf7f3; padding: 8px 10px; border-radius: 10px; }
	.order-money { display: flex; flex-wrap: wrap; gap: 6px 10px; font-size: 13px; color: #5a504b; align-items: center; }
	.balance { color: #c06a4a; font-weight: 700; }
	.order-actions { display: flex; flex-wrap: wrap; gap: 8px; }
	.status-row { display: flex; flex-direction: column; gap: 8px; padding-top: 10px; border-top: 1px dashed var(--border); }
	.pending-box { padding: 10px 12px; background: #fff5db; border: 1px solid #f3e6c2; color: #9a6b10; border-radius: 10px; font-size: 13px; }
	.order-items { display:flex; flex-direction:column; gap:6px; padding:8px 10px; background:#fbf7f3; border-radius:10px; }
	.order-item-row { display:flex; justify-content:space-between; gap:10px; font-size:12px; }
	.order-item-name { color:#4f4540; font-weight:600; }
	.order-item-meta { color: var(--muted); white-space:nowrap; }
	.label-row { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px; }
	.items-editor { display:flex; flex-direction:column; gap:10px; }
	.item-row { padding:10px; border:1px solid var(--border); border-radius:12px; background:#fffaf8; display:flex; flex-direction:column; gap:8px; }
	.item-main { display:flex; flex-direction:column; gap:8px; }
	.item-sub { display:grid; grid-template-columns: 80px 1fr auto auto; gap:8px; align-items:end; }
	.mini-label { display:flex; flex-direction:column; gap:4px; font-size:11px; color:var(--muted); font-weight:700; }
	.line-total { display:flex; flex-direction:column; gap:4px; font-size:13px; color:#5a4a44; min-width:64px; }
	.remove-btn { min-height:40px; padding:0 10px; color:#a06158; }
	@media (max-width: 520px) { .item-sub { grid-template-columns: 1fr 1fr auto; } .line-total { order: 3; } .remove-btn { order: 4; } }
.input-readonly { background:#f6f1ec; color:#6f655f; cursor:not-allowed; pointer-events:none; }
</style>
