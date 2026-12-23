import { messageOf } from '../api/client';
import { session } from '../api/session';

// One region for the whole app, created up front: screen readers only announce changes to a
// region that was already on the page.
const region = document.createElement('div');
region.className = 'toast-region';
region.setAttribute('role', 'status');
document.body.append(region);

let timer: number | undefined;

export function notify(message: string, kind: 'info' | 'error' = 'info') {
  window.clearTimeout(timer);
  const toast = document.createElement('div');
  toast.className = `toast ${kind}`;
  toast.textContent = message;
  region.replaceChildren(toast);
  timer = window.setTimeout(() => region.replaceChildren(), 7000);
}

export function notifyError(e: unknown) {
  if (session.token) notify(messageOf(e), 'error'); // otherwise the login screen already explains it
}
