import { test as base, expect, type Page } from '@playwright/test';
import type { Category, Transaction } from '../../src/api';

export const PASSWORD = 'correct horse';
const user = { id: 1, email: 'asha@example.com', full_name: 'Asha Rao', role: 'user', created_at: '2026-01-01T00:00:00' };

/** A small in-memory stand-in for the backend. */
export class FakeApi {
  calls: string[] = [];
  /** Forces a reply for "METHOD /path". */
  override = new Map<string, { status: number; body?: unknown; headers?: Record<string, string> }>();
  categories: Category[] = [
    { id: 1, name: 'Food', type: 'Expense', icon: '🍜', is_system: true },
    { id: 2, name: 'Salary', type: 'Income', icon: '💼', is_system: true },
  ];
  transactions: Transaction[] = [];

  add(over: Partial<Transaction> = {}) {
    const id = this.transactions.length + 1;
    this.transactions.unshift({
      id, title: `Item ${id}`, amount: 100, type: 'Expense', category: this.categories[0]!, payment_method: 'UPI',
      date: '2026-12-01', version: 1, created_at: '', updated_at: '', ...over,
    });
  }

  async install(page: Page) {
    await page.route('**/api/v1/**', async route => {
      const req = route.request();
      const url = new URL(req.url());
      const key = `${req.method()} ${url.pathname.replace('/api/v1', '')}`;
      this.calls.push(key);
      const forced = this.override.get(key);
      if (forced) return route.fulfill({ status: forced.status, json: forced.body ?? {}, headers: forced.headers });
      const [status, json] = this.answer(key, url, req.postDataJSON() as Parameters<FakeApi['answer']>[2]);
      return status === 204 ? route.fulfill({ status }) : route.fulfill({ status, json });
    });
  }

  private answer(key: string, url: URL, body: { password?: string; title: string; amount: string; type: Transaction['type']; category_id: number; version?: number }): [number, unknown?] {
    const id = Number(key.split('/').pop());
    const sum = (type: string) => this.transactions.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0);
    const [income, expense] = [sum('Income'), sum('Expense')];
    const food = { category_id: 1, name: 'Food', icon: '🍜', total: expense, percentage: 100 };
    switch (key.replace(/\d+$/, ':id')) {
      case 'POST /auth/login':
        return body.password === PASSWORD ? [200, { access_token: 't', user }] : [401, { detail: 'Invalid email or password' }];
      case 'POST /auth/register': return [201, { access_token: 't', user }];
      case 'GET /auth/me': return [200, user];
      case 'POST /auth/logout': case 'POST /auth/logout-all': return [204];
      case 'GET /auth/export': return [200, { user, categories: [], transactions: this.transactions }];
      case 'POST /auth/delete-account': return body.password === PASSWORD ? [204] : [422, { detail: 'Password is incorrect' }];
      case 'GET /categories': return [200, this.categories];
      case 'POST /categories': {
        const c = { ...(body as unknown as Category), id: this.categories.length + 1, is_system: false };
        this.categories.push(c);
        return [201, c];
      }
      case 'PATCH /categories/:id': return [200, Object.assign(this.categories.find(c => c.id === id)!, body)];
      case 'DELETE /categories/:id': this.categories = this.categories.filter(c => c.id !== id); return [204];
      case 'GET /dashboard/summary': return [200, {
        month: '2026-12', income, expense, balance: income - expense, savings_rate: 0, all_time_balance: 54321,
        transaction_count: 0, top_expense_category: expense ? food : null, expense_by_category: expense ? [food] : [],
      }];
      case 'GET /dashboard/cashflow': return [200, { months: [{ month: '2026-12', income, expense }] }];
      case 'GET /transactions': {
        const q = url.searchParams;
        const page = Number(q.get('page')), size = Number(q.get('page_size'));
        const all = this.transactions.filter(t => (!q.get('type') || t.type === q.get('type'))
          && t.title.toLowerCase().includes((q.get('q') ?? '').toLowerCase()));
        return [200, { items: all.slice((page - 1) * size, page * size), total: all.length, page, page_size: size }];
      }
      case 'POST /transactions': {
        this.add({ title: body.title, amount: Number(body.amount), type: body.type, category: this.categories.find(c => c.id === body.category_id)! });
        return [201, this.transactions[0]];
      }
      case 'PUT /transactions/:id': {
        const t = this.transactions.find(x => x.id === id)!;
        if (body.version !== t.version) return [409, { detail: 'changed' }];
        return [200, Object.assign(t, { title: body.title, amount: Number(body.amount), version: t.version + 1 })];
      }
      case 'DELETE /transactions/:id': this.transactions = this.transactions.filter(t => t.id !== id); return [204];
      default: return [404, { detail: `not faked: ${key}` }];
    }
  }
}

export async function signIn(page: Page) {
  await page.goto('/');
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Good');
}

/** Every test gets the fake API, and fails on any console error, CSP violations included. */
export const test = base.extend<{ api: FakeApi }>({
  api: [async ({ page }, use) => {
    const problems: string[] = [];
    page.on('pageerror', e => problems.push(e.message));
    page.on('console', m => {
      if (m.type() === 'error' && !m.text().startsWith('Failed to load resource')) problems.push(m.text());
    });
    const api = new FakeApi();
    await api.install(page);
    await use(api);
    expect(problems).toEqual([]);
  }, { auto: true }],
});
export { expect };
