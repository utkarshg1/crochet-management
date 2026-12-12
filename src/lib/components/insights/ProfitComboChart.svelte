<script lang="ts">
	import { fmtINR, fmtINRShort, type TrendPoint } from '#lib/analytics/insights.svelte';

	let { data }: { data: TrendPoint[] } = $props();

	const width = 640;
	const height = 260;
	const pad = { top: 18, right: 16, bottom: 34, left: 44 };
	const iw = width - pad.left - pad.right;
	const ih = height - pad.top - pad.bottom;

	const maxY = $derived.by(() => {
		let m = 0;
		for (const d of data) { m = Math.max(m, d.sales, d.spend, Math.abs(d.profit)); }
		// include negative profit
		let min = 0;
		for (const d of data) min = Math.min(min, d.profit);
		return { max: m <= 0 ? 1000 : m * 1.2, min: min < 0 ? min * 1.2 : 0 };
	});

	function yScale(v: number) {
		const { max, min } = maxY;
		const span = max - min || 1;
		return pad.top + ih - ((v - min) / span) * ih;
	}
	function xBand(i: number) {
		const n = Math.max(1, data.length);
		const band = iw / n;
		return { x: pad.left + i * band, w: band, cx: pad.left + i * band + band / 2 };
	}
	const barW = $derived.by(() => {
		const n = Math.max(1, data.length);
		const band = iw / n;
		return Math.max(4, Math.min(22, band * 0.22));
	});

	const points = $derived(data.map((d, i) => {
		const b = xBand(i);
		return { ...d, i, cx: b.cx, x: b.x, w: b.w, py: yScale(d.profit), sy: yScale(d.sales), ey: yScale(d.spend) };
	}));

	function linePath() {
		if (points.length === 0) return '';
		return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.cx.toFixed(1)} ${p.py.toFixed(1)}`).join(' ');
	}
	// smooth spline
	function smoothPath() {
		if (points.length === 0) return '';
		if (points.length === 1) return `M ${points[0].cx} ${points[0].py}`;
		let d = `M ${points[0].cx.toFixed(1)} ${points[0].py.toFixed(1)}`;
		for (let i = 1; i < points.length; i++) {
			const p0 = points[i - 1];
			const p1 = points[i];
			const mx = (p0.cx + p1.cx) / 2;
			d += ` C ${mx.toFixed(1)} ${p0.py.toFixed(1)}, ${mx.toFixed(1)} ${p1.py.toFixed(1)}, ${p1.cx.toFixed(1)} ${p1.py.toFixed(1)}`;
		}
		return d;
	}

	const yTicks = $derived.by(() => {
		const { max, min } = maxY;
		const span = max - min || 1;
		const step = niceStep(span / 4);
		const start = Math.floor(min / step) * step;
		const ticks: number[] = [];
		for (let v = start; v <= max + step * 0.5; v += step) ticks.push(Math.round(v * 100) / 100);
		return ticks;
	});
	function niceStep(raw: number) {
		if (raw <= 0) return 1;
		const pow = Math.pow(10, Math.floor(Math.log10(raw)));
		const f = raw / pow;
		let nf = 1;
		if (f <= 1) nf = 1; else if (f <= 2) nf = 2; else if (f <= 2.5) nf = 2.5; else if (f <= 5) nf = 5; else nf = 10;
		return nf * pow;
	}

	let hoverIndex = $state<number | null>(null);
	const hover = $derived(hoverIndex !== null && points[hoverIndex] ? points[hoverIndex] : null);

	function onMove(e: MouseEvent) {
		const svg = (e.currentTarget as SVGSVGElement);
		const rect = svg.getBoundingClientRect();
		const x = (e.clientX - rect.left) * (width / rect.width);
		const rel = x - pad.left;
		const n = Math.max(1, data.length);
		const band = iw / n;
		const idx = Math.floor(rel / band);
		hoverIndex = idx >= 0 && idx < n ? idx : null;
	}
	function onLeave() { hoverIndex = null; }
</script>

{#if data.length === 0}
	<div class="chart-empty">No trend data yet.</div>
{:else}
	<div class="chart-wrap">
		<svg viewBox={`0 0 ${width} ${height}`} class="chart-svg" role="img" aria-label="Sales, spend and net profit trend chart" onmousemove={onMove} onmouseleave={onLeave}>
			<!-- gridlines / y axis -->
			{#each yTicks as t}
				{@const yy = yScale(t)}
				<line x1={pad.left} x2={width - pad.right} y1={yy} y2={yy} stroke="#EFE6DB" stroke-dasharray={t === 0 ? '' : '4 4'} />
				<text x={pad.left - 8} y={yy + 4} text-anchor="end" font-size="10" fill="#8A7F79">{fmtINRShort(t)}</text>
			{/each}

			<!-- bars -->
			{#each points as p}
				{@const salesH = Math.max(0, yScale(0) - yScale(p.sales))}
				{@const spendH = Math.max(0, yScale(0) - yScale(p.spend))}
				<!-- sales bar -->
				<rect x={p.cx - barW - 2} y={yScale(Math.max(0, p.sales))} width={barW} height={Math.abs(yScale(0) - yScale(p.sales))} rx="4" fill="#8BB89A" opacity={hoverIndex === null || hoverIndex === p.i ? 0.95 : 0.35} />
				<!-- spend bar -->
				<rect x={p.cx + 2} y={yScale(Math.max(0, p.spend))} width={barW} height={Math.abs(yScale(0) - yScale(p.spend))} rx="4" fill="#E5A998" opacity={hoverIndex === null || hoverIndex === p.i ? 0.95 : 0.35} />
			{/each}

			<!-- profit line -->
			<path d={smoothPath()} fill="none" stroke="#3D6B4C" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
			{#each points as p}
				<circle cx={p.cx} cy={p.py} r={hoverIndex === p.i ? 4.5 : 3} fill="#FBF7F2" stroke="#3D6B4C" stroke-width="2" />
			{/each}

			<!-- x labels -->
			{#each points as p}
				<text x={p.cx} y={height - 8} text-anchor="middle" font-size="10" fill="#7A706B">{p.label}</text>
			{/each}

			<!-- hover -->
			{#if hover}
				<line x1={hover.cx} x2={hover.cx} y1={pad.top} y2={pad.top + ih} stroke="#D8CFC4" stroke-dasharray="4 4" />
				<rect x={Math.min(width - 170, Math.max(pad.left, hover.cx - 70))} y={pad.top} width="160" height="68" rx="10" fill="#FFFCF8" stroke="#EDE4D8" />
				<text x={Math.min(width - 162, Math.max(pad.left + 8, hover.cx - 62))} y={pad.top + 16} font-size="11" font-weight="700" fill="#3A2F2B">{hover.label}</text>
				<text x={Math.min(width - 162, Math.max(pad.left + 8, hover.cx - 62))} y={pad.top + 31} font-size="10" fill="#5F7F67">Sales: {fmtINR(hover.sales)}</text>
				<text x={Math.min(width - 162, Math.max(pad.left + 8, hover.cx - 62))} y={pad.top + 44} font-size="10" fill="#C86D51">Spend: {fmtINR(hover.spend)}</text>
				<text x={Math.min(width - 162, Math.max(pad.left + 8, hover.cx - 62))} y={pad.top + 57} font-size="10" fill="#3D6B4C">Net: {fmtINR(hover.profit)} ({Math.round(hover.margin)}%)</text>
			{/if}
		</svg>
	</div>
{/if}

<style>
	.chart-wrap { width: 100%; overflow: hidden; }
	.chart-svg { width: 100%; height: auto; display: block; }
	.chart-empty { padding: 24px 12px; text-align: center; color: var(--muted); font-size: 13px; background: #fffaf7; border: 1px dashed var(--border); border-radius: 12px; }
</style>
