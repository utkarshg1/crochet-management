<script lang="ts">
	import { fmtINR, type ExpenseSlice } from '#lib/analytics/insights.svelte';

	let { data, total }: { data: ExpenseSlice[]; total: number } = $props();

	const size = 180;
	const r = 70;
	const c = 90;
	const stroke = 22;
	const circumference = 2 * Math.PI * r;

	const segments = $derived.by(() => {
		const sum = data.reduce((a, d) => a + d.value, 0) || 1;
		let offset = 0;
		return data.map((d) => {
			const frac = d.value / sum;
			const len = frac * circumference;
			const seg = { ...d, frac, len, offset, pct: frac * 100 };
			offset += len;
			return seg;
		});
	});
</script>

{#if data.length === 0}
	<div class="chart-empty">No spend breakdown for this period.</div>
{:else}
	<div class="donut-wrap">
		<div class="donut-chart">
			<svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} class="donut-svg" role="img" aria-label="Expense breakdown donut chart">
				<circle cx={c} cy={c} r={r} fill="none" stroke="#F1EAE2" stroke-width={stroke} />
				<g transform={`rotate(-90 ${c} ${c})`}>
					{#each segments as s (s.name)}
						<circle
							cx={c} cy={c} r={r}
							fill="none"
							stroke={s.color}
							stroke-width={stroke}
							stroke-dasharray={`${s.len} ${circumference - s.len}`}
							stroke-dashoffset={-s.offset}
							stroke-linecap="butt"
						>
							<title>{s.name}: {fmtINR(s.value)} ({Math.round(s.pct)}%)</title>
						</circle>
					{/each}
				</g>
				<text x={c} y={c - 2} text-anchor="middle" font-size="10" fill="#7A706B" font-weight="700">SPEND</text>
				<text x={c} y={c + 16} text-anchor="middle" font-size="14" fill="#3A2F2B" font-weight="800">{fmtINR(total)}</text>
			</svg>
		</div>
		<div class="donut-legend">
			{#each segments as s (s.name)}
				<div class="leg-row">
					<span class="dot" style={`background:${s.color}`}></span>
					<span class="leg-name">{s.name}</span>
					<span class="leg-val">{fmtINR(s.value)}</span>
				</div>
			{/each}
		</div>
	</div>
{/if}

<style>
	.donut-wrap { display: flex; flex-direction: column; align-items: center; gap: 12px; }
	.donut-chart { width: 180px; height: 180px; flex-shrink: 0; }
	.donut-svg { display: block; width: 180px; height: 180px; }
	.donut-legend { width: 100%; display: flex; flex-direction: column; gap: 8px; }
	.leg-row { display: grid; grid-template-columns: 12px 1fr auto; gap: 8px; align-items: center; font-size: 12px; }
	.dot { width: 10px; height: 10px; border-radius: 3px; }
	.leg-name { color: #5A504B; font-weight: 600; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.leg-val { color: #3A2F2B; font-weight: 800; white-space: nowrap; }
	.chart-empty { padding: 24px 12px; text-align: center; color: var(--muted); font-size: 13px; background: #fffaf7; border: 1px dashed var(--border); border-radius: 12px; }
</style>
