import { readFile } from 'node:fs/promises';
import { connectDatabase } from './connection';
import { activities, deals, properties, tasks, users } from './schema';
import { buildSeedData, type SeedProperty } from './seed-data';

async function seed() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is missing from apps/web/.env.local');
  const source = JSON.parse(await readFile(new URL('../../../data/properties.json', import.meta.url), 'utf8')) as SeedProperty[];
  const data = buildSeedData(source, new Date());
  const connection = connectDatabase(url);
  try {
    // Stable IDs and conflict handling make repeated seeding safe for existing edits.
    await connection.db.transaction(async (tx) => {
      await tx.insert(users).values(data.users).onConflictDoNothing();
      await tx.insert(properties).values(data.properties).onConflictDoNothing();
      await tx.insert(deals).values(data.deals).onConflictDoNothing();
      await tx.insert(tasks).values(data.tasks).onConflictDoNothing();
      await tx.insert(activities).values(data.activities).onConflictDoNothing();
    });
    console.log(`Seed complete: ${data.users.length} demo users, ${data.properties.length} properties, ${data.deals.length} deals, ${data.tasks.length} tasks, ${data.activities.length} activities (existing rows preserved).`);
  } finally {
    await connection.close();
  }
}

seed().catch((error: unknown) => {
  // Avoid logging connection strings or SQL parameters.
  console.error('Seed failed. Check DATABASE_URL, database connectivity, and applied migrations.', error instanceof Error ? error.name : 'Unknown error');
  process.exitCode = 1;
});
