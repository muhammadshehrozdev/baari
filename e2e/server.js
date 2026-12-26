// The built website and the API with an empty database, for the browser tests.
import { MongoMemoryServer } from 'mongodb-memory-server-core';

const database = await MongoMemoryServer.create();
process.env.MONGODB_URI = database.getUri('e2e');
await import('../server/src/index.js');
