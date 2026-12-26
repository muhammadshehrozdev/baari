import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';

const root = new URL('../../', import.meta.url);
const folder = fileURLToPath(new URL('client/dist/', root));

// npm start: the built website and the API from one process. On Vercel the website is served by
// Vercel itself. Both use the security headers in vercel.json, so a test here is a test of those.
export function siteRoutes() {
  if (!existsSync(`${folder}index.html`)) return null;
  const { headers } = JSON.parse(readFileSync(new URL('vercel.json', root), 'utf8'));
  const site = express.Router();
  site.use((_req, res, next) => {
    headers[0].headers.forEach(({ key, value }) => res.set(key, value));
    next();
  });
  site.use('/assets', express.static(`${folder}assets`, { immutable: true, maxAge: '1y', fallthrough: false }));
  site.use(express.static(folder));
  // Every other address is a page of the website.
  site.get(/.*/, (_req, res) => res.sendFile('index.html', { root: folder }));
  return site;
}
