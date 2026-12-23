import { api, type Category, type TxType } from '../api';
import { openDialog } from '../components/dialog';
import { onSubmit, text } from '../components/form';
import { pageHeader } from '../components/shell';
import { $, html, setHtml } from '../lib/html';
import { notify, notifyError } from '../lib/notify';
import type { View } from './view';

const DEFAULT_ICON = '📌';

const itemHtml = (c: Category) => html`
  <li class="flex items-center gap-3 border-t border-slate-100 py-2.5 first:border-t-0">
    <span class="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-50" aria-hidden="true">${c.icon}</span>
    <span class="min-w-0 flex-1 truncate text-sm font-semibold text-slate-700">${c.name}</span>
    ${c.is_system
      ? html`<span class="text-xs text-slate-600">Built in</span>`
      : html`<button type="button" data-edit="${c.id}" title="Edit" aria-label="Edit ${c.name}" class="icon-btn">✎</button><button type="button" data-delete="${c.id}" title="Delete" aria-label="Delete ${c.name}" class="icon-btn danger">×</button>`}
  </li>`;

export async function mountCategories(root: HTMLElement): Promise<View> {
  let categories = await api.categories();

  setHtml(root, html`
    ${pageHeader('Organise', 'Categories', 'Add your own next to the built-in ones.')}
    <form class="card mb-6 p-5 md:p-6">
      <h2 class="mb-4 font-bold text-slate-800">New category</h2>
      <div class="grid items-end gap-3 sm:grid-cols-[1fr_9rem_6rem_auto]">
        <div><label class="label" for="new-name">Name</label><input class="field" id="new-name" name="name" required maxlength="50"></div>
        <div><label class="label" for="new-type">Type</label><select class="field" id="new-type" name="type"><option>Expense</option><option>Income</option></select></div>
        <div><label class="label" for="new-icon">Emoji</label><input class="field" id="new-icon" name="icon" maxlength="16" placeholder="${DEFAULT_ICON}"></div>
        <button class="primary-btn h-[46px]" type="submit">Add</button>
      </div>
      <div role="alert" class="form-error mt-3"></div>
    </form>
    <div class="grid gap-5 lg:grid-cols-2">${(['Expense', 'Income'] satisfies TxType[]).map(t => html`
      <section class="card p-5 md:p-6"><h2 class="mb-3 font-bold text-slate-800">${t}</h2><ul data-list="${t}"></ul></section>`)}</div>`);

  const show = () => root.querySelectorAll<HTMLElement>('[data-list]').forEach(ul =>
    setHtml(ul, html`${categories.filter(c => c.type === ul.dataset.list).map(itemHtml)}`));
  const refresh = async () => { categories = await api.categories(); show(); };

  const form = $<HTMLFormElement>('form', root);
  onSubmit(form, async data => {
    const name = text(data, 'name').trim();
    await api.createCategory({ name, type: text(data, 'type') as TxType, icon: text(data, 'icon').trim() || DEFAULT_ICON });
    form.reset();
    await refresh();
    notify(`Added ${name}.`);
  });

  function edit(c: Category) {
    const dialog = openDialog('Edit category', `${c.type} category`, html`
      <form class="space-y-4">
        <div><label class="label" for="edit-name">Name</label><input class="field" id="edit-name" name="name" required maxlength="50" value="${c.name}" autofocus></div>
        <div><label class="label" for="edit-icon">Emoji</label><input class="field" id="edit-icon" name="icon" required maxlength="16" value="${c.icon}"></div>
        <div role="alert" class="form-error"></div>
        <div class="flex justify-end gap-2"><button type="button" data-close class="ghost-btn">Cancel</button><button class="primary-btn" type="submit">Save changes</button></div>
      </form>`);
    onSubmit($<HTMLFormElement>('form', dialog), async data => {
      await api.updateCategory(c.id, { name: text(data, 'name').trim(), icon: text(data, 'icon').trim() || DEFAULT_ICON });
      dialog.close();
      await refresh();
      notify('Category updated.');
    });
  }
  async function remove(c: Category) {
    if (!confirm(`Delete the category “${c.name}”?`)) return;
    await api.deleteCategory(c.id);
    await refresh();
    notify(`Deleted ${c.name}.`);
    $('#new-name', root).focus({ preventScroll: true });
  }

  root.querySelectorAll('[data-list]').forEach(ul => ul.addEventListener('click', e => {
    const button = (e.target as Element).closest<HTMLElement>('button');
    const c = categories.find(x => String(x.id) === (button?.dataset.edit ?? button?.dataset.delete));
    if (!c) return;
    if (button?.dataset.edit) edit(c);
    else remove(c).catch(notifyError);
  }));
  show();
  return {};
}
