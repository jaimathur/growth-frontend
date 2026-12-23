export const PRIVATE_ROUTES = ['dashboard', 'transactions', 'categories', 'account'] as const;
export const PUBLIC_ROUTES = ['login', 'signup'] as const;

export type PrivateRoute = (typeof PRIVATE_ROUTES)[number];
export type PublicRoute = (typeof PUBLIC_ROUTES)[number];

const includes = <T extends string>(list: readonly T[], value: string): value is T =>
  (list as readonly string[]).includes(value);

export function privateRoute(hash: string): PrivateRoute {
  const name = hash.replace(/^#/, '');
  return includes(PRIVATE_ROUTES, name) ? name : 'dashboard';
}
export function publicRoute(hash: string): PublicRoute {
  const name = hash.replace(/^#/, '');
  return includes(PUBLIC_ROUTES, name) ? name : 'login';
}
