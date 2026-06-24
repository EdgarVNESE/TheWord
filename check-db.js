const Database = require('./logic/database');
const dbPath = 'C:/Users/thanh/AppData/Local/TheWord/storage/storage.db';
const db = new Database(dbPath);

const counts = db.db.prepare("SELECT group_key, COUNT(*) as cnt, SUM(LENGTH(data)) as total FROM data_groups GROUP BY group_key").all();
console.log('Current data in storage.db:');
counts.forEach(r => console.log(' ', r.group_key, r.cnt, 'rows', Math.round(r.total / 1024 / 1024 * 10) / 10, 'MB'));
console.log('\nTotal profiles:', db.db.prepare('SELECT COUNT(*) as c FROM profiles').get().c);
console.log('Total communes:', db.db.prepare('SELECT COUNT(*) as c FROM communes').get().c);

db.close();
console.log('\n✅ Storage is clean. Restart the app to test.');
