export type PeriodKey = 'this_month' | 'last_3_months' | 'this_year' | 'all_time';
export type Mode = 'cash' | 'accrual';

export interface SaleRow {
	id: number;
	date: string;
	order_id: number | null;
	product_id: number | null;
	product_name: string | null;
	quantity: number;
	amount_received: number;
	payment_mode: string | null;
	payment_status: string;
	customer_id: number | null;
	total_amount: number;
}
export interface PurchaseRow {
	id: number;
	date: string;
	supplier: string | null;
	yarn_id: number | null;
	quantity: number;
	total_cost: number;
	notes: string | null;
	yarn_name?: string | null;
}
export interface ProductRow {
	id: number;
	title: string;
	category_size: string | null;
	default_price: number;
	ready_stock: number;
	product_type: string;
	linked_yarn_id: number | null;
	estimated_yarn_usage: number | null;
}
export interface YarnRow {
	id: number;
	name: string;
	brand: string | null;
	color: string | null;
	quantity: number;
	unit: string;
	cost_per_unit: number;
	low_stock_threshold: number;
	item_type?: string | null;
	category_id?: number | null;
	category_name?: string | null;
}
export interface OrderRow {
	id: number;
	customer_name: string;
	product_notes: string | null;
	total_price: number;
	status: string;
	created_at: string;
	due_date: string | null;
}

export interface Filters {
	period: PeriodKey;
	year: number | 'all';
	month: number | 'all'; // 0-11 or 'all'
	category: string; // 'All' or specific
	mode: Mode;
}

export interface KPI {
	netProfit: number;
	marginPct: number;
	prevNetProfit: number;
	deltaPct: number | null;
	totalSales: number;
	deliveredCount: number;
	avgOrderValue: number;
	totalSpend: number;
	spendYarn: number;
	spendExtras: number;
	topWinnerName: string;
	topWinnerUnits: number;
	topWinnerProfit: number;
}

export interface TrendPoint {
	label: string;
	sales: number;
	spend: number;
	profit: number;
	margin: number;
}

export interface CategoryPoint {
	name: string;
	profit: number;
	margin: number;
	sales: number;
}

export interface ExpenseSlice {
	name: string;
	value: number;
	color: string;
}

export interface TopProduct {
	name: string;
	units: number;
	profit: number;
	avgProfit: number;
	revenue: number;
}

export interface YarnUsage {
	name: string;
	consumed: number;
	remaining: number;
	unit: string;
}

export interface InsightsResult {
	kpi: KPI;
	trend: TrendPoint[];
	categories: CategoryPoint[];
	expenses: ExpenseSlice[];
	topProducts: TopProduct[];
	yarnUsage: YarnUsage[];
	hasData: boolean;
	periodLabel: string;
	rangeStart: string | null;
	rangeEnd: string | null;
	prevRangeStart: string | null;
	prevRangeEnd: string | null;
}

function parseDate(d: string | null | undefined): Date | null {
	if (!d) return null;
	// support YYYY-MM-DD or datetime
	const s = String(d).slice(0, 10);
	const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
	if (!m) return null;
	const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
	if (Number.isNaN(dt.getTime())) return null;
	return dt;
}

function iso(d: Date): string {
	const y = d.getFullYear();
	const m = String(d.getMonth() + 1).padStart(2, '0');
	const day = String(d.getDate()).padStart(2, '0');
	return `${y}-${m}-${day}`;
}

function startOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth(), 1); }
function endOfMonth(d: Date) { return new Date(d.getFullYear(), d.getMonth() + 1, 0); }
function addMonths(d: Date, n: number) { return new Date(d.getFullYear(), d.getMonth() + n, 1); }

export function getAvailableYears(sales: SaleRow[], purchases: PurchaseRow[], orders: OrderRow[]): number[] {
	const set = new Set<number>();
	const nowY = new Date().getFullYear();
	set.add(nowY);
	for (const s of sales) { const d = parseDate(s.date); if (d) set.add(d.getFullYear()); }
	for (const p of purchases) { const d = parseDate(p.date); if (d) set.add(d.getFullYear()); }
	for (const o of orders) { const d = parseDate(o.created_at) || parseDate(o.due_date); if (d) set.add(d.getFullYear()); }
	return Array.from(set).sort((a, b) => b - a);
}

export function getCategories(products: ProductRow[], sales: SaleRow[]): string[] {
	const set = new Set<string>();
	for (const p of products) { const c = (p.category_size || '').trim(); if (c) set.add(c); }
	// also include categories implied by sale->product mapping handled later; keep product categories as source of truth
	// fallback: if no categories at all, none
	// also add 'Uncategorized' only when relevant in UI
	return Array.from(set).sort((a, b) => a.localeCompare(b));
}

function inRange(d: Date | null, start: Date | null, end: Date | null): boolean {
	if (!d) return false;
	if (start && d < start) return false;
	if (end && d > end) return false;
	return true;
}

export function computeRange(filters: Filters, now = new Date()): { start: Date | null; end: Date | null; prevStart: Date | null; prevEnd: Date | null; label: string } {
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	let start: Date | null = null;
	let end: Date | null = today;
	let prevStart: Date | null = null;
	let prevEnd: Date | null = null;
	let label = '';

	if (filters.period === 'this_month') {
		start = startOfMonth(today);
		end = endOfMonth(today);
		prevStart = startOfMonth(addMonths(today, -1));
		prevEnd = endOfMonth(addMonths(today, -1));
		label = 'This Month';
	} else if (filters.period === 'last_3_months') {
		start = startOfMonth(addMonths(today, -2));
		end = endOfMonth(today);
		prevEnd = new Date(start.getFullYear(), start.getMonth(), 0); // day before start
		prevStart = startOfMonth(addMonths(start, -3));
		label = 'Last 3 Months';
	} else if (filters.period === 'this_year') {
		start = new Date(today.getFullYear(), 0, 1);
		end = new Date(today.getFullYear(), 11, 31);
		prevStart = new Date(today.getFullYear() - 1, 0, 1);
		prevEnd = new Date(today.getFullYear() - 1, 11, 31);
		label = 'This Year';
	} else {
		// all time
		start = null; end = null; prevStart = null; prevEnd = null; label = 'All Time';
	}

	// granular overrides
	if (filters.year !== 'all' && filters.month !== 'all') {
		start = new Date(filters.year, filters.month, 1);
		end = endOfMonth(start);
		const prev = addMonths(start, -1);
		prevStart = startOfMonth(prev);
		prevEnd = endOfMonth(prev);
		label = start.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
	} else if (filters.year !== 'all' && filters.month === 'all') {
		start = new Date(filters.year, 0, 1);
		end = new Date(filters.year, 11, 31);
		prevStart = new Date(filters.year - 1, 0, 1);
		prevEnd = new Date(filters.year - 1, 11, 31);
		label = String(filters.year);
	} else if (filters.year === 'all' && filters.month !== 'all') {
		// specific month across all years doesn't make much sense; treat as current year month
		const y = today.getFullYear();
		start = new Date(y, filters.month, 1);
		end = endOfMonth(start);
		const prev = addMonths(start, -1);
		prevStart = startOfMonth(prev); prevEnd = endOfMonth(prev);
		label = start.toLocaleString('en-IN', { month: 'long', year: 'numeric' });
	}

	return { start, end, prevStart, prevEnd, label };
}

function saleRevenue(s: SaleRow): number {
	const total = Number(s.total_amount || 0);
	const received = Number(s.amount_received || 0);
	return total > 0 ? total : received;
}

function saleCategory(s: SaleRow, productMap: Map<number, ProductRow>): string {
	if (s.product_id && productMap.has(s.product_id)) {
		const p = productMap.get(s.product_id)!;
		const c = (p.category_size || '').trim();
		return c || 'Uncategorized';
	}
	return 'Uncategorized';
}

function expenseType(p: PurchaseRow, yarnMap: Map<number, YarnRow>): string {
	if (p.yarn_id) {
		const y = yarnMap.get(Number(p.yarn_id));
		const name = String(y?.category_name || y?.item_type || '').trim();
		if (name) return name;
	}
	const text = `${p.notes || ''} ${p.supplier || ''}`.toLowerCase();
	if (/packag|box|bag|wrap|ribbon|label|tag/.test(text)) return 'Packaging';
	if (/accessor|finding|button|bead|hook|needle|zip|clasp|ring|eye|keychain/.test(text)) return 'Accessories/Findings';
	return 'Other';
}

function monthKey(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
function monthLabel(d: Date) { return d.toLocaleString('en-IN', { month: 'short' }); }
function monthLabelYear(d: Date) { return d.toLocaleString('en-IN', { month: 'short', year: '2-digit' }); }

function weekOfMonth(d: Date) { return Math.floor((d.getDate() - 1) / 7) + 1; }

export function computeInsights(input: {
	sales: SaleRow[];
	purchases: PurchaseRow[];
	products: ProductRow[];
	yarns: YarnRow[];
	orders: OrderRow[];
	filters: Filters;
	now?: Date;
}): InsightsResult {
	const { sales, purchases, products, yarns, orders, filters } = input;
	const now = input.now || new Date();
	const { start, end, prevStart, prevEnd, label } = computeRange(filters, now);

	const productMap = new Map<number, ProductRow>();
	for (const p of products) productMap.set(Number(p.id), p);
	const yarnMap = new Map<number, YarnRow>();
	for (const y of yarns) yarnMap.set(Number(y.id), y);

	const catFilter = (filters.category || 'All').trim();
	const catMatch = (c: string) => catFilter === 'All' || c === catFilter;

	// filter sales/purchases in range
	const salesInRange = sales.filter((s) => inRange(parseDate(s.date), start, end));
	const purchasesInRange = purchases.filter((p) => inRange(parseDate(p.date), start, end));

	// apply category filter to sales (and to accrual spend derived from those sales)
	const filteredSales = salesInRange.filter((s) => catMatch(saleCategory(s, productMap)));
	// for purchases, category filter only applies meaningfully to yarn-linked purchases whose yarn maps via products? hard to map.
	// We'll apply category filter to purchases only when a specific product category is selected by mapping yarn->product categories.
	const yarnCategorySet = (yarnId: number): Set<string> => {
		const set = new Set<string>();
		for (const p of products) {
			if (p.linked_yarn_id && Number(p.linked_yarn_id) === Number(yarnId)) {
				set.add((p.category_size || '').trim() || 'Uncategorized');
			}
		}
		return set;
	};
	const filteredPurchases = purchasesInRange.filter((p) => {
		if (catFilter === 'All') return true;
		if (p.yarn_id) {
			const cats = yarnCategorySet(Number(p.yarn_id));
			// if yarn not linked to a category, include it under 'Uncategorized'
			if (cats.size === 0) return catFilter === 'Uncategorized';
			return cats.has(catFilter);
		}
		// non-yarn purchases (extras) — include only when viewing All or Uncategorized? better include for All only
		return false;
	});

	const totalSales = filteredSales.reduce((a, s) => a + saleRevenue(s), 0);
	const deliveredCount = filteredSales.length; // sales records = delivered/recorded sales
	const avgOrderValue = deliveredCount > 0 ? totalSales / deliveredCount : 0;

	const spendMaterials = filteredPurchases.reduce((a, p) => a + Number(p.total_cost || 0), 0);
	const spendYarn = filteredPurchases.filter((p) => String(expenseType(p, yarnMap)).toLowerCase() === 'yarn').reduce((a, p) => a + Number(p.total_cost || 0), 0);
	const spendExtras = Math.max(0, spendMaterials - spendYarn);
	const cashSpend = spendMaterials;

	// accrual spend: estimated yarn cost + packaging/extras cost of delivered (filtered) sales
	let accrualYarnCost = 0;
	for (const s of filteredSales) {
		if (s.product_id && productMap.has(Number(s.product_id))) {
			const prod = productMap.get(Number(s.product_id))!;
			if (prod.linked_yarn_id && prod.estimated_yarn_usage) {
				const yarn = yarnMap.get(Number(prod.linked_yarn_id));
				const cpu = yarn ? Number(yarn.cost_per_unit || 0) : 0;
				accrualYarnCost += Number(prod.estimated_yarn_usage || 0) * cpu * Math.max(1, Number(s.quantity || 1));
			}
		}
	}
	const accrualExtras = 0; // no packaging/extras cost fields on orders/sales; fallback 0
	const accrualSpend = accrualYarnCost + accrualExtras;

	const totalSpend = filters.mode === 'cash' ? cashSpend : accrualSpend;
	const netProfit = totalSales - totalSpend;
	const marginPct = totalSales > 0 ? (netProfit / totalSales) * 100 : 0;

	// previous period
	const prevSales = sales.filter((s) => inRange(parseDate(s.date), prevStart, prevEnd)).filter((s) => catMatch(saleCategory(s, productMap)));
	const prevPurchases = purchases.filter((p) => inRange(parseDate(p.date), prevStart, prevEnd)).filter((p) => {
		if (catFilter === 'All') return true;
		if (p.yarn_id) { const cats = yarnCategorySet(Number(p.yarn_id)); if (cats.size === 0) return catFilter === 'Uncategorized'; return cats.has(catFilter); }
		return false;
	});
	const prevSalesTotal = prevSales.reduce((a, s) => a + saleRevenue(s), 0);
	const prevCashSpend = prevPurchases.reduce((a, p) => a + Number(p.total_cost || 0), 0);
	let prevAccrual = 0;
	for (const s of prevSales) {
		if (s.product_id && productMap.has(Number(s.product_id))) {
			const prod = productMap.get(Number(s.product_id))!;
			if (prod.linked_yarn_id && prod.estimated_yarn_usage) {
				const yarn = yarnMap.get(Number(prod.linked_yarn_id));
				const cpu = yarn ? Number(yarn.cost_per_unit || 0) : 0;
				prevAccrual += Number(prod.estimated_yarn_usage || 0) * cpu * Math.max(1, Number(s.quantity || 1));
			}
		}
	}
	const prevNetProfit = prevSalesTotal - (filters.mode === 'cash' ? prevCashSpend : prevAccrual);
	const deltaPct = prevNetProfit !== 0 ? ((netProfit - prevNetProfit) / Math.abs(prevNetProfit)) * 100 : (netProfit !== 0 ? 100 : null);

	// trend
	const singleMonth = start && end && start.getFullYear() === end.getFullYear() && start.getMonth() === end.getMonth() && start.getDate() === 1 && end.getDate() >= 28;
	const trend: TrendPoint[] = [];
	if (singleMonth && start) {
		// group by week W1-W5
		const buckets = new Map<number, { sales: number; spend: number }>();
		for (let w = 1; w <= 5; w++) buckets.set(w, { sales: 0, spend: 0 });
		for (const s of filteredSales) { const d = parseDate(s.date); if (!d) continue; const w = Math.min(5, weekOfMonth(d)); buckets.get(w)!.sales += saleRevenue(s); }
		for (const p of (filters.mode === 'cash' ? filteredPurchases : [])) { const d = parseDate(p.date); if (!d) continue; const w = Math.min(5, weekOfMonth(d)); buckets.get(w)!.spend += Number(p.total_cost || 0); }
		if (filters.mode === 'accrual') {
			for (const s of filteredSales) { const d = parseDate(s.date); if (!d) continue; const w = Math.min(5, weekOfMonth(d)); let c = 0; if (s.product_id && productMap.has(Number(s.product_id))) { const prod = productMap.get(Number(s.product_id))!; if (prod.linked_yarn_id && prod.estimated_yarn_usage) { const yarn = yarnMap.get(Number(prod.linked_yarn_id)); c = Number(prod.estimated_yarn_usage || 0) * (yarn ? Number(yarn.cost_per_unit || 0) : 0) * Math.max(1, Number(s.quantity || 1)); } } buckets.get(w)!.spend += c; }
		}
		for (let w = 1; w <= 5; w++) { const b = buckets.get(w)!; const profit = b.sales - b.spend; trend.push({ label: `W${w}`, sales: b.sales, spend: b.spend, profit, margin: b.sales > 0 ? (profit / b.sales) * 100 : 0 }); }
	} else {
		// group by month
		const buckets = new Map<string, { label: string; sales: number; spend: number; sort: string }>();
		const ensure = (d: Date) => { const k = monthKey(d); if (!buckets.has(k)) { const showYear = !start || !end || start.getFullYear() !== end.getFullYear() || filters.period === 'all_time' || filters.year === 'all'; buckets.set(k, { label: showYear ? monthLabelYear(d) : monthLabel(d), sales: 0, spend: 0, sort: k }); } return buckets.get(k)!; };
		// seed months in range so axis is continuous
		if (start && end) { let cur = startOfMonth(start); const last = startOfMonth(end); while (cur <= last) { ensure(cur); cur = addMonths(cur, 1); } }
		for (const s of filteredSales) { const d = parseDate(s.date); if (!d) continue; ensure(d).sales += saleRevenue(s); }
		const spendSource = filters.mode === 'cash' ? filteredPurchases : [];
		for (const p of spendSource) { const d = parseDate(p.date); if (!d) continue; ensure(d).spend += Number(p.total_cost || 0); }
		if (filters.mode === 'accrual') {
			for (const s of filteredSales) { const d = parseDate(s.date); if (!d) continue; let c = 0; if (s.product_id && productMap.has(Number(s.product_id))) { const prod = productMap.get(Number(s.product_id))!; if (prod.linked_yarn_id && prod.estimated_yarn_usage) { const yarn = yarnMap.get(Number(prod.linked_yarn_id)); c = Number(prod.estimated_yarn_usage || 0) * (yarn ? Number(yarn.cost_per_unit || 0) : 0) * Math.max(1, Number(s.quantity || 1)); } } ensure(d).spend += c; }
		}
		const rows = Array.from(buckets.values()).sort((a, b) => a.sort.localeCompare(b.sort));
		for (const r of rows) { const profit = r.sales - r.spend; trend.push({ label: r.label, sales: r.sales, spend: r.spend, profit, margin: r.sales > 0 ? (profit / r.sales) * 100 : 0 }); }
	}

	// category profit
	const catMap = new Map<string, { sales: number; spend: number }>();
	const ensureCat = (name: string) => { if (!catMap.has(name)) catMap.set(name, { sales: 0, spend: 0 }); return catMap.get(name)!; };
	for (const s of filteredSales) { const c = saleCategory(s, productMap); ensureCat(c).sales += saleRevenue(s); }
	// allocate spend per category
	if (filters.mode === 'cash') {
		for (const p of filteredPurchases) {
			if (p.yarn_id) { const cats = yarnCategorySet(Number(p.yarn_id)); if (cats.size === 1) { ensureCat(Array.from(cats)[0]).spend += Number(p.total_cost || 0); } else { ensureCat('Uncategorized').spend += Number(p.total_cost || 0); } }
			else { ensureCat('Uncategorized').spend += Number(p.total_cost || 0); }
		}
	} else {
		for (const s of filteredSales) { const c = saleCategory(s, productMap); let cost = 0; if (s.product_id && productMap.has(Number(s.product_id))) { const prod = productMap.get(Number(s.product_id))!; if (prod.linked_yarn_id && prod.estimated_yarn_usage) { const yarn = yarnMap.get(Number(prod.linked_yarn_id)); cost = Number(prod.estimated_yarn_usage || 0) * (yarn ? Number(yarn.cost_per_unit || 0) : 0) * Math.max(1, Number(s.quantity || 1)); } } ensureCat(c).spend += cost; }
	}
	const categoryPoints: CategoryPoint[] = Array.from(catMap.entries()).map(([name, v]) => {
		const profit = v.sales - v.spend; return { name, profit, margin: v.sales > 0 ? (profit / v.sales) * 100 : 0, sales: v.sales };
	}).filter((c) => c.sales > 0 || c.profit !== 0).sort((a, b) => b.profit - a.profit);

	// expense breakdown (always cash spend breakdown, informative)
	const expMap = new Map<string, number>();
	for (const p of filteredPurchases) { const t = expenseType(p, yarnMap); expMap.set(t, (expMap.get(t) || 0) + Number(p.total_cost || 0)); }
	// in accrual mode, show yarn/accrual estimate as Yarn + extras 0
	const expenseSlices: ExpenseSlice[] = (filters.mode === 'cash'
		? Array.from(expMap.entries()).map(([name, value]) => ({ name, value }))
		: [ { name: 'Yarn (est.)', value: accrualYarnCost }, { name: 'Packaging/Extras (est.)', value: accrualExtras } ].filter(x => x.value > 0)
	).filter(x => x.value > 0).map((x, i) => ({ ...x, color: ['#8BB89A', '#E5A998', '#D8C9A7', '#C9B7D6', '#A9C7D9'][i % 5] }));

	// top products
	const prodAgg = new Map<string, { units: number; revenue: number; cost: number }>();
	for (const s of filteredSales) {
		const name = (s.product_name || (s.product_id && productMap.get(Number(s.product_id))?.title) || 'Custom / Other').trim() || 'Custom / Other';
		if (!prodAgg.has(name)) prodAgg.set(name, { units: 0, revenue: 0, cost: 0 });
		const a = prodAgg.get(name)!;
		const qty = Math.max(1, Number(s.quantity || 1));
		a.units += qty;
		a.revenue += saleRevenue(s);
		if (filters.mode === 'accrual' && s.product_id && productMap.has(Number(s.product_id))) {
			const prod = productMap.get(Number(s.product_id))!; if (prod.linked_yarn_id && prod.estimated_yarn_usage) { const yarn = yarnMap.get(Number(prod.linked_yarn_id)); a.cost += Number(prod.estimated_yarn_usage || 0) * (yarn ? Number(yarn.cost_per_unit || 0) : 0) * qty; }
		}
	}
	// in cash mode we don't know per-product spend; show revenue-based profit proxy (revenue) labeled as net sales; but spec asks for net profit.
	// Better: for cash mode distribute no spend (profit = revenue) but note; however more honest to use accrual-like per product when possible else revenue.
	// We'll compute per-product profit as revenue - accrualCost (best effort) in both modes; this is useful.
	const topProducts: TopProduct[] = Array.from(prodAgg.entries()).map(([name, a]) => {
		// recompute cost best-effort regardless of mode for product ranking
		return { name, units: a.units, profit: a.revenue - a.cost, avgProfit: a.units > 0 ? (a.revenue - a.cost) / a.units : 0, revenue: a.revenue };
	}).sort((a, b) => b.profit - a.profit).slice(0, 5);
	// but if accrual cost is zero for all (no links), profit==revenue; still a valid ranking.
	// fix: when mode cash, also try to compute cost best-effort for ranking
	if (filters.mode === 'cash') {
		// recompute with cost
		const agg2 = new Map<string, { units: number; revenue: number; cost: number }>();
		for (const s of filteredSales) {
			const name = (s.product_name || (s.product_id && productMap.get(Number(s.product_id))?.title) || 'Custom / Other').trim() || 'Custom / Other';
			if (!agg2.has(name)) agg2.set(name, { units: 0, revenue: 0, cost: 0 });
			const a = agg2.get(name)!; const qty = Math.max(1, Number(s.quantity || 1)); a.units += qty; a.revenue += saleRevenue(s);
			if (s.product_id && productMap.has(Number(s.product_id))) { const prod = productMap.get(Number(s.product_id))!; if (prod.linked_yarn_id && prod.estimated_yarn_usage) { const yarn = yarnMap.get(Number(prod.linked_yarn_id)); a.cost += Number(prod.estimated_yarn_usage || 0) * (yarn ? Number(yarn.cost_per_unit || 0) : 0) * qty; } }
			agg2.set(name, a);
		}
		topProducts.splice(0, topProducts.length, ...Array.from(agg2.entries()).map(([name, a]) => ({ name, units: a.units, profit: a.revenue - a.cost, avgProfit: a.units > 0 ? (a.revenue - a.cost) / a.units : 0, revenue: a.revenue })).sort((a,b)=>b.profit-a.profit).slice(0,5));
	}

	// yarn consumption (top 5 by consumed)
	// consumed = opening? not tracked. approximate: sum of purchase quantities in range? or sales usage.
	// Better: consumed from sales (estimated_yarn_usage * qty) for linked products in range. Remaining = current stock.
	const yarnConsumed = new Map<number, number>();
	for (const s of filteredSales) {
		if (s.product_id && productMap.has(Number(s.product_id))) {
			const prod = productMap.get(Number(s.product_id))!;
			if (prod.linked_yarn_id && prod.estimated_yarn_usage) {
				const yid = Number(prod.linked_yarn_id);
				yarnConsumed.set(yid, (yarnConsumed.get(yid) || 0) + Number(prod.estimated_yarn_usage || 0) * Math.max(1, Number(s.quantity || 1)));
			}
		}
	}
	// also include yarns that had purchases (activity) but no linked sales - show 0 consumed
	const yarnUsage: YarnUsage[] = yarns.map((y) => ({
		name: y.name + (y.color ? ` (${y.color})` : ''),
		consumed: Number(yarnConsumed.get(Number(y.id)) || 0),
		remaining: Math.max(0, Number(y.quantity || 0)),
		unit: y.unit || 'units'
	})).filter((y) => y.consumed > 0 || y.remaining > 0)
		.sort((a, b) => b.consumed - a.consumed || b.remaining - a.remaining)
		.slice(0, 5);

	// top winner (by category or product)
	const topWinnerSource = topProducts.length > 0 ? topProducts[0] : null;
	const topWinnerName = topWinnerSource ? topWinnerSource.name : (categoryPoints[0]?.name || '—');
	const topWinnerUnits = topWinnerSource ? topWinnerSource.units : 0;
	const topWinnerProfit = topWinnerSource ? topWinnerSource.profit : (categoryPoints[0]?.profit || 0);

	const hasData = totalSales > 0 || cashSpend > 0 || filteredPurchases.length > 0 || filteredSales.length > 0;

	return {
		kpi: { netProfit, marginPct, prevNetProfit, deltaPct, totalSales, deliveredCount, avgOrderValue, totalSpend, spendYarn: filters.mode === 'cash' ? spendMaterials : accrualYarnCost, spendExtras: filters.mode === 'cash' ? 0 : accrualExtras, topWinnerName, topWinnerUnits, topWinnerProfit },
		trend,
		categories: categoryPoints,
		expenses: expenseSlices,
		topProducts,
		yarnUsage,
		hasData,
		periodLabel: label,
		rangeStart: start ? iso(start) : null,
		rangeEnd: end ? iso(end) : null,
		prevRangeStart: prevStart ? iso(prevStart) : null,
		prevRangeEnd: prevEnd ? iso(prevEnd) : null
	};
}

export function fmtINR(n: number): string {
	return '₹' + Math.round(n || 0).toLocaleString('en-IN');
}
export function fmtINRShort(n: number): string {
	const abs = Math.abs(n);
	const sign = n < 0 ? '-' : '';
	if (abs >= 10000000) return sign + '₹' + (abs / 10000000).toFixed(1).replace(/\.0$/, '') + 'Cr';
	if (abs >= 100000) return sign + '₹' + (abs / 100000).toFixed(1).replace(/\.0$/, '') + 'L';
	if (abs >= 1000) return sign + '₹' + (abs / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
	return sign + '₹' + Math.round(abs);
}
export function fmtPct(n: number): string {
	const v = Math.round(n * 10) / 10;
	return `${v > 0 ? '+' : ''}${v}%`;
}
