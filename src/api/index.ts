// Typed client for the Pennywise REST API. This folder is the only place that knows URLs.
// Types come from the backend's own contract: see `npm run gen:api`.

import { request } from './client';
import type { components } from './schema';
import { session } from './session';

type Schemas = components['schemas'];
export type User = Schemas['UserOut'];
export type Category = Schemas['CategoryOut'];
export type Transaction = Schemas['TransactionOut'];
export type TransactionPage = Schemas['TransactionPage'];
export type Summary = Schemas['DashboardSummary'];
export type CashflowPoint = Schemas['CashflowPoint'];
export type NewTransaction = Schemas['TransactionIn'];
export type TxType = Transaction['type'];
export type PaymentMethod = Transaction['payment_method'];

type Token = Schemas['TokenOut'];

async function signIn(path: string, body: Schemas['LoginIn'] | Schemas['RegisterIn']): Promise<User> {
  const r = await request<Token>('POST', path, { body });
  session.token = r.access_token;
  return r.user;
}

export const api = {
  login: (email: string, password: string) => signIn('/auth/login', { email, password }),
  register: (full_name: string, email: string, password: string) =>
    signIn('/auth/register', { full_name, email, password }),
  me: () => request<User>('GET', '/auth/me'),
  /** Cancels the token on the server. */
  logout: () => request<void>('POST', '/auth/logout'),
  logoutEverywhere: () => request<void>('POST', '/auth/logout-all'),
  exportData: () => request<Schemas['ExportOut']>('GET', '/auth/export'),
  deleteAccount: (password: string) => request<void>('POST', '/auth/delete-account', { body: { password } }),

  categories: () => request<Category[]>('GET', '/categories'),
  createCategory: (body: { name: string; type: TxType; icon: string }) =>
    request<Category>('POST', '/categories', { body }),
  updateCategory: (id: number, body: { name: string; icon: string }) =>
    request<Category>('PATCH', `/categories/${id}`, { body }),
  deleteCategory: (id: number) => request<void>('DELETE', `/categories/${id}`),

  summary: (month: string) => request<Summary>('GET', '/dashboard/summary', { query: { month } }),
  cashflow: (endMonth: string, months = 6) =>
    request<Schemas['Cashflow']>('GET', '/dashboard/cashflow', { query: { end_month: endMonth, months } })
      .then(r => r.months),

  transactions: (query: { type?: TxType; q?: string; page?: number; page_size?: number }) =>
    request<TransactionPage>('GET', '/transactions', { query }),
  createTransaction: (body: NewTransaction) => request<Transaction>('POST', '/transactions', { body }),
  /** Refused with 409 if the transaction changed after `version` was read. */
  updateTransaction: (id: number, body: NewTransaction, version: number) =>
    request<Transaction>('PUT', `/transactions/${id}`, { body: { ...body, version } }),
  deleteTransaction: (id: number) => request<void>('DELETE', `/transactions/${id}`),
};
