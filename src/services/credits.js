// Credits Management Service
// Handles subscription plans, credit allocation, usage tracking, and cost calculations

const fs = require('fs').promises;
const path = require('path');

class CreditsService {
    constructor() {
        this.usersFile = path.join(__dirname, '../data/users.json');
        this.subscriptionsFile = path.join(__dirname, '../data/subscriptions.json');
        this.usageFile = path.join(__dirname, '../data/usage.json');
        
        this.initializeDataFiles();
        this.loadSubscriptionPlans();
        this.loadLLMPricing();
    }

    // Initialize data files
    async initializeDataFiles() {
        try {
            const dataDir = path.join(__dirname, '../data');
            await fs.mkdir(dataDir, { recursive: true });

            // Initialize subscriptions.json
            try {
                await fs.access(this.subscriptionsFile);
            } catch {
                await fs.writeFile(this.subscriptionsFile, JSON.stringify(this.getDefaultSubscriptionPlans(), null, 2));
            }

            // Initialize usage.json
            try {
                await fs.access(this.usageFile);
            } catch {
                await fs.writeFile(this.usageFile, JSON.stringify({ usage: {} }, null, 2));
            }
        } catch (error) {
            console.error('Failed to initialize credits data files:', error);
        }
    }

    // Load subscription plans
    async loadSubscriptionPlans() {
        try {
            const data = await fs.readFile(this.subscriptionsFile, 'utf8');
            this.subscriptionPlans = JSON.parse(data);
        } catch (error) {
            console.error('Failed to load subscription plans:', error);
            this.subscriptionPlans = this.getDefaultSubscriptionPlans();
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
                    currency: 'USD',
                    billing: 'monthly',
                    credits: 1000,
                    features: [
                        'Basic chat functionality',
                        'Limited model access',
                        'Community support',
                        '50 requests per day'
                    ],
                    models: ['gpt-3.5-turbo', 'gemini-pro'],
                    limits: {
                        requestsPerDay: 50,
                        maxTokensPerRequest: 1000,
                        maxRequestsPerMinute: 5
                    },
                    isActive: true
                },
                basic: {
                    id: 'basic',
                    name: 'Basic Plan',
                    price: 9.99,
                    currency: 'USD',
                    billing: 'monthly',
                    credits: 10000,
                    features: [
                        'Advanced models access',
                        'Unlimited chat history',
                        'Priority support',
                        '500 requests per day',
                        'Advanced analytics'
                    ],
                    models: ['gpt-3.5-turbo', 'gpt-4', 'claude-3-sonnet', 'gemini-pro', 'gemini-1.5-pro'],
                    limits: {
                        requestsPerDay: 500,
                        maxTokensPerRequest: 4000,
                        maxRequestsPerMinute: 20
                    },
                    isActive: true
                },
                pro: {
                    id: 'pro',
                    name: 'Pro Plan',
                    price: 29.99,
                    currency: 'USD',
                    billing: 'monthly',
                    credits: 50000,
                    features: [
                        'All premium models',
                        'API access',
                        'Custom integrations',
                        '2000 requests per day',
                        'Advanced analytics',
                        'Priority queue',
                        'Custom model fine-tuning'
                    ],
                    models: ['all'],
                    limits: {
                        requestsPerDay: 2000,
                        maxTokensPerRequest: 8000,
                        maxRequestsPerMinute: 50
                    },
                    isActive: true
                },
                enterprise: {
                    id: 'enterprise',
                    name: 'Enterprise Plan',
                    price: 99.99,
                    currency: 'USD',
                    billing: 'monthly',
                    credits: 200000,
                    features: [
                        'All models including custom',
                        'Dedicated support',
                        'White-label options',
                        'Unlimited requests',
                        'SLA guarantee',
                        'Custom integrations',
                        'On-premise deployment'
                    ],
                    models: ['all', 'custom'],
                    limits: {
                        requestsPerDay: 'unlimited',
                        maxTokensPerRequest: 'unlimited',
                        maxRequestsPerMinute: 'unlimited'
                    },
                    isActive: true
                }
            }
        };
    }

    // Load LLM pricing information
    loadLLMPricing() {
        this.llmPricing = {
            openai: {
                name: 'OpenAI',
                models: {
                    'gpt-3.5-turbo': {
                        inputCostPer1K: 0.0015,
                        outputCostPer1K: 0.002,
                        creditsPerRequest: 1,
                        maxTokens: 4096
                    },
                    'gpt-4': {
                        inputCostPer1K: 0.03,
                        outputCostPer1K: 0.06,
                        creditsPerRequest: 20,
                        maxTokens: 8192
                    },
                    'gpt-4-turbo': {
                        inputCostPer1K: 0.01,
                        outputCostPer1K: 0.03,
                        creditsPerRequest: 10,
                        maxTokens: 128000
                    },
                    'gpt-4o': {
                        inputCostPer1K: 0.005,
                        outputCostPer1K: 0.015,
                        creditsPerRequest: 5,
                        maxTokens: 128000
                    }
                }
            },
            anthropic: {
                name: 'Anthropic',
                models: {
                    'claude-3-sonnet': {
                        inputCostPer1K: 0.003,
                        outputCostPer1K: 0.015,
                        creditsPerRequest: 3,
                        maxTokens: 200000
                    },
                    'claude-3-opus': {
                        inputCostPer1K: 0.015,
                        outputCostPer1K: 0.075,
                        creditsPerRequest: 15,
                        maxTokens: 200000
                    },
                    'claude-3-haiku': {
                        inputCostPer1K: 0.00025,
                        outputCostPer1K: 0.00125,
                        creditsPerRequest: 1,
                        maxTokens: 200000
                    }
                }
            },
            google: {
                name: 'Google',
                models: {
                    'gemini-pro': {
                        inputCostPer1K: 0.00125,
                        outputCostPer1K: 0.00375,
                        creditsPerRequest: 1,
                        maxTokens: 32768
                    },
                    'gemini-1.5-pro': {
                        inputCostPer1K: 0.0035,
                        outputCostPer1K: 0.0105,
                        creditsPerRequest: 3,
                        maxTokens: 1048576
                    },
                    'gemini-1.5-flash': {
                        inputCostPer1K: 0.00035,
                        outputCostPer1K: 0.00105,
                        creditsPerRequest: 1,
                        maxTokens: 1048576
                    }
                }
            },
            cohere: {
                name: 'Cohere',
                models: {
                    'command': {
                        inputCostPer1K: 0.0015,
                        outputCostPer1K: 0.002,
                        creditsPerRequest: 2,
                        maxTokens: 4096
                    },
                    'command-r': {
                        inputCostPer1K: 0.0005,
                        outputCostPer1K: 0.0015,
                        creditsPerRequest: 1,
                        maxTokens: 128000
                    },
                    'command-r-plus': {
                        inputCostPer1K: 0.003,
                        outputCostPer1K: 0.015,
                        creditsPerRequest: 3,
                        maxTokens: 128000
                    }
                }
            }
        };
    }

    // Get subscription plans
    getSubscriptionPlans() {
        return this.subscriptionPlans;
    }

    // Get LLM pricing
    getLLMPricing() {
        return this.llmPricing;
    }

    // Get user's current subscription
    async getUserSubscription(userId) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = Object.values(usersData.users).find(u => u.id === userId);
            
            if (!user) {
                throw new Error('User not found');
            }

            return {
                success: true,
                subscription: user.subscription
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Update user subscription
    async updateUserSubscription(userId, planId) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = Object.values(usersData.users).find(u => u.id === userId);
            
            if (!user) {
                throw new Error('User not found');
            }

            const plan = this.subscriptionPlans.plans[planId];
            if (!plan) {
                throw new Error('Invalid subscription plan');
            }

            // Update subscription
            const oldPlan = user.subscription.plan;
            user.subscription = {
                plan: planId,
                credits: plan.credits,
                creditsUsed: 0, // Reset credits used
                planStartDate: new Date().toISOString(),
                planEndDate: this.calculatePlanEndDate(plan.billing),
                isActive: true,
                previousPlan: oldPlan,
                upgradedAt: new Date().toISOString()
            };

            // Find user by email and update
            const userEmail = Object.keys(usersData.users).find(email => usersData.users[email].id === userId);
            if (userEmail) {
                usersData.users[userEmail] = user;
                await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));
            }

            return {
                success: true,
                subscription: user.subscription
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Calculate plan end date
    calculatePlanEndDate(billing) {
        const now = new Date();
        switch (billing) {
            case 'monthly':
                return new Date(now.setMonth(now.getMonth() + 1)).toISOString();
            case 'yearly':
                return new Date(now.setFullYear(now.getFullYear() + 1)).toISOString();
            default:
                return null; // For free plans
        }
    }

    // Check if user can make request
    async canMakeRequest(userId, model, provider) {
        try {
            const userSub = await this.getUserSubscription(userId);
            if (!userSub.success) {
                return { allowed: false, reason: 'User subscription not found' };
            }

            const subscription = userSub.subscription;
            const plan = this.subscriptionPlans.plans[subscription.plan];
            
            if (!plan) {
                return { allowed: false, reason: 'Invalid subscription plan' };
            }

            // Check if plan is active
            if (!subscription.isActive) {
                return { allowed: false, reason: 'Subscription is not active' };
            }

            // Check if plan has expired
            if (subscription.planEndDate && new Date() > new Date(subscription.planEndDate)) {
                return { allowed: false, reason: 'Subscription has expired' };
            }

            // Check if model is allowed
            if (!plan.models.includes('all') && !plan.models.includes(model)) {
                return { allowed: false, reason: 'Model not available in current plan' };
            }

            // Check credits
            const modelPricing = this.llmPricing[provider]?.models[model];
            if (!modelPricing) {
                return { allowed: false, reason: 'Model pricing not found' };
            }

            const creditsNeeded = modelPricing.creditsPerRequest;
            const creditsAvailable = subscription.credits - subscription.creditsUsed;

            if (creditsAvailable < creditsNeeded) {
                return { 
                    allowed: false, 
                    reason: 'Insufficient credits',
                    creditsNeeded,
                    creditsAvailable
                };
            }

            // Check daily limits
            const today = new Date().toDateString();
            const usageData = JSON.parse(await fs.readFile(this.usageFile, 'utf8'));
            const userUsage = usageData.usage[userId] || {};
            const todayUsage = userUsage[today] || { requests: 0 };

            if (plan.limits.requestsPerDay !== 'unlimited' && 
                todayUsage.requests >= plan.limits.requestsPerDay) {
                return { 
                    allowed: false, 
                    reason: 'Daily request limit exceeded',
                    limit: plan.limits.requestsPerDay,
                    used: todayUsage.requests
                };
            }

            return { 
                allowed: true, 
                creditsNeeded,
                creditsAvailable: creditsAvailable - creditsNeeded
            };
        } catch (error) {
            return { allowed: false, reason: error.message };
        }
    }

    // Deduct credits for request
    async deductCredits(userId, model, provider, inputTokens, outputTokens) {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = Object.values(usersData.users).find(u => u.id === userId);
            
            if (!user) {
                throw new Error('User not found');
            }

            const modelPricing = this.llmPricing[provider]?.models[model];
            if (!modelPricing) {
                throw new Error('Model pricing not found');
            }

            // Calculate cost and credits
            const inputCost = (inputTokens / 1000) * modelPricing.inputCostPer1K;
            const outputCost = (outputTokens / 1000) * modelPricing.outputCostPer1K;
            const totalCost = inputCost + outputCost;
            const creditsUsed = modelPricing.creditsPerRequest;

            // Update user subscription
            user.subscription.creditsUsed += creditsUsed;
            user.usage.totalRequests += 1;
            user.usage.totalTokens += inputTokens + outputTokens;
            user.usage.totalCost += totalCost;
            user.usage.lastUsed = new Date().toISOString();

            // Update usage tracking
            const usageData = JSON.parse(await fs.readFile(this.usageFile, 'utf8'));
            if (!usageData.usage[userId]) {
                usageData.usage[userId] = {};
            }

            const today = new Date().toDateString();
            if (!usageData.usage[userId][today]) {
                usageData.usage[userId][today] = {
                    requests: 0,
                    tokens: 0,
                    cost: 0,
                    models: {}
                };
            }

            const todayUsage = usageData.usage[userId][today];
            todayUsage.requests += 1;
            todayUsage.tokens += inputTokens + outputTokens;
            todayUsage.cost += totalCost;

            if (!todayUsage.models[model]) {
                todayUsage.models[model] = { requests: 0, tokens: 0, cost: 0 };
            }
            todayUsage.models[model].requests += 1;
            todayUsage.models[model].tokens += inputTokens + outputTokens;
            todayUsage.models[model].cost += totalCost;

            // Save data
            const userEmail = Object.keys(usersData.users).find(email => usersData.users[email].id === userId);
            if (userEmail) {
                usersData.users[userEmail] = user;
                await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));
            }
            await fs.writeFile(this.usageFile, JSON.stringify(usageData, null, 2));

            return {
                success: true,
                creditsUsed,
                creditsRemaining: user.subscription.credits - user.subscription.creditsUsed,
                cost: totalCost,
                usage: {
                    inputTokens,
                    outputTokens,
                    totalTokens: inputTokens + outputTokens
                }
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Get user usage statistics
    async getUserUsage(userId, days = 30) {
        try {
            const usageData = JSON.parse(await fs.readFile(this.usageFile, 'utf8'));
            const userUsage = usageData.usage[userId] || {};

            const endDate = new Date();
            const startDate = new Date();
            startDate.setDate(startDate.getDate() - days);

            const usage = {
                totalRequests: 0,
                totalTokens: 0,
                totalCost: 0,
                dailyUsage: [],
                modelUsage: {},
                period: {
                    start: startDate.toISOString(),
                    end: endDate.toISOString(),
                    days
                }
            };

            // Aggregate usage data
            for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
                const dateStr = d.toDateString();
                const dayUsage = userUsage[dateStr] || { requests: 0, tokens: 0, cost: 0, models: {} };
                
                usage.totalRequests += dayUsage.requests;
                usage.totalTokens += dayUsage.tokens;
                usage.totalCost += dayUsage.cost;

                usage.dailyUsage.push({
                    date: dateStr,
                    requests: dayUsage.requests,
                    tokens: dayUsage.tokens,
                    cost: dayUsage.cost
                });

                // Aggregate model usage
                Object.keys(dayUsage.models || {}).forEach(model => {
                    if (!usage.modelUsage[model]) {
                        usage.modelUsage[model] = { requests: 0, tokens: 0, cost: 0 };
                    }
                    usage.modelUsage[model].requests += dayUsage.models[model].requests;
                    usage.modelUsage[model].tokens += dayUsage.models[model].tokens;
                    usage.modelUsage[model].cost += dayUsage.models[model].cost;
                });
            }

            return {
                success: true,
                usage
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Add credits to user account
    async addCredits(userId, credits, reason = 'Manual addition') {
        try {
            const usersData = JSON.parse(await fs.readFile(this.usersFile, 'utf8'));
            const user = Object.values(usersData.users).find(u => u.id === userId);
            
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

            // Save data
            const userEmail = Object.keys(usersData.users).find(email => usersData.users[email].id === userId);
            if (userEmail) {
                usersData.users[userEmail] = user;
                await fs.writeFile(this.usersFile, JSON.stringify(usersData, null, 2));
            }

            return {
                success: true,
                creditsAdded: credits,
                newBalance: user.subscription.credits
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Get available models for user's plan
    getAvailableModels(planId) {
        const plan = this.subscriptionPlans.plans[planId];
        if (!plan) {
            return [];
        }

        if (plan.models.includes('all')) {
            // Return all available models
            const allModels = [];
            Object.keys(this.llmPricing).forEach(provider => {
                Object.keys(this.llmPricing[provider].models).forEach(model => {
                    allModels.push({
                        id: model,
                        name: model,
                        provider: provider,
                        providerName: this.llmPricing[provider].name,
                        creditsPerRequest: this.llmPricing[provider].models[model].creditsPerRequest,
                        maxTokens: this.llmPricing[provider].models[model].maxTokens
                    });
                });
            });
            return allModels;
        }

        // Return only allowed models
        const allowedModels = [];
        plan.models.forEach(modelId => {
            Object.keys(this.llmPricing).forEach(provider => {
                if (this.llmPricing[provider].models[modelId]) {
                    allowedModels.push({
                        id: modelId,
                        name: modelId,
                        provider: provider,
                        providerName: this.llmPricing[provider].name,
                        creditsPerRequest: this.llmPricing[provider].models[modelId].creditsPerRequest,
                        maxTokens: this.llmPricing[provider].models[modelId].maxTokens
                    });
                }
            });
        });

        return allowedModels;
    }
}

module.exports = CreditsService;
