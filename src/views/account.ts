import { api, type User } from '../api';
import { openDialog } from '../components/dialog';
import { onSubmit, text } from '../components/form';
import { pageHeader } from '../components/shell';
import { isoDate } from '../lib/format';
import { $, html, setHtml } from '../lib/html';
import { notify, notifyError } from '../lib/notify';
import type { View } from './view';

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

const card = (title: string, body: string, button: string, id: string, danger = false) => html`
  <section class="card flex flex-wrap items-center justify-between gap-4 p-5 md:p-6">
    <div class="max-w-xl"><h2 class="font-bold text-slate-800">${title}</h2><p class="mt-1 text-sm leading-6 text-slate-600">${body}</p></div>
    <button type="button" id="${id}" class="${danger ? 'danger-btn' : 'ghost-btn'}">${button}</button>
  </section>`;

export function mountAccount(root: HTMLElement, user: User, onSignedOut: (message: string) => void): View {
  setHtml(root, html`
    ${pageHeader('Settings', 'Account', `${user.full_name} · ${user.email}`)}
    <div class="space-y-5">
      ${card('Your data', 'We store your name, email address, a scrambled form of your password, the time you last signed in, and the categories and transactions you add. Other users cannot see them.', 'Download my data', 'export')}
      ${card('Other devices', 'Signs you out everywhere, including here. Use it if you left an account open on another device.', 'Sign out everywhere', 'everywhere')}
      ${card('Delete account', 'Permanently removes your account with all categories and transactions. This cannot be undone.', 'Delete my account', 'delete', true)}
    </div>`);

  $<HTMLButtonElement>('#export', root).addEventListener('click', e => {
    const button = e.currentTarget as HTMLButtonElement;
    button.disabled = true;
    api.exportData()
      .then(data => { download(`pennywise-${isoDate(new Date())}.json`, data); notify('Your data was downloaded.'); })
      .catch(notifyError)
      .finally(() => { button.disabled = false; });
  });
  $('#everywhere', root).addEventListener('click', () => {
    api.logoutEverywhere().then(() => onSignedOut('You are signed out on all devices.')).catch(notifyError);
  });
  $('#delete', root).addEventListener('click', () => {
    const dialog = openDialog('Delete your account?', 'Everything is removed at once and cannot be restored.', html`
      <form class="space-y-4">
        <div><label class="label" for="delete-password">Enter your password to confirm</label><input class="field" id="delete-password" name="password" type="password" autocomplete="current-password" required maxlength="128" autofocus></div>
        <div role="alert" class="form-error"></div>
        <div class="flex justify-end gap-2"><button type="button" data-close class="ghost-btn">Cancel</button><button class="danger-btn" type="submit">Delete my account</button></div>
      </form>`);
    onSubmit($<HTMLFormElement>('form', dialog), async data => {
      await api.deleteAccount(text(data, 'password'));
      dialog.close();
      onSignedOut('Your account and its data were deleted.');
    });
  });
  return {};
}
