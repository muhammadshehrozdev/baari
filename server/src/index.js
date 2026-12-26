import { createApp } from './app.js';
import { readEnv } from './config/env.js';
import { siteRoutes } from './site.js';

const env = readEnv();
// While developing, Vite serves the website.
const site = process.argv.includes('--api-only') ? null : siteRoutes();

createApp({ ...env, site }).listen(env.port, '127.0.0.1', () => {
  console.log(`Baari ${site ? 'with website' : 'API'}: http://127.0.0.1:${env.port}`);
});
