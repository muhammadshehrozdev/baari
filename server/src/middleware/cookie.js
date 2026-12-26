import { SESSION_MS } from '../domain/limits.js';

const secure = process.env.NODE_ENV === 'production';

export const sessionCookie = {
  // Browsers accept a __Host- cookie only over HTTPS and only from this exact address.
  name: secure ? '__Host-baari' : 'baari',
  options: { httpOnly: true, sameSite: 'strict', secure, path: '/' },
};

export const setSession = (res, token) => res.cookie(sessionCookie.name, token, {
  ...sessionCookie.options, maxAge: SESSION_MS,
});

export const clearSession = (res) => res.clearCookie(sessionCookie.name, sessionCookie.options);
