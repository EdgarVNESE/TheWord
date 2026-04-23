const TheWordDatabase = require('./database');
class StorageAdapter {
    constructor(dbPath = null) {
        this.db = null;
        
        try {
            this.db = new TheWordDatabase(dbPath);
            console.log('✅ Using SQLite storage');
        } catch (error) {
            console.error('❌ Failed to initialize SQLite:', error);
            throw error;
        }
    }

    async read() {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }
            
            const data = this.db.exportToJSON();
            return { success: true, data: data };
        } catch (error) {
            console.error('❌ Error reading storage:', error);
            return { success: false, error: error.message, data: {} };
        }
    }

    async write(data) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const profiles = data.theword_profiles || {};
            const metadata = data.theword_profiles_metadata || {};
            
            console.log('🔄 [storageAdapter.write] Starting sync to SQLite...');
            
            const txn = this.db.transaction(() => {
                for (const [communeName, communeProfiles] of Object.entries(profiles)) {
                    for (const [profileName, profileData] of Object.entries(communeProfiles)) {
                        let profile = this.db.getProfile(communeName, profileName);
                        const profileMetadata = metadata[communeName]?.[profileName] || {};
                        const createdAt = profileMetadata.createdAt || Date.now();
                        const lastUsed = profileMetadata.lastUsed || 0;
                        
                        if (!profile) {
                            // ✅ Tạo profile mới - set lastUsed từ metadata
                            console.log(`➕ [storageAdapter.write] Creating profile: ${communeName}/${profileName} with lastUsed=${lastUsed}`);
                            this.db.createProfile(communeName, profileName, createdAt, lastUsed);
                        }
                        // ✅ KHÔNG update lastUsed khi sync
                        // lastUsed chỉ được update từ renderer qua updateLastUsed()
                        
                        for (const [groupKey, groupData] of Object.entries(profileData)) {
                            const groupType = this.extractGroupType(groupKey);
                            // ✅ Pass shouldUpdateLastUsed = false khi sync từ memory
                            this.db.saveDataGroup(communeName, profileName, groupKey, groupType, groupData, false);
                        }

                        this.db.clearWordFileMappings(communeName, profileName);
                        const wordFiles = profileMetadata.wordFiles || {};
                        for (const [wordFile, placeholders] of Object.entries(wordFiles)) {
                            for (const [placeholder, groupKey] of Object.entries(placeholders)) {
                                this.db.saveWordFileMapping(communeName, profileName, wordFile, placeholder, groupKey);
                            }
                        }
                    }
                }
            });
            txn();
            
            console.log('✅ [storageAdapter.write] Sync completed');
            return { success: true };
        } catch (error) {
            console.error('❌ Error writing storage:', error);
            return { success: false, error: error.message };
        }
    }


    async readProfile(communeName, profileName) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const profile = this.db.getProfile(communeName, profileName);
            if (!profile) {
                return { success: false, error: 'Profile not found', data: null };
            }

            const dataGroups = this.db.getAllDataGroups(communeName, profileName);
            const wordFiles = this.db.getWordFileMappings(communeName, profileName);

            const profileData = {};
            dataGroups.forEach(group => {
                profileData[group.group_key] = group.data;
            });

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
            if (!this.db) {
                throw new Error('Database not initialized');
            }
            const txn = this.db.transaction(() => {
                let profile = this.db.getProfile(communeName, profileName);
                const createdAt = metadata?.createdAt || Date.now();
                const lastUsed = metadata?.lastUsed || 0;

                if (!profile) {
                    // ✅ Tạo profile mới - set lastUsed từ metadata
                    this.db.createProfile(communeName, profileName, createdAt, lastUsed);
                }
                // ✅ KHÔNG update lastUsed khi sync
                // lastUsed chỉ được update từ renderer qua updateLastUsed()

                for (const [groupKey, groupData] of Object.entries(profileData)) {
                    const groupType = this.extractGroupType(groupKey);
                    // ✅ Pass shouldUpdateLastUsed = false khi sync từ memory
                    this.db.saveDataGroup(communeName, profileName, groupKey, groupType, groupData, false);
                }
                if (metadata?.wordFiles) {
                    this.db.clearWordFileMappings(communeName, profileName);
                    for (const [wordFile, placeholders] of Object.entries(metadata.wordFiles)) {
                        for (const [placeholder, groupKey] of Object.entries(placeholders)) {
                            this.db.saveWordFileMapping(communeName, profileName, wordFile, placeholder, groupKey);
                        }
                    }
                }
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
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const result = this.db.deleteProfile(communeName, profileName);
            return { success: result };
        } catch (error) {
            console.error('❌ Error deleting profile:', error);
            return { success: false, error: error.message };
        }
    }

    async renameProfile(communeName, oldProfileName, newProfileName) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const result = this.db.renameProfile(communeName, oldProfileName, newProfileName);
            return { success: result };
        } catch (error) {
            console.error('❌ Error renaming profile:', error);
            return { success: false, error: error.message };
        }
    }

    async moveProfile(fromCommune, profileName, toCommune, newProfileName = null) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const result = this.db.moveProfile(fromCommune, profileName, toCommune, newProfileName);
            return { success: result };
        } catch (error) {
            console.error('❌ Error moving profile:', error);
            return { success: false, error: error.message };
        }
    }

    async deleteDataGroup(communeName, profileName, groupKey) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const result = this.db.deleteDataGroup(communeName, profileName, groupKey);
            return { success: result };
        } catch (error) {
            console.error('❌ Error deleting data group:', error);
            return { success: false, error: error.message };
        }
    }

    async getCommunes() {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const communes = this.db.getAllCommunes();
            return { success: true, data: communes };
        } catch (error) {
            console.error('❌ Error getting communes:', error);
            return { success: false, error: error.message, data: [] };
        }
    }

    async getProfiles(communeName) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const profiles = this.db.getProfilesByCommune(communeName);
            return { success: true, data: profiles };
        } catch (error) {
            console.error('❌ Error getting profiles:', error);
            return { success: false, error: error.message, data: [] };
        }
    }

    async backup(backupPath = null) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const path = this.db.backup(backupPath);
            return { success: true, path: path };
        } catch (error) {
            console.error('❌ Error backing up database:', error);
            return { success: false, error: error.message };
        }
    }

    close() {
        if (this.db) {
            this.db.close();
        }
    }

    extractGroupType(groupKey) {
        const match = groupKey.match(/^([A-Z0-9]+)_/);
        return match ? match[1] : groupKey;
    }

    async getAllProfilesStructured() {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const communes = this.db.getAllCommunes();
            const result = {};

            for (const commune of communes) {
                const profiles = this.db.getProfilesByCommune(commune.name);
                result[commune.name] = {};

                for (const profile of profiles) {
                    const dataGroups = this.db.getAllDataGroups(commune.name, profile.name);
                    const profileData = {};
                    
                    dataGroups.forEach(group => {
                        profileData[group.group_key] = group.data;
                    });

                    result[commune.name][profile.name] = profileData;
                }
            }

            return result;
        } catch (error) {
            console.error('❌ Error getting all profiles structured:', error);
            throw error;
        }
    }

    async getProfileData(communeName, profileName) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const profile = this.db.getProfile(communeName, profileName);
            if (!profile) {
                return {};
            }

            const dataGroups = this.db.getAllDataGroups(communeName, profileName);
            const profileData = {};
            
            dataGroups.forEach(group => {
                profileData[group.group_key] = group.data;
            });

            return profileData;
        } catch (error) {
            console.error('❌ Error getting profile data:', error);
            return {};
        }
    }

    async getAllCommunes() {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const communes = this.db.getAllCommunes();
            return communes.map(c => c.name);
        } catch (error) {
            console.error('❌ Error getting all communes:', error);
            return [];
        }
    }

    async getCommuneProfiles(communeName) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const profiles = this.db.getProfilesByCommune(communeName);
            const result = {};

            for (const profile of profiles) {
                const dataGroups = this.db.getAllDataGroups(communeName, profile.name);
                const profileData = {};
                
                dataGroups.forEach(group => {
                    profileData[group.group_key] = group.data;
                });

                result[profile.name] = profileData;
            }

            return result;
        } catch (error) {
            console.error('❌ Error getting commune profiles:', error);
            return {};
        }
    }

    async getAllProfileMetadata() {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const communes = this.db.getAllCommunes();
            const metadata = {};

            for (const commune of communes) {
                const profiles = this.db.getProfilesByCommune(commune.name);
                metadata[commune.name] = {};

                for (const profile of profiles) {
                    const wordFiles = this.db.getWordFileMappings(commune.name, profile.name);
                    
                    metadata[commune.name][profile.name] = {
                        createdAt: profile.created_at,
                        lastUsed: profile.last_used,
                        wordFiles: wordFiles
                    };
                }
            }

            return metadata;
        } catch (error) {
            console.error('❌ Error getting all profile metadata:', error);
            return {};
        }
    }

    async createProfile(communeName, profileName) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const existing = this.db.getProfile(communeName, profileName);
            if (existing) {
                return { success: false, error: 'Profile already exists' };
            }

            this.db.createProfile(communeName, profileName);
            return { success: true };
        } catch (error) {
            console.error('❌ Error creating profile:', error);
            return { success: false, error: error.message };
        }
    }

    async updateProfileLastUsed(communeName, profileName) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const profile = this.db.getProfile(communeName, profileName);
            if (!profile) {
                return { success: false, error: 'Profile not found' };
            }

            this.db.updateProfileLastUsed(profile.id, Date.now());
            console.log(`✅ [storageAdapter.updateProfileLastUsed] Updated: ${communeName}/${profileName}`);
            return { success: true };
        } catch (error) {
            console.error('❌ Error updating profile lastUsed:', error);
            return { success: false, error: error.message };
        }
    }

    async profileExists(communeName, profileName) {
        try {
            if (!this.db) {
                throw new Error('Database not initialized');
            }

            const profile = this.db.getProfile(communeName, profileName);
            return profile !== null && profile !== undefined;
        } catch (error) {
            console.error('❌ Error checking profile exists:', error);
            return false;
        }
    }
}

module.exports = StorageAdapter;
