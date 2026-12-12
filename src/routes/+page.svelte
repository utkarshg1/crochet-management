<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let title = $state('');
	let category = $state('');
	let dueChip = $state<'today' | 'tomorrow' | ''>('');
	let orderId = $state('');
	let showMore = $state(false);
	let showDone = $state(false);

	const categories = ['Making', 'Restock', 'Packing', 'Admin'] as const;

	function dueDateForChip(chip: 'today' | 'tomorrow' | '') {
		if (chip === 'today') return data.today;
		if (chip === 'tomorrow') {
			const d = new Date(data.today + 'T00:00:00');
			d.setDate(d.getDate() + 1);
			return d.toISOString().slice(0, 10);
		}
		return '';
	}

	function formatDate(d: string | null) {
		if (!d) return null;
		const dt = new Date(d + 'T00:00:00');
		return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
	}

	function isOverdue(d: string | null) {
		if (!d) return false;
		return d < data.today;
	}

	function money(n: number) {
		return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);
	}

	const net = $derived(data.monthSales - data.monthSpend);
</script>

<div class="page">
	<div class="page-head">
		<div>
			<h1 class="page-title">Today</h1>
			<p class="page-sub">A calm little plan for your crochet day.</p>
		</div>
	</div>

	<section class="summary-grid">
		<div class="summary-card accent">
			<div class="summary-label">Open tasks</div>
			<div class="summary-value">{data.openTasks.length}</div>
			<div class="summary-meta">things to do</div>
		</div>
		<div class="summary-card amber">
			<div class="summary-label">Urgent orders</div>
			<div class="summary-value">{data.urgentOrders.length}</div>
			<div class="summary-meta">in the queue</div>
		</div>
		<div class="summary-card green">
			<div class="summary-label">Low stock items</div>
			<div class="summary-value">{data.lowStockCount}</div>
			<div class="summary-meta">purchased items to restock</div>
		</div>
		<div class="summary-card">
			<div class="summary-label">This month</div>
			<div class="summary-value" style="font-size:18px;">{money(net)}</div>
			<div class="summary-meta">Sales {money(data.monthSales)} · Spend {money(data.monthSpend)}</div>
		</div>
	</section>

	<section class="card">
		<h2 class="card-title">Quick to-do</h2>
		<form method="POST" action="?/addTask" class="quick-add" use:enhance={() => {
			return async ({ update }) => {
				await update();
				title = '';
				category = '';
				dueChip = '';
				orderId = '';
				showMore = false;
			};
		}}>
			<div class="quick-row">
				<input class="input quick-input" name="title" placeholder="Add a task..." bind:value={title} required />
				<button class="btn btn-primary quick-btn" type="submit" aria-label="Add task">+</button>
			</div>

			<div class="quick-meta">
				<button type="button" class="chip" class:selected={showMore} onclick={() => (showMore = !showMore)}>
					{showMore ? 'Hide options' : 'Options'}
				</button>
				{#if category}<span class="chip selected muted">{category}</span>{/if}
				{#if dueChip}<span class="chip selected muted">{dueChip}</span>{/if}
			</div>

			{#if showMore}
				<div class="more-panel">
					<div class="field">
						<label>Category</label>
						<div class="chips">
							{#each categories as c}
								<button type="button" class="chip" class:selected={category === c} onclick={() => (category = category === c ? '' : c)}>{c}</button>
							{/each}
						</div>
						<input type="hidden" name="category" value={category} />
					</div>
					<div class="field">
						<label>Due date</label>
						<div class="chips">
							<button type="button" class="chip" class:selected={dueChip === 'today'} onclick={() => (dueChip = dueChip === 'today' ? '' : 'today')}>Today</button>
							<button type="button" class="chip" class:selected={dueChip === 'tomorrow'} onclick={() => (dueChip = dueChip === 'tomorrow' ? '' : 'tomorrow')}>Tomorrow</button>
						</div>
						<input type="hidden" name="due_date" value={dueDateForChip(dueChip)} />
					</div>
					<div class="field">
						<label for="order-link">Link to order (optional)</label>
						<select id="order-link" class="input" name="order_id" bind:value={orderId}>
							<option value="">No order</option>
							{#each data.activeOrders as o}
								<option value={o.id}>{o.customer_name} — {o.product_notes || o.status}</option>
							{/each}
						</select>
					</div>
				</div>
			{/if}
		</form>

		<div class="list" style="margin-top: 14px;">
			{#if data.openTasks.length === 0}
				<div class="empty">
					<span class="empty-icon">🌸</span>
					All clear! Add a task when you're ready.
				</div>
			{:else}
				{#each data.openTasks as task (task.id)}
					<div class="list-item">
						<form method="POST" action="?/toggleTask" use:enhance>
							<input type="hidden" name="id" value={task.id} />
							<input type="hidden" name="completed" value={task.completed} />
							<button class="check" aria-label="Mark done" type="submit"></button>
						</form>
						<div class="list-item-main">
							<p class="list-item-title">{task.title}</p>
							<div class="list-item-meta">
								{#if task.category}<span class="pill" style="background:#f6efe7;color:#7a6258;">{task.category}</span>{/if}
								{#if task.due_date}
									<span style:color={isOverdue(task.due_date) ? '#c95f5f' : 'inherit'}>
										{isOverdue(task.due_date) ? 'Overdue · ' : 'Due '}{formatDate(task.due_date)}
									</span>
								{/if}
								{#if task.order_customer}<span>for {task.order_customer}</span>{/if}
							</div>
						</div>
						<form method="POST" action="?/deleteTask" use:enhance>
							<input type="hidden" name="id" value={task.id} />
							<button class="btn btn-ghost btn-sm" type="submit" aria-label="Delete">✕</button>
						</form>
					</div>
				{/each}
			{/if}
		</div>

		{#if data.doneTasks.length > 0}
			<div class="done-block">
				<div class="space-between">
					<button class="btn btn-ghost" type="button" onclick={() => (showDone = !showDone)}>
						{showDone ? '▾' : '▸'} Completed ({data.doneTasks.length})
					</button>
					<form method="POST" action="?/clearDone" use:enhance>
						<button class="btn btn-ghost btn-sm" type="submit">Clear done</button>
					</form>
				</div>
				{#if showDone}
					<div class="list" style="margin-top:10px;">
						{#each data.doneTasks as task (task.id)}
							<div class="list-item done">
								<form method="POST" action="?/toggleTask" use:enhance>
									<input type="hidden" name="id" value={task.id} />
									<input type="hidden" name="completed" value={task.completed} />
									<button class="check done" aria-label="Mark not done" type="submit">✓</button>
								</form>
								<div class="list-item-main">
									<p class="list-item-title">{task.title}</p>
									<div class="list-item-meta">
										{#if task.category}<span>{task.category}</span>{/if}
									</div>
								</div>
								<form method="POST" action="?/deleteTask" use:enhance>
									<input type="hidden" name="id" value={task.id} />
									<button class="btn btn-ghost btn-sm" type="submit" aria-label="Delete">✕</button>
								</form>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	</section>

	<section class="card">
		<div class="space-between" style="margin-bottom:10px;">
			<h2 class="card-title" style="margin:0;">Coming up</h2>
			<a class="btn btn-ghost btn-sm" href="/orders">All orders →</a>
		</div>
		<div class="list">
			{#if data.urgentOrders.length === 0}
				<div class="empty"><span class="empty-icon">🧺</span>No active orders. A quiet day!</div>
			{:else}
				{#each data.urgentOrders as o (o.id)}
					<a class="list-item order-link" href="/orders?highlight={o.id}">
						<div class="list-item-main">
							<p class="list-item-title">{o.customer_name}</p>
							<div class="list-item-meta">
								<span>{o.product_notes || 'Custom order'}</span>
								{#if o.due_date}<span>Due {formatDate(o.due_date)}</span>{/if}
							</div>
						</div>
						<span class="pill {o.status === 'New' ? 'pill-new' : o.status === 'In Progress' ? 'pill-progress' : o.status === 'Ready' ? 'pill-ready' : 'pill-delivered'}">{o.status}</span>
					</a>
				{/each}
			{/if}
		</div>
	</section>
</div>

<style>
	.quick-add { display: flex; flex-direction: column; gap: 10px; }
	.quick-row { display: flex; gap: 8px; }
	.quick-input { flex: 1; }
	.quick-btn { width: 52px; padding: 0; font-size: 26px; flex-shrink: 0; }
	.quick-meta { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
	.more-panel { display: flex; flex-direction: column; gap: 12px; padding: 12px; background: #fffaf7; border-radius: 14px; border: 1px dashed #eadfd4; }
	.done-block { margin-top: 14px; padding-top: 10px; border-top: 1px solid var(--border); }
	.list-item.done { opacity: 0.72; }
	.list-item.done .list-item-title { text-decoration: line-through; color: #8a807a; }
	.order-link { text-decoration: none; color: inherit; align-items: center; }
	.order-link:active { background: #fffaf7; }
</style>


