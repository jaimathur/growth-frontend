import { describe, expect, it } from 'vitest';
import { greeting, initials, isoDate, isoMonth, moneyExact } from '../../src/lib/format';
import { html } from '../../src/lib/html';
import { privateRoute, publicRoute } from '../../src/routes';

describe('html', () => {
  it('escapes inserted text, in content and attributes', () => {
    const evil = `"><img src=x onerror='alert(1)'>&`;
    expect(String(html`<p title="${evil}">${evil}</p>`)).toBe(
      '<p title="&quot;&gt;&lt;img src=x onerror=&#39;alert(1)&#39;&gt;&amp;">&quot;&gt;&lt;img src=x onerror=&#39;alert(1)&#39;&gt;&amp;</p>');
  });
  it('keeps nested templates, joins lists and drops empty values, but not zero', () => {
    expect(String(html`<ul>${['<', 'b'].map(x => html`<li>${x}</li>`)}</ul>${null}${undefined}${false}${0}`))
      .toBe('<ul><li>&lt;</li><li>b</li></ul>0');
  });
});

describe('format', () => {
  it('uses the local calendar day, not UTC', () => {
    expect(isoDate(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
    expect(isoMonth(new Date(2026, 11, 31, 23, 59))).toBe('2026-12');
  });
  it('shows paise only when there are any', () => {
    expect([1500, 120.5].map(moneyExact)).toEqual(['₹1,500', '₹120.50']);
  });
  it('makes initials', () => {
    expect(initials('  asha  rao kumar ')).toBe('AR');
    expect(initials('   ')).toBe('?');
  });
  it('greets by hour', () => {
    expect([0, 11, 12, 17, 18].map(greeting)).toEqual(
      ['Good morning', 'Good morning', 'Good afternoon', 'Good afternoon', 'Good evening']);
  });
});

it('falls back to a known route', () => {
  expect(privateRoute('#categories')).toBe('categories');
  expect(privateRoute('#login')).toBe('dashboard');
  expect(publicRoute('#signup')).toBe('signup');
  expect(publicRoute('#account')).toBe('login');
});
