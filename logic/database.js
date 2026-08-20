const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

function normalizeVietnamese(str) {
    if (!str) return '';
    return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
}

function extractNormalizedField(data, fieldName) {
    if (!data) return '';
    const obj = typeof data === 'string' ? JSON.parse(data) : data;
    const val = obj[fieldName];
    return normalizeVietnamese(val);
}

class TheWordDatabase {
    constructor(dbPath = null) {
        if (!dbPath) {
            const userDataPath = app.getPath('userData');
            dbPath = path.join(userDataPath, 'storage.db');
            console.warn('⚠️ Database initialized without explicit path. Using fallback:', dbPath);
        }
        this.dbPath = dbPath;
        this.db = null;
        this.initialize();
    }

    initialize() {
        try {
            const dir = path.dirname(this.dbPath);
            if (!fs.existsSync(dir)) {fs.mkdirSync(dir, { recursive: true });}
            this.db = new Database(this.dbPath);
            this.statementCache = new Map();
            this.statementCacheOrder = [];
            this.statementCacheLimit = 128;
            this.db.pragma('journal_mode = WAL');
            this.db.pragma('foreign_keys = ON');
        this.createTables();
        this.runMigrations();
        this.db.exec('PRAGMA optimize');
        } catch (error) {
            console.error('❌ Error initializing database:', error);
            throw error;
        }
    }

    createTables() { 
        this.db.exec(this.getSchemaSQL());
        this.seedDefaultCommunes();
    }

    runMigrations() {
        this.db.exec(`
            CREATE INDEX IF NOT EXISTS idx_profiles_commune ON profiles(commune_id);
            CREATE INDEX IF NOT EXISTS idx_profiles_last_used ON profiles(last_used DESC);
            CREATE INDEX IF NOT EXISTS idx_profiles_name ON profiles(name);
            CREATE INDEX IF NOT EXISTS idx_data_groups_profile ON data_groups(profile_id);
            CREATE INDEX IF NOT EXISTS idx_data_groups_type ON data_groups(group_type);
            CREATE INDEX IF NOT EXISTS idx_word_files_profile ON word_files_mapping(profile_id);
            CREATE INDEX IF NOT EXISTS idx_data_groups_profile_key ON data_groups(profile_id, group_key);
            CREATE INDEX IF NOT EXISTS idx_data_groups_type_key ON data_groups(group_type, group_key);
            CREATE INDEX IF NOT EXISTS idx_data_groups_data_nor ON data_groups(data_nor);
            CREATE INDEX IF NOT EXISTS idx_communes_name ON communes(name);
            CREATE INDEX IF NOT EXISTS idx_word_files_profile_file ON word_files_mapping(profile_id, word_file);
            CREATE INDEX IF NOT EXISTS idx_word_files_profile_placeholder ON word_files_mapping(profile_id, placeholder);
        `);
    }

    seedDefaultCommunes() {
        const defaultCommunes = ["Xã Ea Kar","Xã Ea Ô", "Xã Ea Knốp","Xã Cư Yang","Xã Ea Păl"];
        const checkStmt = this.getStatement('SELECT COUNT(*) as count FROM communes');
        const result = checkStmt.get();
        
        if (result.count === 0) {
            const insertStmt = this.getStatement('INSERT OR IGNORE INTO communes (name) VALUES (?)');
            const insertTxn = this.db.transaction((communes) => {
                communes.forEach(commune => { insertStmt.run(commune);});
            });
            insertTxn(defaultCommunes);
        }
    }

    getStatement(sql) {
        if (!this.statementCache) {
            this.statementCache = new Map();
            this.statementCacheOrder = [];
            this.statementCacheLimit = 128;
        }
        let stmt = this.statementCache.get(sql);
        if (stmt) {
            const index = this.statementCacheOrder.indexOf(sql);
            if (index !== -1) { this.statementCacheOrder.splice(index, 1);}
            this.statementCacheOrder.push(sql);
            return stmt;
        }

        stmt = this.db.prepare(sql);
        this.statementCache.set(sql, stmt);
        this.statementCacheOrder.push(sql);
        if (this.statementCacheOrder.length > this.statementCacheLimit) {
            const oldestSql = this.statementCacheOrder.shift();
            if (oldestSql !== undefined) { this.statementCache.delete(oldestSql);}
        }
        return stmt;
    }

    getSchemaSQL() {
        return `
            CREATE TABLE IF NOT EXISTS communes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000)
            );
            CREATE TABLE IF NOT EXISTS profiles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                commune_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                created_at INTEGER NOT NULL,
                last_used INTEGER NOT NULL,
                FOREIGN KEY (commune_id) REFERENCES communes(id) ON DELETE CASCADE,
                UNIQUE(commune_id, name)
            );
            CREATE TABLE IF NOT EXISTS data_groups (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                profile_id INTEGER NOT NULL,
                group_key TEXT NOT NULL,
                group_type TEXT NOT NULL,
                data TEXT NOT NULL,
                data_nor TEXT NOT NULL DEFAULT '',
                FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE,
                UNIQUE(profile_id, group_key)
            );
            -- Migration: add data_nor column if missing
            CREATE TABLE IF NOT EXISTS word_files_mapping (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                profile_id INTEGER NOT NULL,
                word_file TEXT NOT NULL,
                placeholder TEXT NOT NULL,
                group_key TEXT NOT NULL,
                FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE,
                UNIQUE(profile_id, word_file, placeholder)
            );
            CREATE INDEX IF NOT EXISTS idx_profiles_commune ON profiles(commune_id);
            CREATE INDEX IF NOT EXISTS idx_profiles_last_used ON profiles(last_used DESC);
            CREATE INDEX IF NOT EXISTS idx_profiles_name ON profiles(name);
            CREATE INDEX IF NOT EXISTS idx_data_groups_profile ON data_groups(profile_id);
            CREATE INDEX IF NOT EXISTS idx_data_groups_type ON data_groups(group_type);
            CREATE INDEX IF NOT EXISTS idx_word_files_profile ON word_files_mapping(profile_id);
            CREATE INDEX IF NOT EXISTS idx_data_groups_profile_key ON data_groups(profile_id, group_key);
            CREATE INDEX IF NOT EXISTS idx_data_groups_type_key ON data_groups(group_type, group_key);
            CREATE INDEX IF NOT EXISTS idx_data_groups_data_nor ON data_groups(data_nor);
            CREATE INDEX IF NOT EXISTS idx_communes_name ON communes(name);
            CREATE INDEX IF NOT EXISTS idx_word_files_profile_file ON word_files_mapping(profile_id, word_file);
            CREATE INDEX IF NOT EXISTS idx_word_files_profile_placeholder ON word_files_mapping(profile_id, placeholder);
        `;
    }

    getOrCreateCommune(communeName) {
        const select = this.getStatement('SELECT id FROM communes WHERE name = ?');
        let commune = select.get(communeName);
        if (!commune) {
            const insert = this.getStatement('INSERT INTO communes (name) VALUES (?)');
            const result = insert.run(communeName);
            commune = { id: result.lastInsertRowid };
        }
        return commune;
    }
    
    getCommune(communeName) {
        const select = this.getStatement('SELECT * FROM communes WHERE name = ?');
        return select.get(communeName);
    }

    getAllCommunes() {
        const stmt = this.getStatement('SELECT * FROM communes ORDER BY name');
        return stmt.all();
    }

    createProfile(communeName, profileName, createdAt = Date.now(), lastUsed = Date.now()) {
        const commune = this.getOrCreateCommune(communeName);
        const stmt = this.db.prepare(`
            INSERT INTO profiles (commune_id, name, created_at, last_used)
            VALUES (?, ?, ?, ?)
        `);
        const result = stmt.run(commune.id, profileName, createdAt, lastUsed);
        return result.lastInsertRowid;
    }

    getProfilesByCommune(communeName) {
        const stmt = this.db.prepare(`
            SELECT p.* FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            WHERE c.name = ?
            ORDER BY p.last_used DESC
        `);
        return stmt.all(communeName);
    }

    getProfile(communeName, profileName) {
        const stmt = this.db.prepare(`
            SELECT p.* FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            WHERE c.name = ? AND p.name = ?
        `);
        return stmt.get(communeName, profileName);
    }

    getAllProfilesStructured() {
        const stmt = this.db.prepare(`
            SELECT p.id as profileId, p.name as profileName, c.name as communeName
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
            ORDER BY c.name, p.last_used DESC
        `);
        const rows = stmt.all();
        const result = {};
        rows.forEach(row => {
            if (!result[row.communeName]) {result[row.communeName] = {};}
            result[row.communeName][row.profileName] = { id: row.profileId };
        });
        return result;
    }

    updateProfileLastUsed(profileId, lastUsed = Date.now()) {
        const stmt = this.db.prepare('UPDATE profiles SET last_used = ? WHERE id = ?');
        stmt.run(lastUsed, profileId);
    }

    deleteProfile(communeName, profileName) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) return false;
        const profileId = profile.id;
        const deleteTxn = this.db.transaction(() => {
            const deleteStmt = this.db.prepare('DELETE FROM profiles WHERE id = ?');
            deleteStmt.run(profileId);
        });
        deleteTxn();
        return true;
    }

    deleteCommune(communeName) {
        const commune = this.getCommune(communeName);
        if (!commune) return false;
        const deleteTxn = this.db.transaction(() => {
            const deleteStmt = this.db.prepare('DELETE FROM communes WHERE id = ?');
            deleteStmt.run(commune.id);
        });
        deleteTxn();
        return true;
    }
    
    renameProfile(communeName, oldProfileName, newProfileName) {
        const profile = this.getProfile(communeName, oldProfileName);
        if (!profile) { throw new Error(`Profile not found: ${communeName} / ${oldProfileName}`);}
        const existingProfile = this.getProfile(communeName, newProfileName);
        if (existingProfile) { throw new Error(`Profile already exists: ${communeName} / ${newProfileName}`);}
        const stmt = this.db.prepare('UPDATE profiles SET name = ? WHERE id = ?');
        const result = stmt.run(newProfileName, profile.id);
        if (result.changes > 0) {return true;}
        return false;
    }

    moveProfile(fromCommune, profileName, toCommune, newProfileName = null) {
        const profile = this.getProfile(fromCommune, profileName);
        if (!profile) { throw new Error(`Profile not found: ${fromCommune} / ${profileName}`);}
        const finalProfileName = newProfileName || profileName;
        
        // FIX: Wrap the entire operation in transaction to prevent race condition
        const moveTxn = this.db.transaction(() => {
            // Re-check inside transaction for atomicity
            const existingProfile = this.getProfile(toCommune, finalProfileName);
            if (existingProfile) { 
                throw new Error(`Profile already exists in target commune: ${toCommune} / ${finalProfileName}`);
            }
            
            const targetCommune = this.getOrCreateCommune(toCommune);
            const stmt = this.db.prepare('UPDATE profiles SET commune_id = ?, name = ? WHERE id = ?');
            const result = stmt.run(targetCommune.id, finalProfileName, profile.id);
            if (result.changes === 0) { throw new Error('Failed to move profile');}
        });
        moveTxn();
        return true;
    }

    trimDataObject(data) {
        if (typeof data !== 'object' || data === null) return data;
        const trimmed = {};
        Object.keys(data).forEach(key => {
            const value = data[key];
            if (typeof value === 'string') {
                trimmed[key] = value.trim();
            } else if (typeof value === 'object' && value !== null) {
                trimmed[key] = this.trimDataObject(value);
            } else {
                trimmed[key] = value;
            }
        });
        return trimmed;
    }

    saveDataGroup(communeName, profileName, groupKey, groupType, data, shouldUpdateLastUsed = true) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) { throw new Error(`Profile not found: ${communeName} / ${profileName}`);}
        const trimmedData = this.trimDataObject(data);
        const dataJson = typeof trimmedData === 'string' ? trimmedData : JSON.stringify(trimmedData);
        const dataNor = extractNormalizedField(trimmedData, 'Name');

        const checkStmt = this.getStatement(`
            SELECT id FROM data_groups
            WHERE profile_id = ? AND group_key = ?
        `);
        const existing = checkStmt.get(profile.id, groupKey);

        if (existing) {
            const updateStmt = this.getStatement(`
                UPDATE data_groups
                SET data = ?, group_type = ?, data_nor = ?
                WHERE id = ?
            `);
            updateStmt.run(dataJson, groupType, dataNor, existing.id);
        } else {
            const insertStmt = this.getStatement(`
                INSERT INTO data_groups (profile_id, group_key, group_type, data, data_nor)
                VALUES (?, ?, ?, ?, ?)
            `);
            insertStmt.run(profile.id, groupKey, groupType, dataJson, dataNor);
        }
        if (shouldUpdateLastUsed) {this.updateProfileLastUsed(profile.id);}
    }

    batchSaveDataGroups(communeName, profileName, groupsMap) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) { throw new Error(`Profile not found: ${communeName} / ${profileName}`);}
        const txn = this.db.transaction(() => {
            const checkStmt = this.db.prepare('SELECT id, data FROM data_groups WHERE profile_id = ? AND group_key = ?');
            const updateStmt = this.db.prepare('UPDATE data_groups SET data = ?, group_type = ?, data_nor = ? WHERE id = ?');
            const insertStmt = this.db.prepare('INSERT INTO data_groups (profile_id, group_key, group_type, data, data_nor) VALUES (?, ?, ?, ?, ?)');
            for (const [groupKey, groupData] of Object.entries(groupsMap)) {
                const groupType = groupKey.match(/^([A-Z0-9]+)/)?.[1] || groupKey;
                const trimmedData = this.trimDataObject(groupData);
                const dataJson = typeof trimmedData === 'string' ? trimmedData : JSON.stringify(trimmedData);
                const dataNor = extractNormalizedField(trimmedData, 'Name');
                const existing = checkStmt.get(profile.id, groupKey);
                if (existing) {
                    updateStmt.run(dataJson, groupType, dataNor, existing.id);
                } else {
                    insertStmt.run(profile.id, groupKey, groupType, dataJson, dataNor);
                }
            }
            this.updateProfileLastUsed(profile.id);
        });
        txn();
    }

    deleteDataGroup(communeName, profileName, groupKey) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) { throw new Error(`Profile not found: ${communeName} / ${profileName}`);}
        const sourceMarker = JSON.stringify({ fromProfile: { commune: communeName, profile: profileName }, sourceGroup: groupKey });
        const searchPattern = `%${sourceMarker.replace(/"/g, '\\"')}%`;
        const findDerivedStmt = this.db.prepare(`
            SELECT dg.id, dg.profile_id, dg.group_key, dg.data, p.name as profile_name, c.name as commune_name
            FROM data_groups dg
            JOIN profiles p ON dg.profile_id = p.id
            JOIN communes c ON p.commune_id = c.id
            WHERE dg.data LIKE ?
        `);

        const allDataGroups = findDerivedStmt.all(searchPattern);
        const derivedGroups = allDataGroups.filter(row => {
            try {
                const data = JSON.parse(row.data);
                return data && data.fromProfile && data.sourceGroup === groupKey;
            } catch (e) { return false; }
        });
        
        const deleteStmt = this.db.prepare('DELETE FROM data_groups WHERE id = ?');
        let cascadeDeleted = 0;
        if (derivedGroups.length > 0) {
            const cascadeDeleteTxn = this.db.transaction((groups) => {
                for (const derived of groups) {
                    const result = deleteStmt.run(derived.id);
                    if (result.changes > 0) { cascadeDeleted++; }
                }
            });
            cascadeDeleteTxn(derivedGroups);
        }

        const stmt = this.db.prepare(`
            DELETE FROM data_groups 
            WHERE profile_id = ? AND group_key = ?
        `);
        const result = stmt.run(profile.id, groupKey);
        if (result.changes > 0) {
            this.updateProfileLastUsed(profile.id);
            return { success: true, cascadeDeleted };
        }
        console.warn(`⚠️ Data group not found: ${groupKey}`);
        return { success: false, cascadeDeleted: 0 };
    }

    getDataGroup(communeName, profileName, groupKey) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) return null;
        const stmt = this.db.prepare(`
            SELECT * FROM data_groups 
            WHERE profile_id = ? AND group_key = ?
        `);
        const result = stmt.get(profile.id, groupKey);
        if (result) {result.data = JSON.parse(result.data);}
        return result;
    }

    getAllDataGroups(communeName, profileName) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) return [];
        const stmt = this.db.prepare(`
            SELECT * FROM data_groups
            WHERE profile_id = ?
            ORDER BY group_key ASC
        `);
        const results = stmt.all(profile.id);
        return results.map(row => ({...row, data: JSON.parse(row.data)}));
    }

    getDataGroupsByProfileIds(profileIds) {
        if (!profileIds || profileIds.length === 0) return new Map();
        const placeholders = profileIds.map(() => '?').join(',');
        const stmt = this.db.prepare(`
            SELECT dg.*, p.name AS profile_name, c.name AS commune_name
            FROM data_groups dg
            JOIN profiles p ON dg.profile_id = p.id
            JOIN communes c ON p.commune_id = c.id
            WHERE dg.profile_id IN (${placeholders})
            ORDER BY dg.profile_id, dg.group_key ASC
        `);
        const rows = stmt.all(...profileIds);
        const map = new Map();
        for (const row of rows) {
            if (!map.has(row.profile_id)) map.set(row.profile_id, []);
            map.get(row.profile_id).push({...row, data: JSON.parse(row.data)});
        }
        return map;
    }

    getProfileData(communeName, profileName) {
        const dataGroups = this.getAllDataGroups(communeName, profileName);
        const result = {};
        dataGroups.forEach(group => { result[group.group_key] = group.data; });
        return result;
    }

    getAllProfileMetadata() {
        const stmt = this.db.prepare(`
            SELECT p.id as profileId, p.name as profileName, c.name as communeName, p.created_at, p.last_used
            FROM profiles p
            JOIN communes c ON p.commune_id = c.id
        `);
        const rows = stmt.all();
        const result = {};
        const now = Date.now();
        rows.forEach(row => {
            if (!result[row.communeName]) {result[row.communeName] = {};}
            result[row.communeName][row.profileName] = {
                id: row.profileId, createdAt: row.created_at, lastUsed: row.last_used, wordFiles: {}
            };
        });
        return result;
    }

    saveWordFileMapping(communeName, profileName, wordFile, placeholder, groupKey) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) { throw new Error(`Profile not found: ${communeName} / ${profileName}`);}
        const checkStmt = this.db.prepare(`
            SELECT id FROM word_files_mapping 
            WHERE profile_id = ? AND word_file = ? AND placeholder = ?
        `);
        const existing = checkStmt.get(profile.id, wordFile, placeholder);
        if (existing) {
            const updateStmt = this.db.prepare(`
                UPDATE word_files_mapping 
                SET group_key = ?
                WHERE id = ?
            `);
            updateStmt.run(groupKey, existing.id);
        } else {
            const insertStmt = this.db.prepare(`
                INSERT INTO word_files_mapping (profile_id, word_file, placeholder, group_key)
                VALUES (?, ?, ?, ?)
            `);
            insertStmt.run(profile.id, wordFile, placeholder, groupKey);
        }
    }

    getWordFileMappings(communeName, profileName) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) return {};
        const stmt = this.db.prepare(`
            SELECT word_file, placeholder, group_key
            FROM word_files_mapping
            WHERE profile_id = ?
            ORDER BY id ASC
        `);
        const results = stmt.all(profile.id);
        const mappings = {};
        results.forEach(row => {
            if (!mappings[row.word_file]) {mappings[row.word_file] = {};}
            mappings[row.word_file][row.placeholder] = row.group_key;
        });
        return mappings;
    }

    getWordFileMappingsWithId(communeName, profileName) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) return [];
        const stmt = this.db.prepare(`
            SELECT id, word_file, placeholder, group_key
            FROM word_files_mapping
            WHERE profile_id = ?
            ORDER BY id ASC
        `);
        return stmt.all(profile.id);
    }

    getWordFileMappingsByFile(communeName, profileName, wordFile) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) return [];
        const stmt = this.db.prepare(`
            SELECT id, word_file, placeholder, group_key
            FROM word_files_mapping
            WHERE profile_id = ? AND word_file = ?
            ORDER BY id ASC
        `);
        return stmt.all(profile.id, wordFile);
    }

    clearWordFileMappings(communeName, profileName) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) return false;
        const stmt = this.db.prepare('DELETE FROM word_files_mapping WHERE profile_id = ?');
        stmt.run(profile.id);
        return true;
    }

    syncWordFileMappings(communeName, profileName, wordFilesData) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) { throw new Error(`Profile not found: ${communeName} / ${profileName}`);}

        const selectStmt = this.getStatement(`
            SELECT id, placeholder, group_key
            FROM word_files_mapping
            WHERE profile_id = ? AND word_file = ?
        `);
        const insertStmt = this.getStatement(`
            INSERT INTO word_files_mapping (profile_id, word_file, placeholder, group_key)
            VALUES (?, ?, ?, ?)
        `);
        const updateStmt = this.getStatement(`
            UPDATE word_files_mapping
            SET group_key = ?
            WHERE id = ?
        `);
        const deleteStmt = this.getStatement(`
            DELETE FROM word_files_mapping
            WHERE id = ?
        `);

        const txn = this.db.transaction(() => {
            for (const [wordFile, placeholders] of Object.entries(wordFilesData || {})) {
                const existingRows = selectStmt.all(profile.id, wordFile);
                const existingByPlaceholder = new Map(existingRows.map(row => [row.placeholder, row]));
                const desiredEntries = Object.entries(placeholders || {});
                const desiredPlaceholders = new Set(desiredEntries.map(([placeholder]) => placeholder));

                for (const [placeholder, groupKey] of desiredEntries) {
                    const existing = existingByPlaceholder.get(placeholder);
                    if (existing) {
                        if (existing.group_key !== groupKey) {
                            updateStmt.run(groupKey, existing.id);
                        }
                    } else {
                        insertStmt.run(profile.id, wordFile, placeholder, groupKey);
                    }
                }

                for (const row of existingRows) {
                    if (!desiredPlaceholders.has(row.placeholder)) {
                        deleteStmt.run(row.id);
                    }
                }
            }
        });
        txn();
    }

    exportToJSON() {
        const communes = this.getAllCommunes();
        const allProfiles = [];
        const communeNameMap = new Map();

        communes.forEach(commune => {
            const profiles = this.getProfilesByCommune(commune.name);
            profiles.forEach(p => {
                allProfiles.push(p);
                communeNameMap.set(p.id, commune.name);
            });
        });

        const wordFilesMap = new Map();
        allProfiles.forEach(profile => {
            const commune = communeNameMap.get(profile.id);
            wordFilesMap.set(profile.id, this.getWordFileMappings(commune, profile.name));
        });

        const result = { theword_profiles: {}, theword_profiles_metadata: {} };
        allProfiles.forEach(profile => {
            const commune = communeNameMap.get(profile.id);
            if (!result.theword_profiles[commune]) {
                result.theword_profiles[commune] = {};
                result.theword_profiles_metadata[commune] = {};
            }

            result.theword_profiles[commune][profile.name] = {};
            result.theword_profiles_metadata[commune][profile.name] = {
                createdAt: profile.created_at,
                lastUsed: profile.last_used,
                wordFiles: wordFilesMap.get(profile.id) || []
            };
        });
        return result;
    }

    backup(backupPath) {
        if (!backupPath) {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            backupPath = this.dbPath.replace('.db', `_backup_${timestamp}.db`);
        }
        this.db.backup(backupPath);
        return backupPath;
    }

    resetAllSequences() {
        try {
            const stmt = this.db.prepare('DELETE FROM sqlite_sequence');
            stmt.run();
            return true;
        } catch (error) {
            console.error('❌ Error resetting sequences:', error);
            return false;
        }
    }

    getAllDataGroupCount() {
        try { return this.db.prepare('SELECT COUNT(*) as count FROM data_groups').get().count; }
        catch { return 0; }
    }

    getAllProfileCount() {
        try { return this.db.prepare('SELECT COUNT(*) as count FROM profiles').get().count; }
        catch { return 0; }
    }

    resetSequence(tableName) {
        try {
            const stmt = this.db.prepare('DELETE FROM sqlite_sequence WHERE name = ?');
            stmt.run(tableName);
            return true;
        } catch (error) {
            console.error(`❌ Error resetting sequence for ${tableName}:`, error);
            return false;
        }
    }

    clearAllData() {
        try {
            const txn = this.db.transaction(() => {
                this.db.prepare('DELETE FROM word_files_mapping').run();
                this.db.prepare('DELETE FROM data_groups').run();
                this.db.prepare('DELETE FROM profiles').run();
                this.db.prepare('DELETE FROM communes').run();
                this.db.prepare('DELETE FROM sqlite_sequence').run();
            });
            txn();
            return true;
        } catch (error) {
            console.error('❌ Error clearing all data:', error);
            return false;
        }
    }

    close() {
        if (!this.db) { return { success: true, message: 'Database already closed' };}

        try {
            // FIX: Cleanup statement cache to prevent memory leaks
            if (this.statementCache) {
                this.statementCache.clear();
                this.statementCache = null;
            }
            if (this.statementCacheOrder) {
                this.statementCacheOrder = [];
            }
            
            try {
                this.db.pragma('wal_checkpoint(TRUNCATE)');
            } catch (checkpointError) {
                console.warn('⚠️ WAL checkpoint warning:', checkpointError.message);
            }
            this.db.close();
            this.db = null;
            return { success: true, message: 'Database closed successfully' };
        } catch (error) {
            console.error('❌ Error closing database:', error);
            this.db = null;
            return { success: false, error: error.message };
        }
    }

    transaction(callback) {
        const txn = this.db.transaction(callback);
        return txn;
    }

    vacuumAndAnalyze() {
        try {
            this.db.exec('ANALYZE');
            this.db.exec('VACUUM');
            return true;
        } catch (error) {
            console.error('❌ Error running VACUUM/ANALYZE:', error);
            return false;
        }
    }

    exportProfileToDatabase(communeName, profileName) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) { throw new Error(`Profile not found: ${communeName} / ${profileName}`);}
        const tempDbPath = this.dbPath + '.export.' + Date.now() + '.db';
        const exportDb = new Database(tempDbPath);

        try {
            exportDb.exec(this.getSchemaSQL());
            const insertCommune = exportDb.prepare('INSERT INTO communes (name, created_at) VALUES (?, ?)');
            insertCommune.run(communeName, Date.now());
            const communeId = exportDb.prepare('SELECT last_insert_rowid()').pluck().get();
            const insertProfile = exportDb.prepare('INSERT INTO profiles (commune_id, name, created_at, last_used) VALUES (?, ?, ?, ?)');
            insertProfile.run(communeId, profileName, profile.created_at, profile.last_used);
            const profileId = exportDb.prepare('SELECT last_insert_rowid()').pluck().get();
            const dataGroups = this.db.prepare('SELECT * FROM data_groups WHERE profile_id = ?').all(profile.id);

            if (dataGroups.length > 0) {
                const insertDataGroup = exportDb.prepare('INSERT INTO data_groups (profile_id, group_key, group_type, data, data_nor) VALUES (?, ?, ?, ?, ?)');
                for (const group of dataGroups) {
                    insertDataGroup.run(
                        profileId,
                        group.group_key,
                        group.group_type,
                        group.data,
                        group.data_nor
                    );
                }
            }

            const mappings = this.db.prepare('SELECT * FROM word_files_mapping WHERE profile_id = ?').all(profile.id);
            if (mappings.length > 0) {
                const insertMapping = exportDb.prepare('INSERT INTO word_files_mapping (profile_id, word_file, placeholder, group_key) VALUES (?, ?, ?, ?)');
                for (const mapping of mappings) {
                    insertMapping.run(profileId, mapping.word_file, mapping.placeholder, mapping.group_key);
                }
            }
            exportDb.close();
            return tempDbPath;
        } catch (error) {
            try {
                exportDb.close();
            } catch (e) {}
            if (fs.existsSync(tempDbPath)) { fs.unlinkSync(tempDbPath);}
            throw error;
        }
    }

    searchDataByField(field, value, groupType, excludeCommune, excludeProfile, matchType = 'exact', limit = 30) {
        const originalValue = String(value).trim();
        if (!originalValue) { return []; }
        const queryNor = normalizeVietnamese(originalValue);

        // FIX: SQL Injection protection - Whitelist allowed field names
        const ALLOWED_FIELDS = ['Name', 'NamePG', 'GCN_so', 'S_vaoso', 'TDS', 'TBD', 'S', 'CCCD', 'Dchi_dat', 'Noi_tt'];
        const normalizedField = field === 'NamePG' ? 'NamePG'
            : field === 'GCN_so' ? 'GCN_so'
            : field === 'S_vaoso' ? 'S_vaoso'
            : field === 'TDS' ? 'TDS'
            : field === 'TBD' ? 'TBD'
            : field === 'S' ? 'S'
            : field;
        
        // Validate field name against whitelist
        if (!ALLOWED_FIELDS.includes(normalizedField)) {
            console.warn(`⚠️ Rejected potentially unsafe field name: ${field}`);
            return [];
        }

        const groupTypeList = [];
        if (!groupType || groupType === 'MEN') {
            groupTypeList.push('MEN1', 'MEN');
        }
        if (groupType === 'HOME') { 
            groupTypeList.push('HOME'); 
        }
        if (!groupType || groupType === 'INFO') { 
            groupTypeList.push('INFO'); 
        }
        
        let sqlConditions = '';
        let sqlParams = [];
        
        if (groupType === 'MEN' || !groupType) {
            sqlConditions += `(dg.group_type IN ('MEN', 'MEN1') OR dg.group_key LIKE 'MEN%')`;
        }
        
        if (groupType === 'INFO' || !groupType) {
            if (sqlConditions) sqlConditions += ' OR ';
            sqlConditions += `(dg.group_type = 'INFO' OR dg.group_key LIKE 'INFO%')`;
        }
        
        if (groupType === 'HOME') {
            if (sqlConditions) sqlConditions += ' OR ';
            sqlConditions += `dg.group_type = 'HOME'`;
        }
        
        if (sqlConditions) {
            sqlConditions = `(${sqlConditions})`;
        }
        const fuzzyName = field === 'Name' && matchType === 'fuzzy';

        if (fuzzyName) {
            sqlConditions += ` AND (lower(json_extract(dg.data, '$.${normalizedField}')) LIKE ? OR lower(dg.data_nor) LIKE ?)`;
            sqlParams.push(`%${originalValue.toLowerCase()}%`, `%${queryNor}%`);
        } else if (matchType === 'fuzzy') {
            sqlConditions += ` AND lower(json_extract(dg.data, '$.${normalizedField}')) LIKE ?`;
            sqlParams.push(`%${originalValue.toLowerCase()}%`);
        } else {
            sqlConditions += ` AND (lower(json_extract(dg.data, '$.${normalizedField}')) LIKE ? OR json_extract(dg.data, '$.${normalizedField}') = ?)`;
            sqlParams.push(`%${originalValue}%`, originalValue);
        }
        
        if (excludeCommune && excludeProfile) {
            sqlConditions += ` AND NOT (c.name = ? AND p.name = ?)`;
            sqlParams.push(String(excludeCommune), String(excludeProfile));
        }
        sqlParams.push(limit);

        const sql = `
            SELECT
                dg.profile_id, dg.group_key, dg.group_type, dg.data, dg.data_nor,
                p.name AS profile_name, c.name AS commune_name,
                json_extract(dg.data, '$.${normalizedField}') AS field_value,
                parent_dg.group_key AS parent_group_key,
                parent_dg.data AS parent_data
            FROM data_groups dg
            JOIN profiles p ON dg.profile_id = p.id
            JOIN communes c ON p.commune_id = c.id
            LEFT JOIN data_groups parent_dg ON parent_dg.profile_id = dg.profile_id
                AND parent_dg.data LIKE '%fromProfile%'
            WHERE ${sqlConditions}
            ORDER BY dg.id DESC
            LIMIT ?
        `;
        const rows = this.db.prepare(sql).all(...sqlParams);
        const sourceMap = new Map();
        for (const row of rows) {
            try {
                const data = JSON.parse(row.data);
                const fieldVal = row.field_value || '';
                let similarity = 0;
                if (matchType === 'fuzzy') {
                    const fieldLower = (fieldVal || '').toLowerCase();
                    const fieldNor = row.data_nor || '';
                    const searchLower = originalValue.toLowerCase();
                    if (fieldLower === searchLower) { similarity = 100; }
                    else if (fieldLower.includes(searchLower) || searchLower.includes(fieldLower)) { similarity = 80; }
                    else {
                        const searchWords = searchLower.split(/\s+/).filter(Boolean);
                        const fieldWords = fieldLower.split(/\s+/).filter(Boolean);
                        const matchCount = searchWords.filter(w => fieldWords.includes(w)).length;
                        similarity = Math.round((matchCount / Math.max(searchWords.length, fieldWords.length)) * 60);
                    }
                    if (similarity < 100 && fieldNor.includes(queryNor)) { similarity = Math.max(similarity, 85); }
                    if (fieldNor === queryNor) { similarity = 100; }
                } else {
                    if (fieldVal === originalValue) { similarity = 100; }
                    else if (fieldVal.includes(originalValue) || originalValue.includes(fieldVal)) { similarity = 80; }
                }
                if (similarity < 70) continue;
                const sourceKey = `${row.commune_name}|${row.profile_name}|${row.group_key}`;

                let fromProfile = null;
                let sourceGroup = null;
                if (row.parent_data) {
                    try {
                        const parentData = JSON.parse(row.parent_data);
                        fromProfile = parentData.fromProfile || null;
                        sourceGroup = parentData.sourceGroup || null;
                    } catch (e) {}
                }

                if (!sourceMap.has(sourceKey)) {
                    sourceMap.set(sourceKey, {
                        commune: row.commune_name, profile: row.profile_name,
                        groupKey: row.group_key, groupType: row.group_type,
                        data, similarity, matchField: normalizedField,
                        usedInProfiles: [],
                        fromProfile, sourceGroup
                    });
                }
                sourceMap.get(sourceKey).usedInProfiles.push(`${row.commune_name}/${row.profile_name}`);
            } catch (e) {}
        }
        return Array.from(sourceMap.values()).sort((a, b) => b.similarity - a.similarity);
    }

    findProfilesByFromRef(sourceCommune, sourceProfile, sourceGroup) {
        const results = [];
        if (!sourceCommune || !sourceProfile) {
            return results;
        }
        try {
            const rows = this.db.prepare(`
                SELECT dg.group_key, dg.data,
                       p.name AS profile_name, c.name AS commune_name
                FROM data_groups dg
                JOIN profiles p ON dg.profile_id = p.id
                JOIN communes c ON p.commune_id = c.id
                WHERE json_extract(dg.data, '$.fromProfile.commune') = ?
                  AND json_extract(dg.data, '$.fromProfile.profile') = ?
                  AND json_extract(dg.data, '$.sourceGroup') = ?
                LIMIT 50
            `).all(sourceCommune, sourceProfile, sourceGroup || '');
            for (const row of rows) {
                try {
                    const data = JSON.parse(row.data);
                    results.push({
                        commune: row.commune_name,
                        profile: row.profile_name,
                        groupKey: row.group_key,
                        data
                    });
                } catch (e) { console.error('❌ [DB] Parse error:', e.message); }
            }
        } catch (error) {
            console.error('❌ [DB] Error in findProfilesByFromRef:', error.message);
        }
        return results;
    }

    findProfilesReferencingResult(targetCommune, targetProfile) {
        const results = [];
        if (!targetCommune || !targetProfile) return results;
        try {
            const rows = this.db.prepare(`
                SELECT dg.group_key, dg.data,
                       p.name AS profile_name, c.name AS commune_name
                FROM data_groups dg
                JOIN profiles p ON dg.profile_id = p.id
                JOIN communes c ON p.commune_id = c.id
                WHERE json_extract(dg.data, '$.fromProfile.commune') = ?
                  AND json_extract(dg.data, '$.fromProfile.profile') = ?
                LIMIT 100
            `).all(targetCommune, targetProfile);
            for (const row of rows) {
                try {
                    const data = JSON.parse(row.data);
                    results.push({
                        commune: row.commune_name,
                        profile: row.profile_name,
                        groupKey: row.group_key,
                        sourceGroup: data.sourceGroup || null,
                        fromProfile: data.fromProfile || null
                    });
                } catch (e) {}
            }
        } catch (error) {
            console.error('❌ [DB] Error in findProfilesReferencingResult:', error.message);
        }
        return results;
    }

}
module.exports = TheWordDatabase;