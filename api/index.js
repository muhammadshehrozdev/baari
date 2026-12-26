// Vercel runs this file for every address that starts with /api (see vercel.json).
import { createApp } from '../server/src/app.js';
import { readEnv } from '../server/src/config/env.js';

export default createApp(readEnv());
