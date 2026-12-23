import type { User } from '../api';
import { initials } from '../lib/format';
import { $, html, setHtml, type SafeHtml } from '../lib/html';
import type { PrivateRoute } from '../routes';

const LINKS: { route: PrivateRoute; label: string; icon: string }[] = [
  { route: 'dashboard', label: 'Dashboard', icon: '▦' },
  { route: 'transactions', label: 'Transactions', icon: '⇄' },
  { route: 'categories', label: 'Categories', icon: '◇' },
  { route: 'account', label: 'Account', icon: '○' },
];

export const brand = html`
  <div class="flex items-center gap-3">
    <div class="grid h-10 w-10 place-items-center rounded-xl bg-indigo-600 text-xl text-white" aria-hidden="true">₹</div>
    <div><div class="text-lg font-extrabold tracking-tight">pennywise</div><div class="text-[11px] font-medium text-slate-600">PERSONAL FINANCE</div></div>
  </div>`;

/** The frame around every signed-in page. Returns the element the page goes into. */
export function mountShell(app: HTMLElement, user: User, onSignOut: () => void): HTMLElement {
  setHtml(app, html`
    <a href="#page" class="skip-link">Skip to content</a>
    <div class="shell">
      <aside class="sidebar">
        ${brand}
        <nav aria-label="Main">
          ${LINKS.map(l => html`<a class="sidebar-link" data-route="${l.route}" href="#${l.route}"><span aria-hidden="true">${l.icon}</span> ${l.label}</a>`)}
          <a class="sidebar-link" href="/documentation.html"><span aria-hidden="true">▤</span> Documentation</a>
        </nav>
        <div class="tip"><div class="mb-2 text-lg" aria-hidden="true">💡</div><div class="text-sm font-bold text-slate-800">Small steps add up</div>
          <p class="mt-1 text-xs leading-5 text-slate-600">Track your spending regularly to build better money habits.</p></div>
      </aside>
      <div class="content">
        <div class="mb-6 flex items-center justify-end gap-3">
          <div class="min-w-0 text-right"><div class="truncate text-sm font-bold text-slate-700">${user.full_name}</div><div class="truncate text-xs text-slate-600">${user.email}</div></div>
          <div class="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-amber-100 font-bold text-amber-800" aria-hidden="true">${initials(user.full_name)}</div>
          <button type="button" id="sign-out" class="ghost-btn shrink-0">Sign out</button>
        </div>
        <main id="page" tabindex="-1"></main>
        <footer class="py-7 text-center text-[11px] text-slate-600">Pennywise · Your data is private to your account</footer>
      </div>
    </div>`);
  $('#sign-out', app).addEventListener('click', onSignOut);
  $('.skip-link', app).addEventListener('click', e => { e.preventDefault(); $('#page', app).focus(); }); // the hash is the router's
  return $('#page', app);
}

export function markActive(app: HTMLElement, route: PrivateRoute) {
  app.querySelectorAll<HTMLElement>('[data-route]').forEach(a => {
    if (a.dataset.route === route) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

export const pageHeader = (kicker: string, title: string, subtitle: string): SafeHtml => html`
  <header class="mb-8"><div class="text-xs font-semibold uppercase tracking-wider text-slate-600">${kicker}</div>
    <h1 class="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">${title}</h1><p class="mt-1 text-sm text-slate-600">${subtitle}</p></header>`;
