import { ENV } from './config/env.js';
import { getDb, initSchema } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { createApp } from './app.js';

const db = getDb();
initSchema(db);
seedDatabase(db);

const app = createApp(db);

app.listen(ENV.PORT, () => {
  console.log(`Engineers Syndicate Unified API running on http://localhost:${ENV.PORT}/api/v1`);
  console.log(`OpenAPI spec available at http://localhost:${ENV.PORT}/api/v1/docs`);
});
