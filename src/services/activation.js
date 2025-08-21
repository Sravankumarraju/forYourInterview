// Activation Service
// Handles unique activation code generation, validation, and user activation

const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');

class ActivationService {
    constructor() {
        this.activationCodesFile = path.join(__dirname, '../data/activation-codes.json');
        this.usersFile = path.join(__dirname, '../data/users.json');
        this.settingsFile = path.join(__dirname, '../data/settings.json');
        
        this.initializeService();
    }

    // Initialize activation service
    async initializeService() {
        try {
            const dataDir = path.join(__dirname, '../data');
            await fs.mkdir(dataDir, { recursive: true });

            // Initialize activation codes file
            try {
                await fs.access(this.activationCodesFile);
            } catch {
                await fs.writeFile(this.activationCodesFile, JSON.stringify({
                    codes: {},
                    statistics: {
                        totalGenerated: 0,
                        totalUsed: 0,
                        totalExpired: 0
                    }
                }, null, 2));
            }
        } catch (error) {
            console.error('Failed to initialize activation service:', error);
        }
    }

    // Generate unique activation code
    generateActivationCode(type = 'user') {
        const prefixes = {
            user: 'LLM',
            admin: 'ADM',
            trial: 'TRL',
            enterprise: 'ENT',
            developer: 'DEV'
        };

        const prefix = prefixes[type] || 'LLM';
        const timestamp = Date.now().toString(36).toUpperCase();
        const randomPart = crypto.randomBytes(8).toString('hex').toUpperCase();
        
        // Create a checksum for validation
        const checksum = this.generateChecksum(`${prefix}${timestamp}${randomPart}`);
        
        return `${prefix}-${timestamp.slice(-4)}-${randomPart.slice(0, 4)}-${randomPart.slice(4, 8)}-${checksum}`;
    }

    // Generate checksum for code validation
    generateChecksum(input) {
        const hash = crypto.createHash('sha256').update(input).digest('hex');
        return hash.slice(0, 4).toUpperCase();
    }

    // Validate activation code format
    validateCodeFormat(code) {
        // Expected format: XXX-XXXX-XXXX-XXXX-XXXX
        const codeRegex = /^[A-Z]{3}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
        
        if (!codeRegex.test(code)) {
            return { valid: false, error: 'Invalid code format' };
        }

        // Validate checksum
        const parts = code.split('-');
        const prefix = parts[0];
        const timestamp = parts[1];
        const part1 = parts[2];
        const part2 = parts[3];
        const providedChecksum = parts[4];
        
        const expectedChecksum = this.generateChecksum(`${prefix}${timestamp}${part1}${part2}`);
        
        if (providedChecksum !== expectedChecksum) {
            return { valid: false, error: 'Invalid code checksum' };
        }

        return { valid: true };
    }

    // Create new activation code
    async createActivationCode(options = {}) {
        try {
            const {
                type = 'user',
                email = null,
                expiresInDays = 30,
                maxUses = 1,
                description = '',
                metadata = {}
            } = options;

            const code = this.generateActivationCode(type);
            const codesData = JSON.parse(await fs.readFile(this.activationCodesFile, 'utf8'));

            // Check if code already exists (very unlikely but possible)
            if (codesData.codes[code]) {
                // Generate a new code
                return await this.createActivationCode(options);
            }

            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + expiresInDays);

            const codeData = {
                code,
                type,
                email,
                description,
                metadata,
                createdAt: new Date().toISOString(),
                expiresAt: expiresAt.toISOString(),
                maxUses,
                usedCount: 0,
                isActive: true,
                usageHistory: []
            };

            // Store the code
            codesData.codes[code] = codeData;
            codesData.statistics.totalGenerated += 1;

            await fs.writeFile(this.activationCodesFile, JSON.stringify(codesData, null, 2));

            return {
                success: true,
                code,
                codeData: {
                    code: codeData.code,
                    type: codeData.type,
                    expiresAt: codeData.expiresAt,
                    maxUses: codeData.maxUses,
                    description: codeData.description
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Validate and use activation code
    async useActivationCode(code, userEmail, additionalData = {}) {
        try {
            // Validate code format first
            const formatValidation = this.validateCodeFormat(code);
            if (!formatValidation.valid) {
                return {
                    success: false,
                    error: formatValidation.error
                };
            }

            const codesData = JSON.parse(await fs.readFile(this.activationCodesFile, 'utf8'));
            const codeData = codesData.codes[code];

            if (!codeData) {
                return {
                    success: false,
                    error: 'Activation code not found'
                };
            }

            // Check if code is active
            if (!codeData.isActive) {
                return {
                    success: false,
                    error: 'Activation code is deactivated'
                };
            }

            // Check if code has expired
            if (new Date() > new Date(codeData.expiresAt)) {
                // Mark as expired
                codeData.isActive = false;
                codesData.statistics.totalExpired += 1;
                await fs.writeFile(this.activationCodesFile, JSON.stringify(codesData, null, 2));
                
                return {
                    success: false,
                    error: 'Activation code has expired'
                };
            }

            // Check usage limits
            if (codeData.usedCount >= codeData.maxUses) {
                return {
                    success: false,
                    error: 'Activation code usage limit exceeded'
                };
            }

            // Check if code is email-specific
            if (codeData.email && codeData.email !== userEmail) {
                return {
                    success: false,
                    error: 'Activation code is not valid for this email address'
                };
            }

            // Use the code
            codeData.usedCount += 1;
            codeData.usageHistory.push({
                usedAt: new Date().toISOString(),
                userEmail,
                additionalData,
                ipAddress: additionalData.ipAddress || null,
                userAgent: additionalData.userAgent || null
            });

            // Deactivate if max uses reached
            if (codeData.usedCount >= codeData.maxUses) {
                codeData.isActive = false;
                codesData.statistics.totalUsed += 1;
            }

            await fs.writeFile(this.activationCodesFile, JSON.stringify(codesData, null, 2));

            // Apply activation benefits based on code type
            const benefits = await this.applyActivationBenefits(codeData, userEmail);

            return {
                success: true,
                codeType: codeData.type,
                benefits,
                remainingUses: codeData.maxUses - codeData.usedCount,
                message: 'Activation code used successfully'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Apply benefits based on activation code type
    async applyActivationBenefits(codeData, userEmail) {
        try {
            const benefits = {
                credits: 0,
                planUpgrade: null,
                features: [],
                expiresAt: null
            };

            // Define benefits for different code types
            const benefitsByType = {
                user: {
                    credits: 1000,
                    features: ['basic_activation']
                },
                trial: {
                    credits: 5000,
                    planUpgrade: 'basic',
                    features: ['trial_access', 'premium_models'],
                    durationDays: 7
                },
                enterprise: {
                    credits: 50000,
                    planUpgrade: 'enterprise',
                    features: ['enterprise_access', 'all_models', 'priority_support'],
                    durationDays: 30
                },
                developer: {
                    credits: 10000,
                    features: ['api_access', 'developer_tools'],
                    durationDays: 30
                },
                admin: {
                    credits: 100000,
                    planUpgrade: 'enterprise',
                    features: ['admin_access', 'all_features'],
                    durationDays: 365
                }
            };

            const typeBenefits = benefitsByType[codeData.type] || benefitsByType.user;
            
            // Apply credits
            if (typeBenefits.credits) {
                benefits.credits = typeBenefits.credits;
                await this.addCreditsToUser(userEmail, typeBenefits.credits, `Activation code: ${codeData.code}`);
            }

            // Apply plan upgrade
            if (typeBenefits.planUpgrade) {
                benefits.planUpgrade = typeBenefits.planUpgrade;
                if (typeBenefits.durationDays) {
                    const expiresAt = new Date();
                    expiresAt.setDate(expiresAt.getDate() + typeBenefits.durationDays);
                    benefits.expiresAt = expiresAt.toISOString();
                }
                await this.upgradeUserPlan(userEmail, typeBenefits.planUpgrade, benefits.expiresAt);
            }

            // Apply features
            if (typeBenefits.features) {
                benefits.features = typeBenefits.features;
                await this.addFeaturesToUser(userEmail, typeBenefits.features);
            }

            return benefits;
        } catch (error) {
            console.error('Failed to apply activation benefits:', error);
            return {
                credits: 0,
                planUpgrade: null,
                features: [],
                error: error.message
            };
        }
    }

    // Add credits to user account
    async addCreditsToUser(userEmail, credits, reason) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = usersData.users[userEmail];

            if (!user) {
                throw new Error('User not found');
            }

            user.subscription.credits += credits;

            // Log credit addition
            if (!user.creditHistory) {
                user.creditHistory = [];
            }
            user.creditHistory.push({
                amount: credits,
                reason,
                timestamp: new Date().toISOString(),
                balance: user.subscription.credits
            });

            await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));
            return true;
        } catch (error) {
            console.error('Failed to add credits to user:', error);
            return false;
        }
    }

    // Upgrade user plan
    async upgradeUserPlan(userEmail, planId, expiresAt = null) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = usersData.users[userEmail];

            if (!user) {
                throw new Error('User not found');
            }

            const previousPlan = user.subscription.plan;
            user.subscription.plan = planId;
            user.subscription.planStartDate = new Date().toISOString();
            user.subscription.planEndDate = expiresAt;
            user.subscription.upgradedAt = new Date().toISOString();
            user.subscription.previousPlan = previousPlan;
            user.subscription.upgradeReason = 'activation_code';

            await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));
            return true;
        } catch (error) {
            console.error('Failed to upgrade user plan:', error);
            return false;
        }
    }

    // Add features to user
    async addFeaturesToUser(userEmail, features) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = usersData.users[userEmail];

            if (!user) {
                throw new Error('User not found');
            }

            if (!user.activatedFeatures) {
                user.activatedFeatures = [];
            }

            // Add new features (avoid duplicates)
            features.forEach(feature => {
                if (!user.activatedFeatures.includes(feature)) {
                    user.activatedFeatures.push(feature);
                }
            });

            await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));
            return true;
        } catch (error) {
            console.error('Failed to add features to user:', error);
            return false;
        }
    }

    // Get activation code information
    async getActivationCodeInfo(code) {
        try {
            const formatValidation = this.validateCodeFormat(code);
            if (!formatValidation.valid) {
                return {
                    success: false,
                    error: formatValidation.error
                };
            }

            const codesData = JSON.parse(await fs.readFile(this.activationCodesFile, 'utf8'));
            const codeData = codesData.codes[code];

            if (!codeData) {
                return {
                    success: false,
                    error: 'Activation code not found'
                };
            }

            return {
                success: true,
                codeInfo: {
                    code: codeData.code,
                    type: codeData.type,
                    description: codeData.description,
                    createdAt: codeData.createdAt,
                    expiresAt: codeData.expiresAt,
                    maxUses: codeData.maxUses,
                    usedCount: codeData.usedCount,
                    remainingUses: codeData.maxUses - codeData.usedCount,
                    isActive: codeData.isActive,
                    isExpired: new Date() > new Date(codeData.expiresAt),
                    email: codeData.email || 'Any email'
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // List activation codes (admin function)
    async listActivationCodes(filters = {}) {
        try {
            const codesData = JSON.parse(await fs.readFile(this.activationCodesFile, 'utf8'));
            let codes = Object.values(codesData.codes);

            // Apply filters
            if (filters.type) {
                codes = codes.filter(code => code.type === filters.type);
            }

            if (filters.isActive !== undefined) {
                codes = codes.filter(code => code.isActive === filters.isActive);
            }

            if (filters.email) {
                codes = codes.filter(code => code.email === filters.email);
            }

            if (filters.unused) {
                codes = codes.filter(code => code.usedCount === 0);
            }

            if (filters.expired) {
                const now = new Date();
                codes = codes.filter(code => new Date(code.expiresAt) < now);
            }

            // Sort by creation date (newest first)
            codes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

            // Limit results
            if (filters.limit) {
                codes = codes.slice(0, filters.limit);
            }

            return {
                success: true,
                codes: codes.map(code => ({
                    code: code.code,
                    type: code.type,
                    description: code.description,
                    createdAt: code.createdAt,
                    expiresAt: code.expiresAt,
                    maxUses: code.maxUses,
                    usedCount: code.usedCount,
                    isActive: code.isActive,
                    email: code.email
                })),
                statistics: codesData.statistics
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Deactivate activation code
    async deactivateActivationCode(code, reason = 'Manual deactivation') {
        try {
            const codesData = JSON.parse(await fs.readFile(this.activationCodesFile, 'utf8'));
            const codeData = codesData.codes[code];

            if (!codeData) {
                return {
                    success: false,
                    error: 'Activation code not found'
                };
            }

            codeData.isActive = false;
            codeData.deactivatedAt = new Date().toISOString();
            codeData.deactivationReason = reason;

            await fs.writeFile(this.activationCodesFile, JSON.stringify(codesData, null, 2));

            return {
                success: true,
                message: 'Activation code deactivated successfully'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Generate bulk activation codes
    async generateBulkCodes(options = {}) {
        try {
            const {
                count = 10,
                type = 'user',
                expiresInDays = 30,
                maxUses = 1,
                description = 'Bulk generated code',
                prefix = ''
            } = options;

            if (count > 1000) {
                throw new Error('Cannot generate more than 1000 codes at once');
            }

            const generatedCodes = [];
            const errors = [];

            for (let i = 0; i < count; i++) {
                const codeOptions = {
                    type,
                    expiresInDays,
                    maxUses,
                    description: `${description} (${i + 1}/${count})`,
                    metadata: {
                        bulkGenerated: true,
                        batchId: crypto.randomUUID(),
                        batchIndex: i + 1,
                        batchSize: count
                    }
                };

                const result = await this.createActivationCode(codeOptions);
                
                if (result.success) {
                    generatedCodes.push(result.codeData);
                } else {
                    errors.push({
                        index: i + 1,
                        error: result.error
                    });
                }
            }

            return {
                success: true,
                generatedCount: generatedCodes.length,
                codes: generatedCodes,
                errors: errors.length > 0 ? errors : null
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Get activation statistics
    async getActivationStatistics() {
        try {
            const codesData = JSON.parse(await fs.readFile(this.activationCodesFile, 'utf8'));
            const codes = Object.values(codesData.codes);
            const now = new Date();

            const stats = {
                total: codes.length,
                active: codes.filter(c => c.isActive).length,
                used: codes.filter(c => c.usedCount > 0).length,
                expired: codes.filter(c => new Date(c.expiresAt) < now).length,
                unused: codes.filter(c => c.usedCount === 0).length,
                byType: {},
                recentUsage: []
            };

            // Count by type
            codes.forEach(code => {
                stats.byType[code.type] = (stats.byType[code.type] || 0) + 1;
            });

            // Recent usage (last 30 days)
            const thirtyDaysAgo = new Date();
            thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

            codes.forEach(code => {
                code.usageHistory?.forEach(usage => {
                    if (new Date(usage.usedAt) > thirtyDaysAgo) {
                        stats.recentUsage.push({
                            code: code.code,
                            type: code.type,
                            usedAt: usage.usedAt,
                            userEmail: usage.userEmail
                        });
                    }
                });
            });

            // Sort recent usage by date
            stats.recentUsage.sort((a, b) => new Date(b.usedAt) - new Date(a.usedAt));

            return {
                success: true,
                statistics: stats
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Clean up expired codes
    async cleanupExpiredCodes() {
        try {
            const codesData = JSON.parse(await fs.readFile(this.activationCodesFile, 'utf8'));
            const codes = codesData.codes;
            const now = new Date();
            
            let cleanedCount = 0;
            const expiredCodes = [];

            Object.keys(codes).forEach(codeKey => {
                const code = codes[codeKey];
                if (new Date(code.expiresAt) < now && code.isActive) {
                    code.isActive = false;
                    code.expiredAt = now.toISOString();
                    expiredCodes.push(codeKey);
                    cleanedCount++;
                }
            });

            codesData.statistics.totalExpired += cleanedCount;
            await fs.writeFile(this.activationCodesFile, JSON.stringify(codesData, null, 2));

            return {
                success: true,
                cleanedCount,
                expiredCodes
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }
}

module.exports = ActivationService;
