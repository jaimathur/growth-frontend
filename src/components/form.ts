import { messageOf } from '../api/client';
import { $ } from '../lib/html';

/**
 * Runs `submit` when the form is sent. While it runs the button is disabled; if it fails the
 * message appears in the form's [role=alert] element, which screen readers announce.
 */
export function onSubmit(form: HTMLFormElement, submit: (data: FormData) => Promise<void>) {
  const button = $<HTMLButtonElement>('button[type=submit]', form);
  const error = $('[role=alert]', form);
  form.addEventListener('submit', e => {
    e.preventDefault();
    error.textContent = '';
    button.disabled = true;
    submit(new FormData(form))
      .catch((err: unknown) => { error.textContent = messageOf(err); })
      .finally(() => { button.disabled = false; });
  });
}

export const text = (data: FormData, name: string) => {
  const value = data.get(name);
  return typeof value === 'string' ? value : '';
};
