import { api, type Category, type NewTransaction, type PaymentMethod, type Transaction, type TxType } from '../api';
import { ApiError } from '../api/client';
import { isoDate } from '../lib/format';
import { $, html, setHtml } from '../lib/html';
import { openDialog } from './dialog';
import { onSubmit, text } from './form';

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Card', 'Bank transfer'];

function options(categories: Category[], type: TxType, selected?: number) {
  return html`${categories.filter(c => c.type === type).map(c =>
    html`<option value="${c.id}" ${c.id === selected && html`selected`}>${c.icon} ${c.name}</option>`)}`;
}

/** Add form, or edit form when `t` is given. Calls `onSaved` after the server accepted it. */
export function openTransactionDialog(categories: Category[], onSaved: (isNew: boolean) => Promise<void>, t?: Transaction) {
  const type: TxType = t?.type ?? 'Expense';
  const latest = new Date();
  latest.setDate(latest.getDate() + 365); // the server allows a year of planned payments
  const radio = (value: TxType) => html`
    <label class="choice"><input type="radio" name="type" value="${value}" ${value === type && html`checked`} class="mr-2 accent-indigo-600">${value}</label>`;

  const dialog = openDialog(t ? 'Edit transaction' : 'Add transaction', t ? 'Update the details below' : 'Record income or an expense', html`
    <form class="space-y-4">
      <fieldset><legend class="label">Transaction type</legend><div class="grid grid-cols-2 gap-2">${radio('Expense')}${radio('Income')}</div></fieldset>
      <div><label class="label" for="tx-title">Title</label><input class="field" id="tx-title" name="title" placeholder="e.g. Grocery shopping" required maxlength="70" value="${t?.title}" autofocus></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="label" for="tx-amount">Amount (₹)</label><input class="field" id="tx-amount" name="amount" type="number" inputmode="decimal" min="0.01" max="9999999999.99" step="0.01" placeholder="0.00" required value="${t?.amount}"></div>
        <div><label class="label" for="tx-category">Category</label><select class="field" id="tx-category" name="category_id" required>${options(categories, type, t?.category.id)}</select></div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="label" for="tx-date">Date</label><input class="field" id="tx-date" name="date" type="date" min="1970-01-01" max="${isoDate(latest)}" value="${t?.date ?? isoDate(new Date())}" required></div>
        <div><label class="label" for="tx-method">Payment method</label><select class="field" id="tx-method" name="payment_method">${PAYMENT_METHODS.map(m =>
          html`<option ${m === t?.payment_method && html`selected`}>${m}</option>`)}</select></div>
      </div>
      <div role="alert" class="form-error"></div>
      <div class="flex justify-end gap-2 pt-2"><button type="button" data-close class="ghost-btn">Cancel</button><button class="primary-btn" type="submit">${t ? 'Save changes' : 'Save transaction'}</button></div>
    </form>`);

  // Income and Expense have different categories.
  dialog.querySelectorAll<HTMLInputElement>('input[name=type]').forEach(r => r.addEventListener('change', () => {
    setHtml($('#tx-category', dialog), options(categories, r.value as TxType));
  }));

  onSubmit($<HTMLFormElement>('form', dialog), async data => {
    const body: NewTransaction = {
      title: text(data, 'title').trim(),
      amount: text(data, 'amount'), // sent as text so the exact decimal reaches the server
      type: text(data, 'type') as TxType,
      category_id: Number(text(data, 'category_id')),
      payment_method: text(data, 'payment_method') as PaymentMethod,
      date: text(data, 'date'),
    };
    try {
      await (t ? api.updateTransaction(t.id, body, t.version) : api.createTransaction(body));
    } catch (e) {
      if (t && e instanceof ApiError && e.status === 409) {
        throw new ApiError(409, 'This transaction was changed in another window. Close this form, refresh the page and edit it again.');
      }
      throw e;
    }
    dialog.close();
    await onSaved(!t);
  });
}
