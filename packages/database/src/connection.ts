import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export function connectDatabase(url: string) {
  // Neon pooled connections support a small, short-lived client pool and transactions.
  const client = postgres(url, { ssl: 'require', prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10 });
  return { db: drizzle({ client, schema }), close: () => client.end() };
}

let connection: ReturnType<typeof connectDatabase> | undefined;

export function getDb() {
  if (!connection) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not configured');
    connection = connectDatabase(url);
  }
  return connection.db;
}
