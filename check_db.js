const Database = require('better-sqlite3');
const path = require('path');
const dbPath = path.join(process.env.APPDATA, 'theword', 'data.db');
const db = new Database(dbPath, { readonly: true });

const rows = db.prepare("SELECT data FROM data_groups WHERE group_type='MEN1' LIMIT 3").all();
rows.forEach(r => {
  const parsed = JSON.parse(r.data);
  const hex = Buffer.from(parsed.Name || '', 'utf8').toString('hex');
  console.log('Name:', parsed.Name, '| hex:', hex);
});

db.close();
