// Authentication Service
// Handles user registration, login, activation codes, and session management

const crypto = require('crypto');
const fs = require('fs').promises;
const path = require('path');

class AuthService {
    constructor() {
        this.usersFile = path.join(__dirname, '../data/users.json');
        this.sessionsFile = path.join(__dirname, '../data/sessions.json');
        this.activationCodesFile = path.join(__dirname, '../data/activation-codes.json');
        this.currentUser = null;
        this.currentSession = null;
        
        this.initializeDataFiles();
    }

    // Initialize data files if they don't exist
    async initializeDataFiles() {
        try {
            const dataDir = path.join(__dirname, '../data');
            await fs.mkdir(dataDir, { recursive: true });

            // Initialize users.json
            try {
                await fs.access(this.usersFile);
            } catch {
                await fs.writeFile(this.usersFile, JSON.stringify({ users: {} }, null, 2));
            }

            // Initialize sessions.json
            try {
                await fs.access(this.sessionsFile);
            } catch {
                await fs.writeFile(this.sessionsFile, JSON.stringify({ sessions: {} }, null, 2));
            }

            // Initialize activation-codes.json
            try {
                await fs.access(this.activationCodesFile);
            } catch {
                await fs.writeFile(this.activationCodesFile, JSON.stringify({ codes: {} }, null, 2));
            }
        } catch (error) {
            console.error('Failed to initialize data files:', error);
        }
    }

    // Generate unique activation code
    generateActivationCode() {
        const prefix = 'LLM';
        const randomPart = crypto.randomBytes(6).toString('hex').toUpperCase();
        return `${prefix}-${randomPart.slice(0, 4)}-${randomPart.slice(4, 8)}-${randomPart.slice(8, 12)}`;
    }

    // Hash password with salt
    hashPassword(password) {
        const salt = crypto.randomBytes(16).toString('hex');
        const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
        return { salt, hash };
    }

    // Verify password
    verifyPassword(password, salt, hash) {
        const verifyHash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
        return hash === verifyHash;
    }

    // Generate session token
    generateSessionToken() {
        return crypto.randomBytes(32).toString('hex');
    }

    // Create new user account
    async createUser(email, password, name = null) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            
            // Check if user already exists
            if (usersData.users[email]) {
                throw new Error('User already exists');
            }

            // Generate activation code
            const activationCode = this.generateActivationCode();
            
            // Hash password
            const { salt, hash } = this.hashPassword(password);

            // Create user object
            const user = {
                id: crypto.randomUUID(),
                email,
                name: name || email.split('@')[0],
                passwordHash: hash,
                passwordSalt: salt,
                activationCode,
                isActivated: false,
                createdAt: new Date().toISOString(),
                lastLoginAt: null,
                subscription: {
                    plan: 'free',
                    credits: 1000,
                    creditsUsed: 0,
                    planStartDate: new Date().toISOString(),
                    planEndDate: null,
                    isActive: true
                },
                preferences: {
                    defaultModel: 'gpt-3.5-turbo',
                    defaultProvider: 'openai',
                    theme: 'dark',
                    notifications: true
                },
                usage: {
                    totalRequests: 0,
                    totalTokens: 0,
                    totalCost: 0,
                    lastUsed: null
                }
            };

            // Save user
            usersData.users[email] = user;
            await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));

            // Store activation code
            const codesData = JSON.parse(await fs.readFile(this.activationCodesFile, 'utf8'));
            codesData.codes[activationCode] = {
                email,
                createdAt: new Date().toISOString(),
                used: false
            };
            await fs.writeFile(this.activationCodesFile, JSON.stringify(codesData, null, 2));

            return {
                success: true,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    activationCode,
                    isActivated: user.isActivated
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Activate user account with activation code
    async activateUser(activationCode) {
        try {
            const codesData = JSON.parse(await fs.readFile(this.activationCodesFile, 'utf8'));
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));

            const codeInfo = codesData.codes[activationCode];
            if (!codeInfo) {
                throw new Error('Invalid activation code');
            }

            if (codeInfo.used) {
                throw new Error('Activation code already used');
            }

            const user = usersData.users[codeInfo.email];
            if (!user) {
                throw new Error('User not found');
            }

            // Activate user
            user.isActivated = true;
            user.subscription.isActive = true;

            // Mark code as used
            codeInfo.used = true;
            codeInfo.usedAt = new Date().toISOString();

            // Save changes
            await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));
            await fs.writeFile(this.activationCodesFile, JSON.stringify(codesData, null, 2));

            return {
                success: true,
                message: 'Account activated successfully'
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Login user with email and password
    async loginUser(email, password) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = usersData.users[email];

            if (!user) {
                throw new Error('User not found');
            }

            if (!this.verifyPassword(password, user.passwordSalt, user.passwordHash)) {
                throw new Error('Invalid password');
            }

            if (!user.isActivated) {
                throw new Error('Account not activated. Please use your activation code.');
            }

            // Create session
            const sessionToken = this.generateSessionToken();
            const session = {
                token: sessionToken,
                userId: user.id,
                email: user.email,
                createdAt: new Date().toISOString(),
                expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days
                isActive: true
            };

            // Save session
            const sessionsData = JSON.parse(await fs.readFile(this.sessionsFile, 'utf8'));
            sessionsData.sessions[sessionToken] = session;
            await fs.writeFile(this.sessionsFile, JSON.stringify(sessionsData, null, 2));

            // Update last login
            user.lastLoginAt = new Date().toISOString();
            await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));

            // Set current user and session
            this.currentUser = user;
            this.currentSession = session;

            return {
                success: true,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    subscription: user.subscription,
                    preferences: user.preferences
                },
                sessionToken
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Login with Google OAuth (existing functionality)
    async loginWithGoogle(googleUser) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            let user = usersData.users[googleUser.email];

            // Create user if doesn't exist
            if (!user) {
                const activationCode = this.generateActivationCode();
                user = {
                    id: crypto.randomUUID(),
                    email: googleUser.email,
                    name: googleUser.name,
                    googleId: googleUser.id,
                    avatar: googleUser.picture,
                    activationCode,
                    isActivated: true, // Google users are auto-activated
                    createdAt: new Date().toISOString(),
                    lastLoginAt: new Date().toISOString(),
                    subscription: {
                        plan: 'free',
                        credits: 1000,
                        creditsUsed: 0,
                        planStartDate: new Date().toISOString(),
                        planEndDate: null,
                        isActive: true
                    },
                    preferences: {
                        defaultModel: 'gpt-3.5-turbo',
                        defaultProvider: 'openai',
                        theme: 'dark',
                        notifications: true
                    },
                    usage: {
                        totalRequests: 0,
                        totalTokens: 0,
                        totalCost: 0,
                        lastUsed: null
                    }
                };

                usersData.users[googleUser.email] = user;
                await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));
            } else {
                // Update last login
                user.lastLoginAt = new Date().toISOString();
                await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));
            }

            // Create session
            const sessionToken = this.generateSessionToken();
            const session = {
                token: sessionToken,
                userId: user.id,
                email: user.email,
                createdAt: new Date().toISOString(),
                expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
                isActive: true
            };

            const sessionsData = JSON.parse(await fs.readFile(this.sessionsFile, 'utf8'));
            sessionsData.sessions[sessionToken] = session;
            await fs.writeFile(this.sessionsFile, JSON.stringify(sessionsData, null, 2));

            this.currentUser = user;
            this.currentSession = session;

            return {
                success: true,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    avatar: user.avatar,
                    subscription: user.subscription,
                    preferences: user.preferences
                },
                sessionToken
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Validate session token
    async validateSession(sessionToken) {
        try {
            const sessionsData = JSON.parse(await fs.readFile(this.sessionsFile, 'utf8'));
            const session = sessionsData.sessions[sessionToken];

            if (!session || !session.isActive) {
                return { valid: false, error: 'Invalid session' };
            }

            if (new Date() > new Date(session.expiresAt)) {
                // Session expired
                session.isActive = false;
                await fs.writeFile(this.sessionsFile, JSON.stringify(sessionsData, null, 2));
                return { valid: false, error: 'Session expired' };
            }

            // Get user data
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = Object.values(usersData.users).find(u => u.id === session.userId);

            if (!user) {
                return { valid: false, error: 'User not found' };
            }

            this.currentUser = user;
            this.currentSession = session;

            return {
                valid: true,
                user: {
                    id: user.id,
                    email: user.email,
                    name: user.name,
                    subscription: user.subscription,
                    preferences: user.preferences
                }
            };
        } catch (error) {
            return { valid: false, error: error.message };
        }
    }

    // Logout user
    async logout(sessionToken) {
        try {
            const sessionsData = JSON.parse(await fs.readFile(this.sessionsFile, 'utf8'));
            if (sessionsData.sessions[sessionToken]) {
                sessionsData.sessions[sessionToken].isActive = false;
                await fs.writeFile(this.sessionsFile, JSON.stringify(sessionsData, null, 2));
            }

            this.currentUser = null;
            this.currentSession = null;

            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Get current user
    getCurrentUser() {
        return this.currentUser;
    }

    // Update user preferences
    async updateUserPreferences(preferences) {
        try {
            if (!this.currentUser) {
                throw new Error('No user logged in');
            }

            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = usersData.users[this.currentUser.email];

            if (!user) {
                throw new Error('User not found');
            }

            // Update preferences
            user.preferences = { ...user.preferences, ...preferences };
            this.currentUser.preferences = user.preferences;

            await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));

            return { success: true, preferences: user.preferences };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Reset password (generate reset code)
    async requestPasswordReset(email) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = usersData.users[email];

            if (!user) {
                throw new Error('User not found');
            }

            const resetCode = this.generateActivationCode();
            user.passwordResetCode = resetCode;
            user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

            await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));

            return {
                success: true,
                resetCode,
                message: 'Password reset code generated'
            };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    // Reset password with code
    async resetPassword(email, resetCode, newPassword) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = usersData.users[email];

            if (!user) {
                throw new Error('User not found');
            }

            if (!user.passwordResetCode || user.passwordResetCode !== resetCode) {
                throw new Error('Invalid reset code');
            }

            if (new Date() > new Date(user.passwordResetExpires)) {
                throw new Error('Reset code expired');
            }

            // Update password
            const { salt, hash } = this.hashPassword(newPassword);
            user.passwordHash = hash;
            user.passwordSalt = salt;
            
            // Clear reset code
            delete user.passwordResetCode;
            delete user.passwordResetExpires;

            await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));

            return { success: true, message: 'Password reset successfully' };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
}

module.exports = AuthService;
