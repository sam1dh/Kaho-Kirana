import { createMemoryStore } from './memory.js';
import { createPostgresStore } from './postgres.js';

export async function createStore() {
  const url = process.env.DATABASE_URL;
  const store = url ? createPostgresStore(url) : createMemoryStore();
  await store.init();
  return store;
}
