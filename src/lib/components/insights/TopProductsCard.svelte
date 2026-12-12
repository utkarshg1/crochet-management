<script lang="ts">
	import { fmtINR, type TopProduct } from '#lib/analytics/insights.svelte';
	let { data }: { data: TopProduct[] } = $props();
	const max = $derived(Math.max(1, ...data.map((d) => d.profit)));
</script>

{#if data.length === 0}
	<div class="chart-empty">No product sales in this period.</div>
{:else}
	<div class="prod-list">
		{#each data as p, i (p.name)}
			<div class="prod-row">
				<div class="rank">{i + 1}</div>
				<div class="prod-main">
					<div class="prod-top">
						<span class="prod-name">{p.name}</span>
						<span class="prod-profit">{fmtINR(p.profit)}</span>
					</div>
					<div class="prod-meta">
						<span>{p.units} sold</span>
						<span class="muted">·</span>
						<span>Avg {fmtINR(p.avgProfit)}/unit</span>
					</div>
					<div class="track"><div class="bar" style={`width:${Math.max(4, (p.profit / max) * 100)}%`}></div></div>
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	.prod-list { display: flex; flex-direction: column; gap: 12px; }
	.prod-row { display: flex; gap: 10px; align-items: flex-start; }
	.rank { width: 24px; height: 24px; border-radius: 8px; background: #F3ECE4; color: #7A6258; font-size: 11px; font-weight: 800; display: grid; place-items: center; flex-shrink: 0; margin-top: 2px; }
	.prod-main { flex: 1; min-width: 0; }
	.prod-top { display: flex; justify-content: space-between; gap: 10px; align-items: baseline; }
	.prod-name { font-size: 13px; font-weight: 700; color: #3A2F2B; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.prod-profit { font-size: 13px; font-weight: 800; color: #3D6B4C; white-space: nowrap; }
	.prod-meta { margin-top: 2px; font-size: 11px; color: var(--muted); display: flex; gap: 6px; flex-wrap: wrap; }
	.track { margin-top: 6px; height: 7px; background: #F1EAE2; border-radius: 999px; overflow: hidden; }
	.bar { height: 100%; background: linear-gradient(90deg, #A9CDB5, #6FA887); border-radius: 999px; }
	.chart-empty { padding: 24px 12px; text-align: center; color: var(--muted); font-size: 13px; background: #fffaf7; border: 1px dashed var(--border); border-radius: 12px; }
</style>
