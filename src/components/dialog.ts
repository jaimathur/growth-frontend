import { html, setHtml, type SafeHtml } from '../lib/html';

/**
 * Opens a modal. The native <dialog> gives the dialog role, keeps focus inside, closes on Esc and
 * returns focus to the control that opened it.
 */
export function openDialog(title: string, subtitle: string, content: SafeHtml): HTMLDialogElement {
  const dialog = document.createElement('dialog');
  dialog.className = 'modal';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  setHtml(dialog, html`
    <div class="p-6">
      <div class="mb-5 flex items-start justify-between">
        <div><h2 id="dialog-title" class="text-lg font-extrabold">${title}</h2><p class="mt-1 text-xs text-slate-600">${subtitle}</p></div>
        <button type="button" data-close aria-label="Close" class="icon-btn text-2xl leading-none">×</button>
      </div>
      ${content}
    </div>`);
  // The dialog has no padding of its own, so a click on it is a click on the backdrop.
  dialog.addEventListener('mousedown', e => { if (e.target === dialog) dialog.close(); });
  dialog.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => dialog.close()));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}
