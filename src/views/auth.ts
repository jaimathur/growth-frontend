import { api, type User } from '../api';
import { brand } from '../components/shell';
import { onSubmit, text } from '../components/form';
import { $, html, setHtml } from '../lib/html';
import type { PublicRoute } from '../routes';

export function mountAuth(app: HTMLElement, route: PublicRoute, onSignedIn: (user: User) => Promise<void>, message = '') {
  const reg = route === 'signup';
  document.title = `${reg ? 'Create account' : 'Sign in'} — Pennywise`;
  setHtml(app, html`
  <main class="grid min-h-screen place-items-center px-4 py-8">
    <div class="w-full max-w-sm">
      <div class="card p-7">
        <div class="mb-6">${brand}</div>
        <h1 class="text-xl font-extrabold tracking-tight">${reg ? 'Create your account' : 'Welcome back'}</h1>
        <p class="mb-5 mt-1 text-xs text-slate-600">${reg ? 'Start tracking your income and expenses.' : 'Sign in to see your finances.'}</p>
        <form class="space-y-4">
          ${reg && html`<div><label class="label" for="full-name">Full name</label><input class="field" id="full-name" name="full_name" autocomplete="name" required maxlength="100"></div>`}
          <div><label class="label" for="email">Email</label><input class="field" id="email" name="email" type="email" autocomplete="email" required></div>
          <div><label class="label" for="password">Password</label><input class="field" id="password" name="password" type="password" required maxlength="128"
            ${reg ? html`autocomplete="new-password" minlength="8" aria-describedby="password-hint"` : html`autocomplete="current-password"`}>
            ${reg && html`<p id="password-hint" class="mt-1 text-[11px] text-slate-600">At least 8 characters.</p>`}</div>
          ${reg && html`<p class="text-[11px] leading-4 text-slate-600">We store your name, email address and the entries you add. You can download or delete all of it from the Account page.</p>`}
          <div role="alert" class="form-error">${message}</div>
          <button class="primary-btn w-full" type="submit">${reg ? 'Create account' : 'Sign in'}</button>
        </form>
        <p class="mt-5 text-center text-xs text-slate-600">${reg ? 'Already have an account?' : 'New here?'}
          <a href="${reg ? '#login' : '#signup'}" class="link">${reg ? 'Sign in' : 'Create an account'}</a></p>
      </div>
      <p class="mt-5 text-center text-xs"><a href="/documentation.html" class="link">Documentation</a></p>
    </div>
  </main>`);
  onSubmit($<HTMLFormElement>('form', app), async data => {
    const email = text(data, 'email').trim();
    const password = text(data, 'password');
    await onSignedIn(reg ? await api.register(text(data, 'full_name').trim(), email, password) : await api.login(email, password));
  });
}
