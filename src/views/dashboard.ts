import { api, type CashflowPoint, type Summary, type Transaction, type TransactionPage, type TxType } from '../api';
import { pageHeader } from '../components/shell';
import { openTransactionDialog } from '../components/transaction-dialog';
import { dayLabel, greeting, isoMonth, longMonth, money, moneyExact, monthLabel } from '../lib/format';
import { $, html, setHtml, type SafeHtml } from '../lib/html';
import { notify, notifyError } from '../lib/notify';
import type { View } from './view';

const PAGE_SIZE = 12;
type Filter = 'All' | TxType;

// ---- markup
const stat = (label: string, value: string, note: string, icon: string, tone: string) => html`
  <div class="card p-5"><div class="flex items-center justify-between"><h2 class="text-xs font-semibold text-slate-600">${label}</h2><div class="stat-icon ${tone}" aria-hidden="true">${icon}</div></div>
    <div class="mt-4 text-2xl font-extrabold tracking-tight">${value}</div><div class="mt-2 text-xs text-slate-600">${note}</div></div>`;

const statsHtml = (s: Summary) => html`
  ${stat('Total balance', money(s.all_time_balance), `All time · ${money(s.balance)} this month`, '₹', 'bg-indigo-50 text-indigo-600')}
  ${stat('Income', money(s.income), 'Received this month', '↗', 'bg-emerald-50 text-emerald-700')}
  ${stat('Expenses', money(s.expense), 'Spent this month', '↘', 'bg-rose-50 text-rose-600')}
  ${stat('Savings rate', `${Math.round(s.savings_rate)}%`, 'Of this month’s income', '◉', 'bg-amber-50 text-amber-700')}`;

function breakdownHtml(s: Summary): SafeHtml {
  const top = s.top_expense_category;
  if (!top) return html`<p class="py-6 text-center text-sm text-slate-600">No expenses this month yet.</p>`;
  return html`
    <div class="mb-4 flex items-center gap-3 rounded-xl bg-slate-50 p-3"><div class="grid h-10 w-10 place-items-center rounded-xl bg-white text-lg" aria-hidden="true">${top.icon}</div><div class="min-w-0 flex-1"><div class="text-xs text-slate-600">Top spending category</div><div class="font-bold">${top.name}</div></div><div class="font-bold">${money(top.total)}</div></div>
    <ul class="space-y-4">${s.expense_by_category.slice(0, 4).map(c => html`
      <li><div class="mb-1.5 flex justify-between text-xs font-semibold text-slate-600"><span>${c.name}</span><span>${money(c.total)}</span></div>
        <div class="h-2 overflow-hidden rounded-full bg-slate-100"><div class="h-full rounded-full bg-indigo-500" data-width="${Math.max(3, c.percentage)}"></div></div></li>`)}</ul>`;
}

const rowHtml = (t: Transaction) => html`
  <tr class="table-row"><td class="px-6 py-3.5"><div class="flex items-center gap-3"><div class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-50" aria-hidden="true">${t.category.icon}</div><span class="text-sm font-semibold text-slate-700">${t.title}</span></div></td>
    <td class="cell">${t.category.name}</td><td class="cell">${dayLabel(t.date)}</td><td class="cell">${t.payment_method}</td>
    <td class="whitespace-nowrap px-6 py-3.5 text-right text-sm font-bold ${t.type === 'Income' ? 'text-emerald-700' : 'text-slate-700'}">${t.type === 'Income' ? '+' : '−'} ${moneyExact(t.amount)}</td>
    <td class="whitespace-nowrap px-4 py-3.5 text-right"><button type="button" data-edit="${t.id}" title="Edit" aria-label="Edit ${t.title}" class="icon-btn">✎</button><button type="button" data-delete="${t.id}" title="Delete" aria-label="Delete ${t.title}" class="icon-btn danger">×</button></td></tr>`;

const chartTableHtml = (points: CashflowPoint[]) => html`
  <table><caption>Cash flow by month</caption><thead><tr><th>Month</th><th>Income</th><th>Expenses</th></tr></thead>
    <tbody>${points.map(p => html`<tr><th>${monthLabel(p.month)}</th><td>${money(p.income)}</td><td>${money(p.expense)}</td></tr>`)}</tbody></table>`;

const pageHtml = (now: Date) => html`
  ${pageHeader('Overview', `${greeting(now.getHours())}! 👋`, `Here’s your financial snapshot for ${longMonth(now)}.`)}
  <section id="stats" aria-label="Totals" class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"></section>
  <div class="mb-6 grid gap-5 xl:grid-cols-[1.55fr_1fr]">
    <section class="card min-w-0 p-5 md:p-6"><h2 class="font-bold text-slate-800">Cash flow</h2><p class="mb-5 mt-1 text-xs text-slate-600">Income vs expenses · last 6 months · INR</p>
      <div class="relative h-[235px]"><canvas id="cashflow" aria-hidden="true"></canvas></div><div id="cashflow-table" class="sr-only"></div></section>
    <section class="card min-w-0 p-5 md:p-6"><h2 class="font-bold text-slate-800">Spending breakdown</h2><p class="mb-5 mt-1 text-xs text-slate-600">Expenses by category this month</p><div id="breakdown"></div></section>
  </div>
  <section id="transactions" class="card scroll-mt-4 overflow-hidden" aria-labelledby="transactions-title">
    <div class="flex flex-wrap items-center justify-between gap-3 p-5 md:px-6"><div><h2 id="transactions-title" tabindex="-1" class="font-bold text-slate-800">Transactions</h2><p class="mt-1 text-xs text-slate-600">Newest first</p></div><button type="button" id="add" class="primary-btn">＋ Add transaction</button></div>
    <div class="flex flex-wrap items-center gap-2 border-y border-slate-100 px-5 py-3 md:px-6">
      <div class="flex gap-1 rounded-lg bg-slate-100 p-1" role="group" aria-label="Show">${(['All', 'Income', 'Expense'] satisfies Filter[]).map(f => html`<button type="button" data-filter="${f}" class="filter-btn">${f}</button>`)}</div>
      <input id="search" type="search" aria-label="Search transactions" class="field compact ml-auto" placeholder="Search transactions…" />
    </div>
    <div class="relative overflow-x-auto" tabindex="0" role="region" aria-label="Transaction list"><table class="w-full min-w-[650px] text-left"><thead><tr class="table-head"><th class="px-6 py-3">Transaction</th><th class="px-4 py-3">Category</th><th class="px-4 py-3">Date</th><th class="px-4 py-3">Payment</th><th class="px-6 py-3 text-right">Amount</th><th class="px-4 py-3"><span class="sr-only">Actions</span></th></tr></thead><tbody id="rows"></tbody></table></div>
    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-6 py-3 text-xs text-slate-600"><span id="range" role="status"></span>
      <span class="flex items-center gap-2"><button type="button" id="prev" class="ghost-btn">‹ Prev</button><button type="button" id="next" class="ghost-btn">Next ›</button></span></div>
  </section>`;

// ---- behaviour
/** Builds the page once; afterwards only the parts whose data changed are updated. */
export async function mountDashboard(root: HTMLElement): Promise<View> {
  const now = new Date();
  const month = isoMonth(now);
  let filter: Filter = 'All';
  let query = '';
  let page = 1;
  let shown: TransactionPage;
  let latestRequest = 0;
  let searchTimer: number | undefined;
  let destroyed = false;

  const fetchPage = () => api.transactions({
    type: filter === 'All' ? undefined : filter, q: query.trim() || undefined, page, page_size: PAGE_SIZE,
  });

  // Load everything before touching the page, so a failure leaves nothing half-drawn. The chart
  // library is a separate download that starts at the same time.
  const chartModule = import('../components/cashflow-chart');
  const [categories, firstSummary, firstCashflow, firstPage] =
    await Promise.all([api.categories(), api.summary(month), api.cashflow(month), fetchPage()]);

  setHtml(root, pageHtml(now));
  let chart: ReturnType<Awaited<typeof chartModule>['createCashflowChart']> | undefined;
  let cashflow = firstCashflow;

  function showSummary(summary: Summary) {
    setHtml($('#stats', root), statsHtml(summary));
    setHtml($('#breakdown', root), breakdownHtml(summary));
    // Set from code: the Content-Security-Policy blocks style attributes in markup.
    root.querySelectorAll<HTMLElement>('[data-width]').forEach(el => { el.style.width = `${el.dataset.width}%`; });
  }
  function showCashflow(points: CashflowPoint[]) {
    cashflow = points;
    chart?.update(points);
    setHtml($('#cashflow-table', root), chartTableHtml(points));
  }
  function showPage(result: TransactionPage) {
    shown = result;
    const from = result.total ? (result.page - 1) * PAGE_SIZE + 1 : 0;
    const to = (result.page - 1) * PAGE_SIZE + result.items.length;
    setHtml($('#rows', root), result.items.length
      ? html`${result.items.map(rowHtml)}`
      : html`<tr><td colspan="6" class="px-6 py-12 text-center text-sm text-slate-600">No transactions found.</td></tr>`);
    $('#range', root).textContent = `Showing ${from}–${to} of ${result.total} transactions`;
    $<HTMLButtonElement>('#prev', root).disabled = result.page <= 1;
    $<HTMLButtonElement>('#next', root).disabled = to >= result.total;
    root.querySelectorAll<HTMLElement>('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));
  }

  async function reloadPage() {
    const id = ++latestRequest;
    const result = await fetchPage();
    if (id === latestRequest && !destroyed) showPage(result); // a slow old reply must not replace a newer one
  }
  async function reloadAll() {
    const [summary, points] = await Promise.all([api.summary(month), api.cashflow(month), reloadPage()]);
    if (destroyed) return;
    showSummary(summary);
    showCashflow(points);
  }
  const goTo = (n: number) => { page = n; reloadPage().catch(notifyError); };

  async function remove(t: Transaction) {
    if (!confirm(`Delete “${t.title}”?`)) return;
    await api.deleteTransaction(t.id);
    if (shown.items.length === 1 && page > 1) page -= 1; // don't stay on a page that is now empty
    await reloadAll();
    notify('Transaction deleted.');
    $('#transactions-title', root).focus({ preventScroll: true }); // the button that had focus is gone
  }

  async function saved(isNew: boolean) {
    if (isNew) { // show the new row
      filter = 'All'; query = ''; page = 1;
      $<HTMLInputElement>('#search', root).value = '';
    }
    try { await reloadAll(); } catch (e) { notifyError(e); return; }
    notify(isNew ? 'Transaction added.' : 'Transaction updated.');
  }

  $('#add', root).addEventListener('click', () => openTransactionDialog(categories, saved));
  $('#prev', root).addEventListener('click', () => goTo(Math.max(1, page - 1)));
  $('#next', root).addEventListener('click', () => goTo(page + 1));
  root.querySelectorAll<HTMLElement>('[data-filter]').forEach(b => b.addEventListener('click', () => {
    filter = b.dataset.filter as Filter;
    goTo(1);
  }));
  $<HTMLInputElement>('#search', root).addEventListener('input', e => {
    query = (e.target as HTMLInputElement).value;
    window.clearTimeout(searchTimer); // one request after the user pauses typing
    searchTimer = window.setTimeout(() => goTo(1), 250);
  });
  $('#rows', root).addEventListener('click', e => {
    const button = (e.target as Element).closest<HTMLElement>('button');
    const t = shown.items.find(x => String(x.id) === (button?.dataset.edit ?? button?.dataset.delete));
    if (!t) return;
    if (button?.dataset.edit) openTransactionDialog(categories, saved, t);
    else remove(t).catch(notifyError);
  });

  showSummary(firstSummary);
  showCashflow(firstCashflow);
  showPage(firstPage);
  chartModule.then(m => {
    if (destroyed) return;
    chart = m.createCashflowChart($<HTMLCanvasElement>('#cashflow', root));
    chart.update(cashflow);
  }).catch(() => $('#cashflow-table', root).classList.remove('sr-only')); // no chart: show the numbers

  return {
    destroy() {
      destroyed = true;
      window.clearTimeout(searchTimer);
      chart?.destroy();
    },
  };
}
