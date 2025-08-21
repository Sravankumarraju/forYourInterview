// Storage Service
// Handles secure JSON data storage with encryption and backup functionality

const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

class StorageService {
    constructor() {
        this.dataDir = path.join(__dirname, '../data');
        this.backupDir = path.join(this.dataDir, 'backups');
        this.encryptionKey = this.getOrCreateEncryptionKey();
        this.algorithm = 'aes-256-gcm';
        
        this.initializeStorage();
    }

    // Initialize storage directories and files
    async initializeStorage() {
        try {
            // Create data directories
            await fs.mkdir(this.dataDir, { recursive: true });
            await fs.mkdir(this.backupDir, { recursive: true });

            // Initialize core data files
            await this.initializeFile('users.json', { users: {} });
            await this.initializeFile('subscriptions.json', this.getDefaultSubscriptionPlans());
            await this.initializeFile('usage.json', { usage: {} });
            await this.initializeFile('activation-codes.json', { codes: {} });
            await this.initializeFile('sessions.json', { sessions: {} });
            await this.initializeFile('settings.json', this.getDefaultSettings());
            await this.initializeFile('api-keys.json', { keys: {} });

            console.log('Storage service initialized successfully');
        } catch (error) {
            console.error('Failed to initialize storage:', error);
        }
    }

    // Initialize a file if it doesn't exist
    async initializeFile(filename, defaultData) {
        const filePath = path.join(this.dataDir, filename);
        try {
            await fs.access(filePath);
        } catch {
            await this.writeSecureFile(filename, defaultData);
        }
    }

    // Get or create encryption key
    getOrCreateEncryptionKey() {
        const keyPath = path.join(this.dataDir, '.encryption-key');
        try {
            const keyData = require('fs').readFileSync(keyPath, 'utf8');
            return keyData;
        } catch {
            // Generate new encryption key
            const key = crypto.randomBytes(32).toString('hex');
            try {
                require('fs').writeFileSync(keyPath, key, { mode: 0o600 }); // Restrict permissions
                return key;
            } catch (error) {
                console.error('Failed to create encryption key:', error);
                // Fallback to in-memory key (less secure)
                return crypto.randomBytes(32).toString('hex');
            }
        }
    }

    // Encrypt data
    encrypt(text) {
        try {
            const iv = crypto.randomBytes(16);
            const cipher = crypto.createCipher(this.algorithm, this.encryptionKey);
            cipher.setAAD(Buffer.from('storage-service'));
            
            let encrypted = cipher.update(text, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            
            const authTag = cipher.getAuthTag();
            
            return {
                iv: iv.toString('hex'),
                authTag: authTag.toString('hex'),
                data: encrypted
            };
        } catch (error) {
            console.error('Encryption failed:', error);
            return null;
        }
    }

    // Decrypt data
    decrypt(encryptedData) {
        try {
            const decipher = crypto.createDecipher(this.algorithm, this.encryptionKey);
            decipher.setAAD(Buffer.from('storage-service'));
            decipher.setAuthTag(Buffer.from(encryptedData.authTag, 'hex'));
            
            let decrypted = decipher.update(encryptedData.data, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            
            return decrypted;
        } catch (error) {
            console.error('Decryption failed:', error);
            return null;
        }
    }

    // Read secure file with optional encryption
    async readSecureFile(filename, encrypted = false) {
        try {
            const filePath = path.join(this.dataDir, filename);
            const data = await fs.readFile(filePath, 'utf8');
            
            if (encrypted) {
                const encryptedData = JSON.parse(data);
                const decryptedText = this.decrypt(encryptedData);
                return decryptedText ? JSON.parse(decryptedText) : null;
            }
            
            return JSON.parse(data);
        } catch (error) {
            console.error(`Failed to read file ${filename}:`, error);
            return null;
        }
    }

    // Write secure file with optional encryption
    async writeSecureFile(filename, data, encrypted = false) {
        try {
            const filePath = path.join(this.dataDir, filename);
            let content;
            
            if (encrypted) {
                const jsonString = JSON.stringify(data, null, 2);
                const encryptedData = this.encrypt(jsonString);
                if (!encryptedData) {
                    throw new Error('Failed to encrypt data');
                }
                content = JSON.stringify(encryptedData, null, 2);
            } else {
                content = JSON.stringify(data, null, 2);
            }
            
            await fs.writeFile(filePath, content, { mode: 0o600 }); // Restrict permissions
            return true;
        } catch (error) {
            console.error(`Failed to write file ${filename}:`, error);
            return false;
        }
    }

    // Create backup of data files
    async createBackup(description = '') {
        try {
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const backupName = `backup-${timestamp}`;
            const backupPath = path.join(this.backupDir, backupName);
            
            await fs.mkdir(backupPath, { recursive: true });
            
            // List of files to backup
            const filesToBackup = [
                'users.json',
                'subscriptions.json',
                'usage.json',
                'activation-codes.json',
                'sessions.json',
                'settings.json'
            ];
            
            const backupInfo = {
                timestamp: new Date().toISOString(),
                description,
                files: []
            };
            
            // Copy each file to backup directory
            for (const filename of filesToBackup) {
                try {
                    const sourcePath = path.join(this.dataDir, filename);
                    const destPath = path.join(backupPath, filename);
                    
                    const data = await fs.readFile(sourcePath, 'utf8');
                    await fs.writeFile(destPath, data);
                    
                    backupInfo.files.push({
                        filename,
                        size: data.length,
                        success: true
                    });
                } catch (error) {
                    backupInfo.files.push({
                        filename,
                        error: error.message,
                        success: false
                    });
                }
            }
            
            // Save backup info
            await fs.writeFile(
                path.join(backupPath, 'backup-info.json'),
                JSON.stringify(backupInfo, null, 2)
            );
            
            return {
                success: true,
                backupName,
                backupPath,
                info: backupInfo
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Restore from backup
    async restoreFromBackup(backupName) {
        try {
            const backupPath = path.join(this.backupDir, backupName);
            
            // Check if backup exists
            await fs.access(backupPath);
            
            // Read backup info
            const backupInfoPath = path.join(backupPath, 'backup-info.json');
            const backupInfo = JSON.parse(await fs.readFile(backupInfoPath, 'utf8'));
            
            const restoreResults = [];
            
            // Restore each file
            for (const fileInfo of backupInfo.files) {
                if (fileInfo.success) {
                    try {
                        const sourcePath = path.join(backupPath, fileInfo.filename);
                        const destPath = path.join(this.dataDir, fileInfo.filename);
                        
                        const data = await fs.readFile(sourcePath, 'utf8');
                        await fs.writeFile(destPath, data);
                        
                        restoreResults.push({
                            filename: fileInfo.filename,
                            success: true
                        });
                    } catch (error) {
                        restoreResults.push({
                            filename: fileInfo.filename,
                            success: false,
                            error: error.message
                        });
                    }
                }
            }
            
            return {
                success: true,
                backupInfo,
                restoreResults
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // List available backups
    async listBackups() {
        try {
            const backups = [];
            const entries = await fs.readdir(this.backupDir, { withFileTypes: true });
            
            for (const entry of entries) {
                if (entry.isDirectory()) {
                    try {
                        const backupInfoPath = path.join(this.backupDir, entry.name, 'backup-info.json');
                        const backupInfo = JSON.parse(await fs.readFile(backupInfoPath, 'utf8'));
                        
                        backups.push({
                            name: entry.name,
                            timestamp: backupInfo.timestamp,
                            description: backupInfo.description,
                            filesCount: backupInfo.files.length,
                            successfulFiles: backupInfo.files.filter(f => f.success).length
                        });
                    } catch (error) {
                        // Skip invalid backup directories
                        console.warn(`Invalid backup directory: ${entry.name}`);
                    }
                }
            }
            
            // Sort by timestamp (newest first)
            backups.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
            
            return {
                success: true,
                backups
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Delete old backups (keep only specified number)
    async cleanupBackups(keepCount = 10) {
        try {
            const backupsList = await this.listBackups();
            if (!backupsList.success) {
                throw new Error(backupsList.error);
            }
            
            const backupsToDelete = backupsList.backups.slice(keepCount);
            const deletedBackups = [];
            
            for (const backup of backupsToDelete) {
                try {
                    const backupPath = path.join(this.backupDir, backup.name);
                    await fs.rm(backupPath, { recursive: true, force: true });
                    deletedBackups.push(backup.name);
                } catch (error) {
                    console.error(`Failed to delete backup ${backup.name}:`, error);
                }
            }
            
            return {
                success: true,
                deletedCount: deletedBackups.length,
                deletedBackups
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Export data for migration
    async exportData(includeApiKeys = false) {
        try {
            const exportData = {
                timestamp: new Date().toISOString(),
                version: '1.0.0',
                data: {}
            };
            
            // Files to export
            const filesToExport = [
                'users.json',
                'subscriptions.json',
                'usage.json',
                'activation-codes.json',
                'settings.json'
            ];
            
            if (includeApiKeys) {
                filesToExport.push('api-keys.json');
            }
            
            // Read and include each file
            for (const filename of filesToExport) {
                try {
                    const data = await this.readSecureFile(filename);
                    if (data) {
                        exportData.data[filename.replace('.json', '')] = data;
                    }
                } catch (error) {
                    console.error(`Failed to export ${filename}:`, error);
                }
            }
            
            return {
                success: true,
                exportData
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Import data from export
    async importData(importData) {
        try {
            if (!importData.data) {
                throw new Error('Invalid import data format');
            }
            
            const importResults = [];
            
            // Import each data type
            for (const [dataType, data] of Object.entries(importData.data)) {
                try {
                    const filename = `${dataType}.json`;
                    const success = await this.writeSecureFile(filename, data);
                    
                    importResults.push({
                        dataType,
                        filename,
                        success,
                        recordCount: this.countRecords(data)
                    });
                } catch (error) {
                    importResults.push({
                        dataType,
                        success: false,
                        error: error.message
                    });
                }
            }
            
            return {
                success: true,
                importResults,
                importedAt: new Date().toISOString()
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Count records in data object
    countRecords(data) {
        if (typeof data === 'object' && data !== null) {
            if (Array.isArray(data)) {
                return data.length;
            } else {
                return Object.keys(data).length;
            }
        }
        return 0;
    }

    // Get storage statistics
    async getStorageStats() {
        try {
            const stats = {
                dataDirectory: this.dataDir,
                backupDirectory: this.backupDir,
                files: [],
                totalSize: 0,
                backupCount: 0
            };
            
            // Get data files stats
            const dataFiles = await fs.readdir(this.dataDir);
            for (const filename of dataFiles) {
                if (filename.endsWith('.json')) {
                    try {
                        const filePath = path.join(this.dataDir, filename);
                        const fileStat = await fs.stat(filePath);
                        
                        stats.files.push({
                            name: filename,
                            size: fileStat.size,
                            modified: fileStat.mtime,
                            records: this.countRecords(await this.readSecureFile(filename))
                        });
                        
                        stats.totalSize += fileStat.size;
                    } catch (error) {
                        console.error(`Failed to get stats for ${filename}:`, error);
                    }
                }
            }
            
            // Get backup count
            try {
                const backupsList = await this.listBackups();
                stats.backupCount = backupsList.success ? backupsList.backups.length : 0;
            } catch (error) {
                stats.backupCount = 0;
            }
            
            return {
                success: true,
                stats
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Get default subscription plans
    getDefaultSubscriptionPlans() {
        return {
            plans: {
                free: {
                    id: 'free',
                    name: 'Free Tier',
                    price: 0,
                    credits: 1000,
                    features: ['Basic chat', 'Limited models', 'Community support'],
                    models: ['gpt-3.5-turbo', 'gemini-pro'],
                    limits: { requestsPerDay: 50, maxTokensPerRequest: 1000 }
                },
                basic: {
                    id: 'basic',
                    name: 'Basic Plan',
                    price: 9.99,
                    credits: 10000,
                    features: ['Advanced models', 'Priority support', 'Analytics'],
                    models: ['gpt-3.5-turbo', 'gpt-4', 'claude-3-sonnet', 'gemini-pro'],
                    limits: { requestsPerDay: 500, maxTokensPerRequest: 4000 }
                },
                pro: {
                    id: 'pro',
                    name: 'Pro Plan',
                    price: 29.99,
                    credits: 50000,
                    features: ['All models', 'API access', 'Custom integrations'],
                    models: ['all'],
                    limits: { requestsPerDay: 2000, maxTokensPerRequest: 8000 }
                }
            }
        };
    }

    // Get default settings
    getDefaultSettings() {
        return {
            app: {
                theme: 'dark',
                language: 'en',
                autoBackup: true,
                backupInterval: 24, // hours
                maxBackups: 10
            },
            security: {
                sessionTimeout: 30, // days
                requireActivation: true,
                encryptSensitiveData: true
            },
            features: {
                enableAnalytics: true,
                enableNotifications: true,
                enableAutoUpdates: true
            }
        };
    }

    // Update settings
    async updateSettings(newSettings) {
        try {
            const currentSettings = await this.readSecureFile('settings.json') || this.getDefaultSettings();
            const updatedSettings = this.deepMerge(currentSettings, newSettings);
            
            const success = await this.writeSecureFile('settings.json', updatedSettings);
            
            return {
                success,
                settings: success ? updatedSettings : null
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Deep merge objects
    deepMerge(target, source) {
        const result = { ...target };
        
        for (const key in source) {
            if (source[key] && typeof source[key] === 'object' && !Array.isArray(source[key])) {
                result[key] = this.deepMerge(result[key] || {}, source[key]);
            } else {
                result[key] = source[key];
            }
        }
        
        return result;
    }

    // Secure API key storage
    async storeApiKey(userId, provider, apiKey) {
        try {
            const apiKeysData = await this.readSecureFile('api-keys.json', true) || { keys: {} };
            
            if (!apiKeysData.keys[userId]) {
                apiKeysData.keys[userId] = {};
            }
            
            // Encrypt the API key
            const encryptedKey = this.encrypt(apiKey);
            if (!encryptedKey) {
                throw new Error('Failed to encrypt API key');
            }
            
            apiKeysData.keys[userId][provider] = {
                encrypted: encryptedKey,
                createdAt: new Date().toISOString(),
                lastUsed: null
            };
            
            const success = await this.writeSecureFile('api-keys.json', apiKeysData, true);
            
            return { success };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Retrieve API key
    async getApiKey(userId, provider) {
        try {
            const apiKeysData = await this.readSecureFile('api-keys.json', true);
            
            if (!apiKeysData?.keys[userId]?.[provider]) {
                return { success: false, error: 'API key not found' };
            }
            
            const keyData = apiKeysData.keys[userId][provider];
            const decryptedKey = this.decrypt(keyData.encrypted);
            
            if (!decryptedKey) {
                return { success: false, error: 'Failed to decrypt API key' };
            }
            
            // Update last used timestamp
            keyData.lastUsed = new Date().toISOString();
            await this.writeSecureFile('api-keys.json', apiKeysData, true);
            
            return {
                success: true,
                apiKey: decryptedKey
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Delete API key
    async deleteApiKey(userId, provider) {
        try {
            const apiKeysData = await this.readSecureFile('api-keys.json', true);
            
            if (apiKeysData?.keys[userId]?.[provider]) {
                delete apiKeysData.keys[userId][provider];
                
                // Clean up empty user entries
                if (Object.keys(apiKeysData.keys[userId]).length === 0) {
                    delete apiKeysData.keys[userId];
                }
                
                const success = await this.writeSecureFile('api-keys.json', apiKeysData, true);
                return { success };
            }
            
            return { success: true }; // Already deleted
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }
}

module.exports = StorageService;
