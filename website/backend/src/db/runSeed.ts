import { getDb, initSchema } from './database.js';
import { seedDatabase } from './seed.js';

const db = getDb();
initSchema(db);
seedDatabase(db);
console.log('Database initialized and seeded with safe demo data.');
