// Used by ./deploy.sh to avoid running old workers after their DB guards are removed.
require('ts-node/register');
require('tsconfig-paths/register');
const { MigrationExecutor } = require('typeorm');

async function needsTriggerCutover(db) {
  const pending = await new MigrationExecutor(db).getPendingMigrations();
  return pending.some(m => m.name === 'ReplaceApplicationTriggers1793923200000');
}
module.exports = { needsTriggerCutover };

if (require.main === module) {
  const db = require('../src/database/data-source').default;
  (async () => {
    try {
      await db.initialize();
      process.stdout.write((await needsTriggerCutover(db)) ? 'maintenance' : 'reload');
    } finally {
      if (db.isInitialized) await db.destroy();
    }
  })().catch(error => { console.error(error); process.exitCode = 1; });
}
