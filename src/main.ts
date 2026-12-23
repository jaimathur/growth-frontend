// Start-up, session and routing. Pages live in views/, server calls in api/.

import './style.css';
import { api, type User } from './api';
import { ApiError, messageOf } from './api/client';
import { session } from './api/session';
import { markActive, mountShell } from './components/shell';
import { $, html, setHtml } from './lib/html';
import { privateRoute, publicRoute, type PrivateRoute } from './routes';
import { mountAccount } from './views/account';
import { mountAuth } from './views/auth';
import { mountCategories } from './views/categories';
import { mountDashboard } from './views/dashboard';
import type { View } from './views/view';

const app = $('#app');
let user: User | null = null;
let page: HTMLElement | null = null;
let view: View | null = null;
let shownPage: PrivateRoute | null = null;
let navigation = 0;

const TITLES: Record<PrivateRoute, string> = {
  dashboard: 'Dashboard', transactions: 'Transactions', categories: 'Categories', account: 'Account',
};

function setHash(hash: string) { history.replaceState(null, '', `#${hash}`); } // does not fire hashchange

function closePage() {
  navigation += 1; // a page still loading must not appear any more
  view?.destroy?.();
  view = null;
  shownPage = null;
  document.querySelectorAll('dialog').forEach(d => d.close());
}

function showAuth(message = '') {
  closePage();
  user = null;
  page = null;
  mountAuth(app, publicRoute(location.hash), start, message);
}

function signedOut(message = '') {
  session.token = null;
  setHash('login');
  showAuth(message);
}

function signOut() {
  // The server cancels the token. If it can't be reached, still sign out here.
  const cancelled = api.logout();
  signedOut();
  cancelled.catch(() => {});
}

async function start(u: User) {
  user = u;
  setHash(privateRoute(location.hash));
  page = mountShell(app, u, signOut);
  await openPage();
}

async function openPage() {
  if (!user || !page) return;
  const route = privateRoute(location.hash);
  document.title = `${TITLES[route]} — Pennywise`;
  markActive(app, route);

  // "Transactions" is a section of the dashboard page.
  const target: PrivateRoute = route === 'transactions' ? 'dashboard' : route;
  if (target !== shownPage) {
    const isFirst = shownPage === null;
    closePage();
    const id = navigation;
    const container = document.createElement('div');
    setHtml(page, html`<p role="status" class="py-24 text-center text-sm text-slate-600">Loading…</p>`);
    try {
      const next = target === 'categories' ? await mountCategories(container)
        : target === 'account' ? mountAccount(container, user, signedOut)
        : await mountDashboard(container);
      if (id !== navigation) { next.destroy?.(); return; }
      view = next;
      shownPage = target;
      page.replaceChildren(container);
      if (!isFirst) { window.scrollTo(0, 0); page.focus({ preventScroll: true }); }
    } catch (e) {
      if (id === navigation) showLoadError(e, page);
      return;
    }
  }
  if (route === 'transactions') {
    $('#transactions').scrollIntoView();
    $('#transactions-title').focus({ preventScroll: true });
  } else if (route === 'dashboard') window.scrollTo(0, 0);
}

function showLoadError(e: unknown, where: HTMLElement) {
  setHtml(where, html`<div role="alert" class="card mx-auto mt-12 max-w-md p-7 text-center"><h1 class="font-bold">This page could not be loaded</h1>
    <p class="mb-5 mt-1 text-sm text-slate-600">${messageOf(e)}</p><button type="button" id="retry" class="primary-btn">Try again</button></div>`);
  $('#retry', where).addEventListener('click', () => { void (user ? openPage() : boot()); });
}

async function boot() {
  if (location.hash === '#guide') { location.replace('/documentation.html'); return; } // old address
  if (!session.token) { showAuth(); return; }
  setHtml(app, html`<p role="status" class="grid min-h-screen place-items-center text-sm text-slate-600">Loading your finances…</p>`);
  let me: User;
  try {
    me = await api.me();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return; // onExpired showed the login screen
    showLoadError(e, app); // a sleeping or unreachable server is no reason to end the session
    return;
  }
  await start(me);
}

session.onExpired = () => signedOut('Your session has expired. Please sign in again.');
window.addEventListener('hashchange', () => {
  if (location.hash === '#guide') location.replace('/documentation.html');
  else if (user) void openPage();
  else if (!session.token) showAuth();
});
void boot();
