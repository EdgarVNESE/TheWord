const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const { app } = require('electron');

class TheWordDatabase {
    constructor(dbPath = null) {
        if (!dbPath) {
            const userDataPath = app.getPath('userData');
            dbPath = path.join(userDataPath, 'storage.db');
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
            this.db.pragma('journal_mode = WAL');
            this.db.pragma('foreign_keys = ON');
            this.createTables();
        } catch (error) {
            console.error('❌ Error initializing database:', error);
            throw error;
        }
    }

    createTables() { this.db.exec(this.getSchemaSQL());}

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
                created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
                updated_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now') * 1000),
                FOREIGN KEY (profile_id) REFERENCES profiles(id) ON DELETE CASCADE,
                UNIQUE(profile_id, group_key)
            );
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
            CREATE INDEX IF NOT EXISTS idx_data_groups_profile ON data_groups(profile_id);
            CREATE INDEX IF NOT EXISTS idx_data_groups_type ON data_groups(group_type);
            CREATE INDEX IF NOT EXISTS idx_word_files_profile ON word_files_mapping(profile_id);
        `;
    }

    getOrCreateCommune(communeName) {
        const select = this.db.prepare('SELECT id FROM communes WHERE name = ?');
        let commune = select.get(communeName);
        if (!commune) {
            const insert = this.db.prepare('INSERT INTO communes (name) VALUES (?)');
            const result = insert.run(communeName);
            commune = { id: result.lastInsertRowid };
        }
        return commune;
    }
    
    getCommune(communeName) {
        const select = this.db.prepare('SELECT * FROM communes WHERE name = ?');
        return select.get(communeName);
    }

    getAllCommunes() {
        const stmt = this.db.prepare('SELECT * FROM communes ORDER BY name');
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

    updateProfileLastUsed(profileId, lastUsed = Date.now()) {
        const stmt = this.db.prepare('UPDATE profiles SET last_used = ? WHERE id = ?');
        stmt.run(lastUsed, profileId);
    }

    deleteProfile(communeName, profileName) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) return false;
        const deleteStmt = this.db.prepare('DELETE FROM profiles WHERE id = ?');
        deleteStmt.run(profile.id);
        this.reindexProfiles();
        return true;
    }
    
    deleteCommune(communeName) {
        const commune = this.getCommune(communeName);
        if (!commune) return false;
        const deleteStmt = this.db.prepare('DELETE FROM communes WHERE id = ?');
        deleteStmt.run(commune.id);
        this.reindexCommunes();
        this.reindexProfiles();
        return true;
    }
    
    reindexCommunes() {
        const remainingCommunes = this.db.prepare(`
            SELECT id, name, created_at 
            FROM communes 
            ORDER BY id ASC
        `).all();
        
        if (remainingCommunes.length > 0) {
            this.db.prepare('PRAGMA foreign_keys = OFF').run();
            remainingCommunes.forEach((c, index) => {
                const newId = index + 1;
                if (c.id !== newId) {
                    this.db.prepare('UPDATE communes SET id = ? WHERE id = ?').run(newId, c.id);
                    this.db.prepare('UPDATE profiles SET commune_id = ? WHERE commune_id = ?').run(newId, c.id);
                }
            });
            
            this.db.prepare('PRAGMA foreign_keys = ON').run();
            const maxCommuneId = remainingCommunes.length;
            this.db.prepare(`
                UPDATE sqlite_sequence 
                SET seq = ? 
                WHERE name = 'communes'
            `).run(maxCommuneId);
        } else {
            this.db.prepare(`
                UPDATE sqlite_sequence 
                SET seq = 0 
                WHERE name = 'communes'
            `).run();
        }
    }
    
    reindexProfiles() {
        const remainingProfiles = this.db.prepare(`
            SELECT id, name, commune_id FROM profiles 
            ORDER BY id ASC
        `).all();
        
        if (remainingProfiles.length > 0) {
            this.db.prepare('PRAGMA foreign_keys = OFF').run();
            remainingProfiles.forEach((p, index) => {
                const newId = index + 1;
                if (p.id !== newId) {
                    this.db.prepare('UPDATE profiles SET id = ? WHERE id = ?').run(newId, p.id);
                    this.db.prepare('UPDATE data_groups SET profile_id = ? WHERE profile_id = ?').run(newId, p.id);
                    this.db.prepare('UPDATE word_files_mapping SET profile_id = ? WHERE profile_id = ?').run(newId, p.id);
                }
            });
            this.db.prepare('PRAGMA foreign_keys = ON').run();
            const maxProfileId = remainingProfiles.length;
            this.db.prepare(`
                UPDATE sqlite_sequence 
                SET seq = ? 
                WHERE name = 'profiles'
            `).run(maxProfileId);
        } else {
            this.db.prepare(`
                UPDATE sqlite_sequence 
                SET seq = 0 
                WHERE name = 'profiles'
            `).run();
        }
        this.reindexDataGroups();
    }
    
    reindexDataGroups() {
        const remainingDataGroups = this.db.prepare(`
            SELECT id, profile_id, group_key, group_type, data, created_at, updated_at 
            FROM data_groups 
            ORDER BY id ASC
        `).all();
        
        if (remainingDataGroups.length > 0) {
            const reindex = this.db.transaction(() => {
                this.db.prepare('PRAGMA foreign_keys = OFF').run();
                remainingDataGroups.forEach((dg, index) => {
                    const newId = index + 1;
                    if (dg.id !== newId) {
                        this.db.prepare('UPDATE data_groups SET id = ? WHERE id = ?').run(newId, dg.id);
                    }
                });
                this.db.prepare('PRAGMA foreign_keys = ON').run();
                const maxDataGroupId = remainingDataGroups.length;
                this.db.prepare(`
                    UPDATE sqlite_sequence 
                    SET seq = ? 
                    WHERE name = 'data_groups'
                `).run(maxDataGroupId);
            });
            
            reindex();
        } else {
            this.db.prepare(`
                UPDATE sqlite_sequence 
                SET seq = 0 
                WHERE name = 'data_groups'
            `).run();
        }
    }
    
    reindexWordFilesMapping() {
        const remainingMappings = this.db.prepare(`
            SELECT id, profile_id, word_file, placeholder, group_key 
            FROM word_files_mapping 
            ORDER BY id ASC
        `).all();
        
        if (remainingMappings.length > 0) {
            this.db.prepare('PRAGMA foreign_keys = OFF').run();
            remainingMappings.forEach((m, index) => {
                const newId = index + 1;
                if (m.id !== newId) {
                    this.db.prepare('UPDATE word_files_mapping SET id = ? WHERE id = ?').run(newId, m.id);
                }
            });
            this.db.prepare('PRAGMA foreign_keys = ON').run();
            const maxMappingId = remainingMappings.length;
            this.db.prepare(`
                UPDATE sqlite_sequence 
                SET seq = ? 
                WHERE name = 'word_files_mapping'
            `).run(maxMappingId);
        } else {
            this.db.prepare(`
                UPDATE sqlite_sequence 
                SET seq = 0 
                WHERE name = 'word_files_mapping'
            `).run();
        }
    }

    renameProfile(communeName, oldProfileName, newProfileName) {
        const profile = this.getProfile(communeName, oldProfileName);
        if (!profile) {throw new Error(`Profile not found: ${communeName} / ${oldProfileName}`);}
        const existingProfile = this.getProfile(communeName, newProfileName);
        if (existingProfile) {throw new Error(`Profile already exists: ${communeName} / ${newProfileName}`);}
        const stmt = this.db.prepare('UPDATE profiles SET name = ? WHERE id = ?');
        const result = stmt.run(newProfileName, profile.id);
        if (result.changes > 0) {return true;}
        return false;
    }

    moveProfile(fromCommune, profileName, toCommune, newProfileName = null) {
        const profile = this.getProfile(fromCommune, profileName);
        if (!profile) {throw new Error(`Profile not found: ${fromCommune} / ${profileName}`);}
        const targetCommune = this.getOrCreateCommune(toCommune);
        const finalProfileName = newProfileName || profileName;
        const existingProfile = this.getProfile(toCommune, finalProfileName);
        if (existingProfile) {throw new Error(`Profile already exists in target commune: ${toCommune} / ${finalProfileName}`);}
        const stmt = this.db.prepare('UPDATE profiles SET commune_id = ?, name = ? WHERE id = ?');
        const result = stmt.run(targetCommune.id, finalProfileName, profile.id);
        if (result.changes > 0) {return true;}
        return false;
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
        if (!profile) {throw new Error(`Profile not found: ${communeName} / ${profileName}`);}
        const trimmedData = this.trimDataObject(data);
        const dataJson = typeof trimmedData === 'string' ? trimmedData : JSON.stringify(trimmedData);
        const now = Date.now();
        const checkStmt = this.db.prepare(`
            SELECT id FROM data_groups 
            WHERE profile_id = ? AND group_key = ?
        `);
        const existing = checkStmt.get(profile.id, groupKey);
        if (existing) {
            const updateStmt = this.db.prepare(`
                UPDATE data_groups 
                SET data = ?, group_type = ?, updated_at = ?
                WHERE id = ?
            `);
            updateStmt.run(dataJson, groupType, now, existing.id);
        } else {
            const insertStmt = this.db.prepare(`
                INSERT INTO data_groups (profile_id, group_key, group_type, data, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?)
            `);
            insertStmt.run(profile.id, groupKey, groupType, dataJson, now, now);
        }
        if (shouldUpdateLastUsed) {this.updateProfileLastUsed(profile.id);}
    }

    deleteDataGroup(communeName, profileName, groupKey) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) {
            throw new Error(`Profile not found: ${communeName} / ${profileName}`);
        }
        const stmt = this.db.prepare(`
            DELETE FROM data_groups 
            WHERE profile_id = ? AND group_key = ?
        `);
        const result = stmt.run(profile.id, groupKey);
        if (result.changes > 0) {
            this.updateProfileLastUsed(profile.id);
            this.reindexDataGroups();
            return true;
        }
        console.warn(`⚠️ Data group not found: ${groupKey}`);
        return false;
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
            ORDER BY created_at ASC, group_key ASC
        `);
        const results = stmt.all(profile.id);
        return results.map(row => ({
            ...row,
            data: JSON.parse(row.data)
        }));
    }

    saveWordFileMapping(communeName, profileName, wordFile, placeholder, groupKey) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) {throw new Error(`Profile not found: ${communeName} / ${profileName}`);}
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
        if (!profile) {throw new Error(`Profile not found: ${communeName} / ${profileName}`);}

        const existingStmt = this.db.prepare(`
            SELECT id, word_file, placeholder, group_key
            FROM word_files_mapping
            WHERE profile_id = ?
        `);
        const existingMappings = existingStmt.all(profile.id);

        const existingMap = new Map();
        existingMappings.forEach(row => {
            const key = `${row.word_file}|${row.placeholder}`;
            existingMap.set(key, { id: row.id, group_key: row.group_key });
        });

        const newMappingsSet = new Set();
        const updateStmt = this.db.prepare(`
            UPDATE word_files_mapping 
            SET group_key = ?
            WHERE id = ?
        `);
        const insertStmt = this.db.prepare(`
            INSERT INTO word_files_mapping (profile_id, word_file, placeholder, group_key)
            VALUES (?, ?, ?, ?)
        `);

        for (const [wordFile, placeholders] of Object.entries(wordFilesData)) {
            for (const [placeholder, groupKey] of Object.entries(placeholders)) {
                const key = `${wordFile}|${placeholder}`;
                newMappingsSet.add(key);
                const existing = existingMap.get(key);
                if (existing) {
                    if (existing.group_key !== groupKey) {updateStmt.run(groupKey, existing.id);}
                } else {
                    insertStmt.run(profile.id, wordFile, placeholder, groupKey);
                }
            }
        }

        const deleteStmt = this.db.prepare('DELETE FROM word_files_mapping WHERE id = ?');
        existingMappings.forEach(row => {
            const key = `${row.word_file}|${row.placeholder}`;
            if (!newMappingsSet.has(key)) {
                deleteStmt.run(row.id);
            }
        });
    }

    optimizeWordFileMappingIds() {
        return this.optimizeWordFileMappingIdsWithRetry();
    }

    optimizeWordFileMappingIdsWithRetry(retryCount = 0, maxRetries = 2) {
        const timeoutMs = 10000; // 10 seconds timeout
        
        try {
            // Create timeout promise
            const timeoutPromise = new Promise((_, reject) => 
                setTimeout(() => reject(new Error('Database operation timeout after 10 seconds')), timeoutMs)
            );
            
            // Create optimize promise
            const optimizePromise = new Promise((resolve, reject) => {
                try {
                    const getAllStmt = this.db.prepare(`
                        SELECT id, profile_id, word_file, placeholder, group_key
                        FROM word_files_mapping
                        ORDER BY id ASC
                    `);
                    const allMappings = getAllStmt.all();
                    
                    if (allMappings.length === 0) { 
                        resolve({ success: true, message: 'No mappings to optimize', count: 0 });
                        return;
                    }
                    
                    const txn = this.db.transaction(() => {
                        this.db.prepare('DELETE FROM word_files_mapping').run();
                        this.db.prepare('DELETE FROM sqlite_sequence WHERE name = ?').run('word_files_mapping');
                        const insertStmt = this.db.prepare(`
                            INSERT INTO word_files_mapping (profile_id, word_file, placeholder, group_key)
                            VALUES (?, ?, ?, ?)
                        `);
                        
                        allMappings.forEach(mapping => { 
                            insertStmt.run(mapping.profile_id, mapping.word_file, mapping.placeholder, mapping.group_key);
                        });
                    });
                    
                    txn();
                    
                    resolve({ 
                        success: true, 
                        message: `Optimized ${allMappings.length} mappings, IDs now start from 1`,
                        count: allMappings.length
                    });
                } catch (error) {
                    reject(error);
                }
            });
            
            // Race between optimize and timeout
            return Promise.race([optimizePromise, timeoutPromise])
                .catch(error => {
                    console.warn(`⚠️ Optimize attempt ${retryCount + 1} failed:`, error.message);
                    
                    if (retryCount < maxRetries) {
                        const retryDelay = 2000 * (retryCount + 1); // 2s, 4s, 6s...
                        console.log(`🔄 Retrying optimize in ${retryDelay/1000}s... (${retryCount + 1}/${maxRetries})`);
                        
                        return new Promise((resolve) => {
                            setTimeout(() => {
                                resolve(this.optimizeWordFileMappingIdsWithRetry(retryCount + 1, maxRetries));
                            }, retryDelay);
                        });
                    } else {
                        console.error('❌ Failed to optimize word file mappings after', maxRetries + 1, 'attempts');
                        return { 
                            success: false, 
                            error: `Failed after ${maxRetries + 1} attempts: ${error.message}`,
                            lastError: error.message
                        };
                    }
                });
                
        } catch (error) {
            console.error('❌ Error in optimize retry logic:', error);
            return { success: false, error: error.message };
        }
    }

    exportToJSON() {
        const communes = this.getAllCommunes();
        const result = {
            theword_profiles: {},
            theword_profiles_metadata: {}
        };
        communes.forEach(commune => {
            const profiles = this.getProfilesByCommune(commune.name);
            result.theword_profiles[commune.name] = {};
            result.theword_profiles_metadata[commune.name] = {};
            profiles.forEach(profile => {
                const dataGroups = this.getAllDataGroups(commune.name, profile.name);
                const profileData = {};
                dataGroups.forEach(group => {profileData[group.group_key] = group.data;});
                result.theword_profiles[commune.name][profile.name] = profileData;
                const wordFiles = this.getWordFileMappings(commune.name, profile.name);
                result.theword_profiles_metadata[commune.name][profile.name] = {
                    createdAt: profile.created_at,
                    lastUsed: profile.last_used,
                    wordFiles: wordFiles
                };
            });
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
        if (this.db) {this.db.close();}
    }

    transaction(callback) {
        const txn = this.db.transaction(callback);
        return txn;
    }

    exportProfileToDatabase(communeName, profileName) {
        const profile = this.getProfile(communeName, profileName);
        if (!profile) {
            throw new Error(`Profile not found: ${communeName} / ${profileName}`);
        }

        const tempDbPath = this.dbPath + '.export.' + Date.now() + '.db';
        const exportDb = new Database(tempDbPath);

        try {
            exportDb.exec(this.getSchemaSQL());
            const insertCommune = exportDb.prepare('INSERT INTO communes (name, created_at) VALUES (?, ?)');
            insertCommune.run(communeName, Date.now());
            const communeId = exportDb.prepare('SELECT last_insert_rowid()').pluck().get();
            const insertProfile = exportDb.prepare(
                'INSERT INTO profiles (commune_id, name, created_at, last_used) VALUES (?, ?, ?, ?)'
            );
            insertProfile.run(communeId, profileName, profile.created_at, profile.last_used);
            const profileId = exportDb.prepare('SELECT last_insert_rowid()').pluck().get();
            const dataGroups = this.db.prepare(
                'SELECT * FROM data_groups WHERE profile_id = ?'
            ).all(profile.id);

            if (dataGroups.length > 0) {
                const insertDataGroup = exportDb.prepare(
                    'INSERT INTO data_groups (profile_id, group_key, group_type, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)'
                );

                for (const group of dataGroups) {
                    insertDataGroup.run(
                        profileId,
                        group.group_key,
                        group.group_type,
                        group.data,
                        group.created_at,
                        group.updated_at
                    );
                }
            }

            const mappings = this.db.prepare(
                'SELECT * FROM word_files_mapping WHERE profile_id = ?'
            ).all(profile.id);

            if (mappings.length > 0) {
                const insertMapping = exportDb.prepare(
                    'INSERT INTO word_files_mapping (profile_id, word_file, placeholder, group_key) VALUES (?, ?, ?, ?)'
                );

                for (const mapping of mappings) {
                    insertMapping.run(profileId, mapping.word_file, mapping.placeholder, mapping.group_key);
                }
            }

            exportDb.close();
            return tempDbPath;
        } catch (error) {
            try {
                exportDb.close();
            } catch (e) {
            }
            if (fs.existsSync(tempDbPath)) {
                fs.unlinkSync(tempDbPath);
            }
            throw error;
        }
    }
}

module.exports = TheWordDatabase;
