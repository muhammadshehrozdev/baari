import { createApp } from './app.js';
import { readEnv } from './config/env.js';
import { siteRoutes } from './site.js';

const env = readEnv();
const site = siteRoutes();

createApp({ ...env, site }).listen(env.port, '127.0.0.1', () => {
  console.log(`Baari ${site ? 'with website' : 'API'}: http://127.0.0.1:${env.port}`);
});
