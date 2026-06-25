const TheWordDatabase = require('./database');
class StorageAdapter {
    constructor(dbPath = null) {
        this.db = null;
        try {
            this.db = new TheWordDatabase(dbPath);
        } catch (error) {
            console.error('❌ Failed to initialize SQLite:', error);
            throw error;
        }
    }

    async read() {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            // Return empty structure — profiles are loaded via IPC directly from SQLite tables,
            // not from a large JSON blob. This avoids parsing 50k+ rows on every startup.
            return { success: true, data: { theword_profiles: {}, theword_profiles_metadata: {} } };
        } catch (error) {
            console.error('❌ Error reading storage:', error);
            return { success: false, error: error.message, data: {} };
        }
    }

    async write(data) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const profiles = data.theword_profiles || {};
            const metadata = data.theword_profiles_metadata || {};
            const txn = this.db.transaction(() => {
                for (const [communeName, communeProfiles] of Object.entries(profiles)) {
                    if (!communeProfiles) continue;
                    for (const [profileName, profileData] of Object.entries(communeProfiles)) {
                        let profile = this.db.getProfile(communeName, profileName);
                        const profileMetadata = metadata[communeName]?.[profileName] || {};
                        const createdAt = profileMetadata.createdAt || Date.now();
                        const lastUsed = profileMetadata.lastUsed || 0;
                        if (!profile) {this.db.createProfile(communeName, profileName, createdAt, lastUsed);}
                        // Only write data groups if non-empty (skip bulk JSON writes)
                        if (!profileData) continue;
                        const nonEmptyGroups = Object.entries(profileData).filter(([, v]) => v && Object.keys(v).length > 0);
                        for (const [groupKey, groupData] of nonEmptyGroups) {
                            const groupType = this.extractGroupType(groupKey);
                            this.db.saveDataGroup(communeName, profileName, groupKey, groupType, groupData, false);
                        }
                        const wordFiles = profileMetadata.wordFiles || {};
                        this.db.syncWordFileMappings(communeName, profileName, wordFiles);
                    }
                }
            });
            txn();
            return { success: true };
        } catch (error) {
            console.error('❌ Error writing storage:', error);
            return { success: false, error: error.message };
        }
    }

    async readProfile(communeName, profileName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const profile = this.db.getProfile(communeName, profileName);
            if (!profile) { return { success: false, error: 'Profile not found', data: null };}
            const dataGroups = this.db.getAllDataGroups(communeName, profileName);
            const wordFiles = this.db.getWordFileMappings(communeName, profileName);
            const profileData = {};
            dataGroups.forEach(group => { profileData[group.group_key] = group.data;});
            return {
                success: true,
                data: {
                    profile: profileData,
                    metadata: {
                        createdAt: profile.created_at,
                        lastUsed: profile.last_used,
                        wordFiles: wordFiles
                    }
                }
            };
        } catch (error) {
            console.error('❌ Error reading profile:', error);
            return { success: false, error: error.message, data: null };
        }
    }

    async writeProfile(communeName, profileName, profileData, metadata) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const txn = this.db.transaction(() => {
                let profile = this.db.getProfile(communeName, profileName);
                const createdAt = metadata?.createdAt || Date.now();
                const lastUsed = metadata?.lastUsed || 0;
                if (!profile) {this.db.createProfile(communeName, profileName, createdAt, lastUsed);}
                for (const [groupKey, groupData] of Object.entries(profileData)) {
                    const groupType = this.extractGroupType(groupKey);
                    this.db.saveDataGroup(communeName, profileName, groupKey, groupType, groupData, false);
                }
                if (metadata?.wordFiles) { this.db.syncWordFileMappings(communeName, profileName, metadata.wordFiles);}
            });
            txn();
            return { success: true };
        } catch (error) {
            console.error('❌ Error writing profile:', error);
            return { success: false, error: error.message };
        }
    }

    async deleteProfile(communeName, profileName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const result = this.db.deleteProfile(communeName, profileName);
            return { success: result };
        } catch (error) {
            console.error('❌ Error deleting profile:', error);
            return { success: false, error: error.message };
        }
    }

    async renameProfile(communeName, oldProfileName, newProfileName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const result = this.db.renameProfile(communeName, oldProfileName, newProfileName);
            return { success: result };
        } catch (error) {
            console.error('❌ Error renaming profile:', error);
            return { success: false, error: error.message };
        }
    }

    async moveProfile(fromCommune, profileName, toCommune, newProfileName = null) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const result = this.db.moveProfile(fromCommune, profileName, toCommune, newProfileName);
            return { success: result };
        } catch (error) {
            console.error('❌ Error moving profile:', error);
            return { success: false, error: error.message };
        }
    }

    async deleteDataGroup(communeName, profileName, groupKey) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const result = this.db.deleteDataGroup(communeName, profileName, groupKey);
            if (result && result.success) {
                return { success: true, cascadeDeleted: result.cascadeDeleted || 0 };
            }
            return { success: false };
        } catch (error) {
            console.error('❌ Error deleting data group:', error);
            return { success: false, error: error.message };
        }
    }

    async getCommunes() {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const communes = this.db.getAllCommunes();
            return { success: true, data: communes };
        } catch (error) {
            console.error('❌ Error getting communes:', error);
            return { success: false, error: error.message, data: [] };
        }
    }

    async getProfiles(communeName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const profiles = this.db.getProfilesByCommune(communeName);
            return { success: true, data: profiles };
        } catch (error) {
            console.error('❌ Error getting profiles:', error);
            return { success: false, error: error.message, data: [] };
        }
    }

    async backup(backupPath = null) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const path = this.db.backup(backupPath);
            return { success: true, path: path };
        } catch (error) {
            console.error('❌ Error backing up database:', error);
            return { success: false, error: error.message };
        }
    }

    async close() {
        if (!this.db) {
            return;
        }

        try {
            const closeResult = this.db.close();
            if (closeResult && typeof closeResult.then === 'function') {
                await closeResult;
            }
        } catch (error) {
            console.error('❌ Error closing database:', error);
            throw error;
        }
    }

    extractGroupType(groupKey) {
        const match = groupKey.match(/^([A-Z0-9]+)_/);
        return match ? match[1] : groupKey;
    }

    async getAllProfilesStructured() {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            // Fetch communes and all profiles in ONE query, without loading data_groups
            const rows = this.db.db.prepare(`
                SELECT
                    c.name as commune_name,
                    p.id as profile_id,
                    p.name as profile_name
                FROM profiles p
                JOIN communes c ON p.commune_id = c.id
                ORDER BY c.name, p.last_used DESC
            `).all();

            // Build a map: commune -> profile list
            const communeMap = {};
            for (const row of rows) {
                if (!communeMap[row.commune_name]) { communeMap[row.commune_name] = {}; }
                // Data groups are loaded lazily when accessed, not upfront
                communeMap[row.commune_name][row.profile_name] = null; // placeholder
            }
            return communeMap;
        } catch (error) {
            console.error('❌ Error getting all profiles structured:', error);
            throw error;
        }
    }

    async getProfileData(communeName, profileName) {
        try {
            if (!this.db) {throw new Error('Database not initialized');}
            const profile = this.db.getProfile(communeName, profileName);
            if (!profile) {return {};}
            const dataGroups = this.db.getAllDataGroups(communeName, profileName);
            const profileData = {};
            dataGroups.forEach(group => { profileData[group.group_key] = group.data;});
            return profileData;
        } catch (error) {
            console.error('❌ Error getting profile data:', error);
            return {};
        }
    }

    async getAllCommunes() {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const communes = this.db.getAllCommunes();
            return communes.map(c => c.name);
        } catch (error) {
            console.error('❌ Error getting all communes:', error);
            return [];
        }
    }

    async deleteCommune(communeName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const result = this.db.deleteCommune(communeName);
            return result;
        } catch (error) {
            console.error('❌ Error deleting commune:', error);
            throw error;
        }
    }

    async getCommuneProfiles(communeName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            // Single query - no N+1, data_groups loaded lazily on demand
            const rows = this.db.db.prepare(`
                SELECT
                    p.id as profile_id,
                    p.name as profile_name,
                    p.created_at,
                    p.last_used
                FROM profiles p
                JOIN communes c ON p.commune_id = c.id
                WHERE c.name = ?
                ORDER BY p.last_used DESC
            `).all(communeName);

            const result = {};
            for (const row of rows) {
                result[row.profile_name] = null; // placeholder, data loaded lazily
            }
            return result;
        } catch (error) {
            console.error('❌ Error getting commune profiles:', error);
            return {};
        }
    }

    async getAllProfileMetadata() {
        try {
            if (!this.db) {throw new Error('Database not initialized');}
            // Single query with LEFT JOIN for all metadata + word file count (no N+1)
            const rows = this.db.db.prepare(`
                SELECT
                    c.name as commune_name,
                    p.name as profile_name,
                    p.id as profile_id,
                    p.created_at,
                    p.last_used,
                    wf.word_file_count
                FROM profiles p
                JOIN communes c ON p.commune_id = c.id
                LEFT JOIN (
                    SELECT profile_id, COUNT(DISTINCT word_file) as word_file_count
                    FROM word_files_mapping
                    GROUP BY profile_id
                ) wf ON wf.profile_id = p.id
                ORDER BY c.name, p.last_used DESC
            `).all();

            const metadata = {};
            for (const row of rows) {
                if (!metadata[row.commune_name]) { metadata[row.commune_name] = {}; }
                metadata[row.commune_name][row.profile_name] = {
                    createdAt: row.created_at,
                    lastUsed: row.last_used,
                    wordFiles: {}  // Loaded on demand when profile is opened
                };
            }
            return metadata;
        } catch (error) {
            console.error('❌ Error getting all profile metadata:', error);
            return {};
        }
    }

    async createProfile(communeName, profileName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const existing = this.db.getProfile(communeName, profileName);
            if (existing) { return { success: false, error: 'Profile already exists' };}
            this.db.createProfile(communeName, profileName);
            return { success: true };
        } catch (error) {
            console.error('❌ Error creating profile:', error);
            return { success: false, error: error.message };
        }
    }

    async updateProfileLastUsed(communeName, profileName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const profile = this.db.getProfile(communeName, profileName);
            if (!profile) { return { success: false, error: 'Profile not found' };}
            this.db.updateProfileLastUsed(profile.id, Date.now());
            return { success: true };
        } catch (error) {
            console.error('❌ Error updating profile lastUsed:', error);
            return { success: false, error: error.message };
        }
    }

    async profileExists(communeName, profileName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const profile = this.db.getProfile(communeName, profileName);
            return profile !== null && profile !== undefined;
        } catch (error) {
            console.error('❌ Error checking profile exists:', error);
            return false;
        }
    }

    async getWordFileMappingsWithId(communeName, profileName) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const mappings = this.db.getWordFileMappingsWithId(communeName, profileName);
            return { success: true, data: mappings };
        } catch (error) {
            console.error('❌ Error getting word file mappings with ID:', error);
            return { success: false, error: error.message, data: [] };
        }
    }

    async getWordFileMappingsByFile(communeName, profileName, wordFile) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const mappings = this.db.getWordFileMappingsByFile(communeName, profileName, wordFile);
            return { success: true, data: mappings };
        } catch (error) {
            console.error('❌ Error getting word file mappings by file:', error);
            return { success: false, error: error.message, data: [] };
        }
    }

    async syncWordFileMappings(communeName, profileName, wordFiles = {}) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            this.db.syncWordFileMappings(communeName, profileName, wordFiles || {});
            return { success: true };
        } catch (error) {
            console.error('❌ Error syncing word file mappings:', error);
            return { success: false, error: error.message };
        }
    }

    async optimizeWordFileMappingIds() {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            const result = this.db.optimizeWordFileMappingIds();
            return result;
        } catch (error) {
            console.error('❌ Error optimizing word file mapping IDs:', error);
            return { success: false, error: error.message };
        }
    }

    searchDataByField(field, value, groupType, excludeProfileId, matchType, limit) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            return this.db.searchDataByField(field, value, groupType, excludeProfileId, matchType, limit);
        } catch (error) {
            console.error('❌ Error in searchDataByField:', error);
            return [];
        }
    }

    findProfilesByFromRef(sourceCommune, sourceProfile, sourceGroup) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            return this.db.findProfilesByFromRef(sourceCommune, sourceProfile, sourceGroup);
        } catch (error) {
            console.error('❌ Error in findProfilesByFromRef:', error);
            return [];
        }
    }

    findProfilesReferencingResult(targetCommune, targetProfile) {
        try {
            if (!this.db) { throw new Error('Database not initialized');}
            return this.db.findProfilesReferencingResult(targetCommune, targetProfile);
        } catch (error) {
            console.error('❌ Error in findProfilesReferencingResult:', error);
            return [];
        }
    }
}
module.exports = StorageAdapter;