import { createApp } from './app.js';
import { readEnv } from './config/env.js';

const env = readEnv();

createApp(env).listen(env.port, '127.0.0.1', () => {
  console.log(`Baari API: http://127.0.0.1:${env.port}`);
});
