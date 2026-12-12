<script lang="ts">
	import type { YarnUsage } from '#lib/analytics/insights.svelte';
	let { data }: { data: YarnUsage[] } = $props();

	function fmtQty(n: number) {
		const v = Math.round(n * 10) / 10;
		return Number.isInteger(v) ? String(v) : v.toFixed(1);
	}
</script>

{#if data.length === 0}
	<div class="chart-empty">No usage data yet. Link purchased materials to products and record sales to see consumption vs remaining stock.</div>
{:else}
	<div class="yarn-list">
		{#each data as y (y.name)}
			{@const total = y.consumed + y.remaining}
			{@const consumedPct = total > 0 ? (y.consumed / total) * 100 : 0}
			{@const remainingPct = total > 0 ? (y.remaining / total) * 100 : 0}
			<div class="yarn-row">
				<div class="yarn-top">
					<span class="yarn-name">{y.name}</span>
					<span class="yarn-total">{fmtQty(total)} {y.unit}</span>
				</div>
				<div class="track" aria-label={`${y.name}: ${fmtQty(y.consumed)} used, ${fmtQty(y.remaining)} remaining`}>
					<div class="bar used" style={`width:${consumedPct}%`} title={`Used: ${fmtQty(y.consumed)} ${y.unit}`}></div>
					<div class="bar remain" style={`width:${remainingPct}%`} title={`Remaining: ${fmtQty(y.remaining)} ${y.unit}`}></div>
				</div>
				<div class="meta">
					<span class="used-label"><i></i>Used {fmtQty(y.consumed)}</span>
					<span class="remain-label"><i></i>Left {fmtQty(y.remaining)}</span>
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	.yarn-list { display: flex; flex-direction: column; gap: 12px; }
	.yarn-top { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; margin-bottom: 6px; }
	.yarn-name { font-size: 13px; font-weight: 700; color: #3A2F2B; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.yarn-total { font-size: 11px; color: var(--muted); font-weight: 700; white-space: nowrap; }
	.track { height: 12px; background: #F1EAE2; border-radius: 999px; overflow: hidden; display: flex; width: 100%; }
	.bar { height: 100%; min-width: 0; }
	.bar.used { background: linear-gradient(90deg, #D9A59A, #D07A63); }
	.bar.remain { background: linear-gradient(90deg, #A9CDB5, #7FB292); }
	.meta { display: flex; justify-content: space-between; gap: 10px; margin-top: 5px; font-size: 11px; color: #6A615C; font-weight: 600; }
	.meta i { width: 8px; height: 8px; border-radius: 2px; display: inline-block; margin-right: 5px; vertical-align: middle; }
	.used-label i { background: #D07A63; }
	.remain-label i { background: #7FB292; }
	.chart-empty { padding: 24px 12px; text-align: center; color: var(--muted); font-size: 13px; background: #fffaf7; border: 1px dashed var(--border); border-radius: 12px; line-height: 1.5; }
</style>
