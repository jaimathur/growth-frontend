import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError, request } from '../../src/api/client';
import { session } from '../../src/api/session';

const reply = (status: number, body: unknown, headers = {}) =>
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(JSON.stringify(body), { status, headers }))));
const failure = (p: Promise<unknown>) => p.then(() => { throw new Error('should fail'); }, (e: ApiError) => e);

const onExpired = vi.fn();
beforeEach(() => { session.token = 'abc'; session.onExpired = onExpired; onExpired.mockClear(); });

it('sends the token and skips empty query values', async () => {
  reply(200, { ok: 1 });
  await request('GET', '/x', { query: { a: 'b c', none: undefined, blank: '' } });
  const [url, init] = vi.mocked(fetch).mock.calls[0]!;
  expect(url).toBe('/api/v1/x?a=b+c');
  expect(init!.headers).toEqual({ Authorization: 'Bearer abc' });
});

it('ends the session once when several requests get a 401', async () => {
  reply(401, { detail: 'Not authenticated' });
  await Promise.allSettled([request('GET', '/a'), request('GET', '/b'), request('GET', '/c')]);
  expect(onExpired).toHaveBeenCalledTimes(1);
  expect(session.token).toBeNull();
});

it('does not treat a failed login as an expired session', async () => {
  session.token = null;
  reply(401, { detail: 'Invalid email or password' });
  expect((await failure(request('POST', '/auth/login'))).message).toBe('Invalid email or password');
  expect(onExpired).not.toHaveBeenCalled();
});

it('says how long to wait when throttled', async () => {
  reply(429, { detail: 'Too many attempts, please try again later' }, { 'Retry-After': '850' });
  expect((await failure(request('POST', '/auth/login'))).message).toContain('(in about 15 minutes)');
});

it('makes validation errors readable', async () => {
  reply(422, { detail: [{ loc: ['body', 'full_name'], msg: 'Value error, must not be blank' }] });
  expect((await failure(request('POST', '/x'))).message).toBe('full name: must not be blank');
});

it('explains an unreachable server', async () => {
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('failed'))));
  expect(await failure(request('GET', '/x'))).toMatchObject({ status: 0 });
  expect(session.token).toBe('abc');
});
