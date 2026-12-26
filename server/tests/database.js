import { MongoMemoryServer } from 'mongodb-memory-server-core';

// One temporary MongoDB for the whole test run. Each test file uses its own database inside it.
export default async function setup({ provide }) {
  const mongo = await MongoMemoryServer.create();
  provide('mongoUri', mongo.getUri());
  return () => mongo.stop();
}
