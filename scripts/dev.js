// npm run dev: starts the database, the API and the website together.
// Without MONGODB_URI it runs a private MongoDB that keeps its data in .data/, so there is
// nothing to install and nothing to configure.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
if (existsSync(`${root}.env`)) process.loadEnvFile(`${root}.env`);

const running = [];
let database = null;

async function localDatabase() {
  const { MongoMemoryServer } = await import('mongodb-memory-server-core');
  const dbPath = `${root}.data/mongodb`;
  mkdirSync(dbPath, { recursive: true });
  console.log('Starting the local database (the first time it downloads MongoDB, which takes a few minutes)');
  try {
    database = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: 'wiredTiger' } });
  } catch (error) {
    console.error(`\nThe local database did not start: ${error.message}`);
    console.error('You can use your own MongoDB instead: copy .env.example to .env and set MONGODB_URI.');
    process.exit(1);
  }
  return database.getUri('baari');
}

async function stop(code = 0) {
  running.forEach((child) => child.kill());
  await database?.stop({ doCleanup: false });
  process.exit(code);
}

function run(args, cwd, env = {}) {
  const child = spawn(process.execPath, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  child.on('exit', (code) => stop(code ?? 1));
  running.push(child);
}

process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

const MONGODB_URI = process.env.MONGODB_URI || await localDatabase();
run(['--watch', 'src/index.js', '--api-only'], `${root}server`, { MONGODB_URI });
run([`${root}node_modules/vite/bin/vite.js`], `${root}client`, { API_URL: `http://127.0.0.1:${process.env.PORT || 4000}` });
