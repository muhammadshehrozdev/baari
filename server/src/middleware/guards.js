import { check } from '../lib/errors.js';
import { userOfSession } from '../services/sessions.js';
import { sessionCookie } from './cookie.js';

// Refuses changes that another website asks the visitor's browser to make. The browser names the
// page that sent the request; it has to be a page of this same address.
export function sameOriginOnly(req, _res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const { origin, host } = req.headers;
  if (origin !== undefined) {
    check(URL.canParse(origin) && new URL(origin).host === host, 'BLOCKED_ORIGIN');
  } else {
    check(!['cross-site', 'same-site'].includes(req.headers['sec-fetch-site']), 'BLOCKED_ORIGIN');
  }
  return next();
}

export async function loadUser(req, _res, next) {
  req.user = await userOfSession(req.cookies[sessionCookie.name]);
  next();
}

export function requireUser(req, _res, next) {
  check(req.user, 'LOGIN_REQUIRED');
  next();
}
