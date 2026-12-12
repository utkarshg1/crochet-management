<script lang="ts">
	import type { PageProps } from './$types';
	import { computeInsights, getAvailableYears, getCategories, fmtINR, fmtINRShort, fmtPct, type Filters, type PeriodKey, type Mode } from '#lib/analytics/insights.svelte';
	import ProfitComboChart from '#lib/components/insights/ProfitComboChart.svelte';
	import CategoryProfitChart from '#lib/components/insights/CategoryProfitChart.svelte';
	import ExpenseBreakdownChart from '#lib/components/insights/ExpenseBreakdownChart.svelte';
	import TopProductsCard from '#lib/components/insights/TopProductsCard.svelte';
	import YarnConsumptionCard from '#lib/components/insights/YarnConsumptionCard.svelte';

	let { data }: PageProps = $props();

	const now = new Date();
	const years = $derived(getAvailableYears(data.sales as any, data.purchases as any, data.orders as any));
	const categories = $derived(getCategories(data.products as any, data.sales as any));

	let period = $state<PeriodKey>('this_month');
	let year = $state<number | 'all'>('all');
	let month = $state<number | 'all'>('all');
	let category = $state('All');
	let mode = $state<Mode>('cash');

	// when quick period pill clicked, reset granular month/year to avoid confusing mixed state
	function setPeriod(p: PeriodKey) {
		period = p;
		year = 'all';
		month = 'all';
	}
	function onYearChange(e: Event) {
		const v = (e.target as HTMLSelectElement).value;
		year = v === 'all' ? 'all' : Number(v);
		period = 'this_year'; // mark as custom-ish; computeRange handles overrides
	}
	function onMonthChange(e: Event) {
		const v = (e.target as HTMLSelectElement).value;
		month = v === 'all' ? 'all' : Number(v);
		period = 'this_year';
	}
	function onCategoryChange(e: Event) {
		category = (e.target as HTMLSelectElement).value;
	}

	const filters: Filters = $derived({ period, year, month, category, mode });
	const ins = $derived(computeInsights({
		sales: data.sales as any,
		purchases: data.purchases as any,
		products: data.products as any,
		yarns: data.yarns as any,
		orders: data.orders as any,
		filters,
		now
	}));

	const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
	const periodPills: { key: PeriodKey; label: string }[] = [
		{ key: 'this_month', label: 'This Month' },
		{ key: 'last_3_months', label: 'Last 3 Months' },
		{ key: 'this_year', label: 'This Year' },
		{ key: 'all_time', label: 'All Time' }
	];

	function toggleCategory(name: string) {
		category = category === name ? 'All' : name;
	}
	function switchToLast3() { setPeriod('last_3_months'); category = 'All'; }
	function switchToAll() { setPeriod('all_time'); category = 'All'; }

	const profitPositive = $derived(ins.kpi.netProfit >= 0);
</script>

<div class="page insights-page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Insights</h1>
			<p class="page-sub">See how your crochet business is doing.</p>
		</div>
	</div>

	<!-- Sticky filter bar -->
	<div class="filter-sticky">
		<div class="filter-bar period-bar" role="tablist" aria-label="Period filter">
			{#each periodPills as p}
				<button
					type="button"
					role="tab"
					aria-selected={period === p.key && year === 'all' && month === 'all'}
					class="chip whitespace-nowrap shrink-0 text-xs px-3 py-1.5"
					class:selected={period === p.key && year === 'all' && month === 'all'}
					onclick={() => setPeriod(p.key)}
				>{p.label}</button>
			{/each}
		</div>

		<div class="filters-row">
			<div class="segmented" role="group" aria-label="Accounting mode">
				<button type="button" class="seg" class:active={mode === 'cash'} aria-pressed={mode === 'cash'} onclick={() => (mode = 'cash')}>Cash</button>
				<button type="button" class="seg" class:active={mode === 'accrual'} aria-pressed={mode === 'accrual'} onclick={() => (mode = 'accrual')}>Per-Order</button>
			</div>
			<div class="selects">
				<select class="mini-select" aria-label="Year" value={year === 'all' ? 'all' : String(year)} onchange={onYearChange}>
					<option value="all">Year: All</option>
					{#each years as y}<option value={String(y)}>{y}</option>{/each}
				</select>
				<select class="mini-select" aria-label="Month" value={month === 'all' ? 'all' : String(month)} onchange={onMonthChange}>
					<option value="all">Month: All</option>
					{#each monthNames as m, i}<option value={String(i)}>{m}</option>{/each}
				</select>
				<select class="mini-select cat-select" aria-label="Category" value={category} onchange={onCategoryChange}>
					<option value="All">Category: All</option>
					{#each categories as c}<option value={c}>{c}</option>{/each}
				</select>
			</div>
		</div>
		<p class="mode-hint">
			{#if mode === 'cash'}
				Cash basis: Net Profit = Delivered sales − purchases/spend logged in period.
			{:else}
				Per-order: Net Profit = Delivered sales − estimated yarn/extra cost of those orders (0 if not set).
			{/if}
		</p>
	</div>

	{#if !ins.hasData}
		<div class="card empty-state">
			<div class="empty-icon">📊</div>
			<h2 class="empty-title">No numbers for this period yet</h2>
			<p class="empty-text">There's no sales or spend recorded for <strong>{ins.periodLabel}</strong>{category !== 'All' ? ` in “${category}”` : ''}. Try a wider view to see your story.</p>
			<div class="empty-actions">
				<button class="btn btn-primary btn-sm" type="button" onclick={switchToLast3}>View Last 3 Months</button>
				<button class="btn btn-soft btn-sm" type="button" onclick={switchToAll}>View All Time</button>
			</div>
		</div>
	{:else}
		<!-- KPI cards -->
		<section class="summary-grid kpi-grid">
			<div class="summary-card kpi" class:kpi-pos={profitPositive} class:kpi-neg={!profitPositive}>
				<div class="summary-label">Net Profit</div>
				<div class="summary-value">{fmtINR(ins.kpi.netProfit)}</div>
				<div class="kpi-badges">
					<span class="badge" class:badge-pos={profitPositive} class:badge-neg={!profitPositive}>{ins.kpi.marginPct >= 0 ? '' : ''}{Math.round(ins.kpi.marginPct * 10) / 10}% margin</span>
				</div>
				<div class="summary-meta">
					{#if ins.kpi.deltaPct === null}
						vs previous period: —
					{:else}
						<span class:delta-pos={ins.kpi.deltaPct >= 0} class:delta-neg={ins.kpi.deltaPct < 0}>{fmtPct(ins.kpi.deltaPct)}</span> vs prev period
					{/if}
				</div>
			</div>

			<div class="summary-card kpi">
				<div class="summary-label">Total Sales</div>
				<div class="summary-value">{fmtINR(ins.kpi.totalSales)}</div>
				<div class="summary-meta">{ins.kpi.deliveredCount} delivered order{ins.kpi.deliveredCount === 1 ? '' : 's'}</div>
				<div class="summary-meta">AOV {fmtINR(ins.kpi.avgOrderValue)}</div>
			</div>

			<div class="summary-card kpi">
				<div class="summary-label">Total Spend</div>
				<div class="summary-value">{fmtINR(ins.kpi.totalSpend)}</div>
				<div class="summary-meta">{mode === 'cash' ? `All purchased items (by category in chart)` : `Yarn/materials (est.) ${fmtINR(ins.kpi.spendYarn)} · Extras ${fmtINR(ins.kpi.spendExtras)}`}</div>
				<div class="summary-meta muted">{mode === 'cash' ? 'Cash basis' : 'Per-order estimate'}</div>
			</div>

			<div class="summary-card kpi">
				<div class="summary-label">Top Winner</div>
				<div class="summary-value winner-name">{ins.kpi.topWinnerName}</div>
				<div class="summary-meta">{ins.kpi.topWinnerUnits} unit{ins.kpi.topWinnerUnits === 1 ? '' : 's'} sold</div>
				<div class="summary-meta"><span class="winner-profit">{fmtINR(ins.kpi.topWinnerProfit)}</span> net profit</div>
			</div>
		</section>

		<!-- Profit combo chart -->
		<section class="card chart-card">
			<div class="card-head">
				<h2 class="card-title" style="margin:0;">Sales, Spend & Net Profit</h2>
				<p class="card-sub">{ins.periodLabel}{category !== 'All' ? ` · ${category}` : ''}</p>
			</div>
			<ProfitComboChart data={ins.trend} />
			<div class="legend-row">
				<span class="leg"><i style="background:#8BB89A"></i>Sales</span>
				<span class="leg"><i style="background:#E5A998"></i>Spend</span>
				<span class="leg"><i class="line" style="background:#3D6B4C"></i>Net Profit</span>
			</div>
		</section>

		<section class="card chart-card">
			<div class="card-head">
				<h2 class="card-title" style="margin:0;">Profit by Category</h2>
				<p class="card-sub">Tap a bar to filter</p>
			</div>
			<CategoryProfitChart data={ins.categories} selected={category} onSelect={toggleCategory} />
		</section>

		<div class="two-col">
			<section class="card chart-card">
				<div class="card-head">
					<h2 class="card-title" style="margin:0;">Where the money went</h2>
					<p class="card-sub">{mode === 'cash' ? 'Purchases by type' : 'Estimated order costs'}</p>
				</div>
				<ExpenseBreakdownChart data={ins.expenses} total={ins.kpi.totalSpend} />
			</section>

			<section class="card chart-card">
				<div class="card-head">
					<h2 class="card-title" style="margin:0;">Top Products</h2>
					<p class="card-sub">By net profit</p>
				</div>
				<TopProductsCard data={ins.topProducts} />
			</section>
		</div>

		<section class="card chart-card">
			<div class="card-head">
				<h2 class="card-title" style="margin:0;">Material & Purchased Item Stock</h2>
				<p class="card-sub">Estimated used (linked sales) vs remaining purchased stock</p>
			</div>
			<YarnConsumptionCard data={ins.yarnUsage} />
		</section>
	{/if}
</div>

<style>
	.insights-page { gap: 14px; }
	.filter-sticky { position: sticky; top: 69px; z-index: 15; background: color-mix(in srgb, var(--bg) 94%, white); backdrop-filter: blur(6px); padding: 8px 0 10px; margin: -4px 0 0; border-bottom: 1px solid #efe6db; display: flex; flex-direction: column; gap: 10px; }
	.period-bar { padding-bottom: 0; }
	.filters-row { display: flex; gap: 10px; align-items: center; justify-content: space-between; flex-wrap: wrap; }
	.segmented { display: inline-flex; background: #f3ece4; border: 1px solid var(--border); border-radius: 12px; padding: 3px; gap: 3px; flex-shrink: 0; }
	.seg { min-height: 36px; padding: 6px 12px; border: none; border-radius: 9px; background: transparent; color: #7a706b; font-size: 12px; font-weight: 700; cursor: pointer; }
	.seg.active { background: #fff; color: #3a2f2b; box-shadow: 0 1px 3px rgba(0,0,0,0.06); }
	.selects { display: flex; gap: 8px; flex-wrap: wrap; flex: 1; justify-content: flex-end; }
	.mini-select { min-height: 38px; padding: 6px 10px; border-radius: 10px; border: 1px solid var(--border); background: #fffdfa; font-size: 12px; color: #4a3f3a; font-weight: 600; max-width: 140px; }
	.cat-select { max-width: 170px; }
	.mode-hint { margin: 0; font-size: 11px; color: var(--muted); line-height: 1.35; }

	.kpi { min-width: 0; }
	.kpi-pos { background: #EEF5F0; border-color: #D7E7DB; }
	.kpi-neg { background: #FDF3EE; border-color: #F2DCD3; }
	.kpi-badges { margin-top: 6px; }
	.badge { display: inline-flex; padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 800; }
	.badge-pos { background: #DCEFE3; color: #3D6B4C; }
	.badge-neg { background: #F9E6DF; color: #C86D51; }
	.delta-pos { color: #3D6B4C; font-weight: 700; }
	.delta-neg { color: #C86D51; font-weight: 700; }
	.winner-name { font-size: 16px; line-height: 1.2; word-break: break-word; }
	.winner-profit { color: #3D6B4C; font-weight: 800; }

	.chart-card { padding: 14px; }
	.card-head { margin-bottom: 10px; }
	.card-sub { margin: 4px 0 0; font-size: 12px; color: var(--muted); }
	.legend-row { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 10px; font-size: 11px; color: #6a615c; font-weight: 600; }
	.leg { display: inline-flex; align-items: center; gap: 6px; }
	.leg i { width: 10px; height: 10px; border-radius: 3px; display: inline-block; }
	.leg i.line { height: 3px; width: 14px; border-radius: 99px; }

	.two-col { display: grid; grid-template-columns: 1fr; gap: 14px; }
	@media (min-width: 760px) { .two-col { grid-template-columns: 1fr 1fr; } }

	.empty-state { text-align: center; padding: 28px 20px; background: #fffaf6; }
	.empty-icon { font-size: 34px; margin-bottom: 8px; }
	.empty-title { margin: 0; font-size: 18px; color: #3a2f2b; }
	.empty-text { margin: 8px 0 0; font-size: 13px; color: var(--muted); line-height: 1.5; }
	.empty-actions { display: flex; gap: 10px; justify-content: center; margin-top: 16px; flex-wrap: wrap; }
</style>
