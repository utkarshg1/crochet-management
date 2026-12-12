<script lang="ts">
	import { fmtINR, type CategoryPoint } from '#lib/analytics/insights.svelte';

	let { data, selected = 'All', onSelect }: { data: CategoryPoint[]; selected?: string; onSelect: (name: string) => void } = $props();

	const maxAbs = $derived.by(() => {
		let m = 0;
		for (const d of data) m = Math.max(m, Math.abs(d.profit), Math.abs(d.sales));
		return m <= 0 ? 1 : m;
	});
</script>

{#if data.length === 0}
	<div class="chart-empty">No category data for this period.</div>
{:else}
	<div class="cat-list">
		{#each data as row (row.name)}
			{@const pct = (Math.abs(row.profit) / maxAbs) * 100}
			{@const isNeg = row.profit < 0}
			{@const active = selected === row.name}
			<button type="button" class="cat-row" class:active onclick={() => onSelect(row.name)} aria-pressed={active} aria-label={`Filter by ${row.name}`}>
				<div class="cat-top">
					<span class="cat-name">{row.name}</span>
					<span class="cat-val" class:neg={isNeg}>{fmtINR(row.profit)} <span class="cat-margin">({Math.round(row.margin)}%)</span></span>
				</div>
				<div class="cat-track">
					<div class="cat-bar" class:neg={isNeg} style={`width:${Math.max(4, pct)}%`}></div>
				</div>
			</button>
		{/each}
	</div>
{/if}

<style>
	.cat-list { display: flex; flex-direction: column; gap: 10px; }
	.cat-row { display: block; width: 100%; text-align: left; background: transparent; border: 1px solid transparent; border-radius: 12px; padding: 8px; cursor: pointer; }
	.cat-row:hover { background: #FBF7F2; }
	.cat-row.active { background: #F5FAF7; border-color: #D7E7DB; }
	.cat-top { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; margin-bottom: 6px; }
	.cat-name { font-size: 13px; font-weight: 700; color: #3A2F2B; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.cat-val { font-size: 12px; font-weight: 800; color: #3D6B4C; white-space: nowrap; }
	.cat-val.neg { color: #C86D51; }
	.cat-margin { font-weight: 700; color: #7A706B; }
	.cat-track { height: 10px; background: #F1EAE2; border-radius: 999px; overflow: hidden; }
	.cat-bar { height: 100%; background: linear-gradient(90deg, #8BB89A, #5F9A74); border-radius: 999px; transition: width 0.2s ease; }
	.cat-bar.neg { background: linear-gradient(90deg, #E7B0A1, #D07A63); }
	.chart-empty { padding: 24px 12px; text-align: center; color: var(--muted); font-size: 13px; background: #fffaf7; border: 1px dashed var(--border); border-radius: 12px; }
</style>
