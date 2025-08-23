// LLM Service
// Handles multiple LLM provider integrations with unified API and credit tracking

const CreditsService = require('./credits');

class LLMService {
    constructor() {
        this.creditsService = new CreditsService();
        this.supportedProviders = ['openai', 'anthropic', 'google', 'cohere'];
        this.initializeProviders();
    }

    // Initialize provider configurations
    initializeProviders() {
        this.providers = {
            openai: {
                name: 'OpenAI',
                baseUrl: 'https://api.openai.com/v1',
                models: ['gpt-3.5-turbo', 'gpt-4', 'gpt-4-turbo', 'gpt-4o'],
                supportsStreaming: true,
                supportsImages: true,
                supportsAudio: true
            },
            anthropic: {
                name: 'Anthropic',
                baseUrl: 'https://api.anthropic.com/v1',
                models: ['claude-3-sonnet', 'claude-3-opus', 'claude-3-haiku'],
                supportsStreaming: true,
                supportsImages: true,
                supportsAudio: false
            },
            google: {
                name: 'Google',
                baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
                models: ['gemini-pro', 'gemini-1.5-pro', 'gemini-1.5-flash'],
                supportsStreaming: true,
                supportsImages: true,
                supportsAudio: true
            },
            cohere: {
                name: 'Cohere',
                baseUrl: 'https://api.cohere.ai/v1',
                models: ['command', 'command-r', 'command-r-plus'],
                supportsStreaming: true,
                supportsImages: false,
                supportsAudio: false
            }
        };
    }

    // Get available providers
    getAvailableProviders() {
        return Object.keys(this.providers).map(key => ({
            id: key,
            name: this.providers[key].name,
            models: this.providers[key].models,
            features: {
                streaming: this.providers[key].supportsStreaming,
                images: this.providers[key].supportsImages,
                audio: this.providers[key].supportsAudio
            }
        }));
    }

    // Get models for a specific provider
    getProviderModels(providerId) {
        const provider = this.providers[providerId];
        if (!provider) {
            return [];
        }

        const pricing = this.creditsService.getLLMPricing();
        const providerPricing = pricing[providerId];

        return provider.models.map(modelId => ({
            id: modelId,
            name: modelId,
            provider: providerId,
            providerName: provider.name,
            creditsPerRequest: providerPricing?.models[modelId]?.creditsPerRequest || 1,
            maxTokens: providerPricing?.models[modelId]?.maxTokens || 4096,
            inputCostPer1K: providerPricing?.models[modelId]?.inputCostPer1K || 0,
            outputCostPer1K: providerPricing?.models[modelId]?.outputCostPer1K || 0
        }));
    }

    // Get all available models for user's subscription
    async getAvailableModelsForUser(userId) {
        try {
            const userSub = await this.creditsService.getUserSubscription(userId);
            if (!userSub.success) {
                throw new Error('Failed to get user subscription');
            }

            const availableModels = this.creditsService.getAvailableModels(userSub.subscription.plan);
            return {
                success: true,
                models: availableModels
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Make LLM request with credit checking and deduction
    async makeRequest(userId, provider, model, messages, options = {}) {
        try {
            // Check if user can make request
            const canMake = await this.creditsService.canMakeRequest(userId, model, provider);
            if (!canMake.allowed) {
                return {
                    success: false,
                    error: canMake.reason,
                    details: canMake
                };
            }

            // Make the actual API request
            let response;
            switch (provider) {
                case 'openai':
                    response = await this.makeOpenAIRequest(model, messages, options);
                    break;
                case 'anthropic':
                    response = await this.makeAnthropicRequest(model, messages, options);
                    break;
                case 'google':
                    response = await this.makeGoogleRequest(model, messages, options);
                    break;
                case 'cohere':
                    response = await this.makeCohereRequest(model, messages, options);
                    break;
                default:
                    throw new Error(`Unsupported provider: ${provider}`);
            }

            if (!response.success) {
                return response;
            }

            // Deduct credits
            const deduction = await this.creditsService.deductCredits(
                userId,
                model,
                provider,
                response.usage.inputTokens,
                response.usage.outputTokens
            );

            if (!deduction.success) {
                console.error('Failed to deduct credits:', deduction.error);
                // Still return the response, but log the error
            }

            return {
                success: true,
                response: response.content,
                usage: response.usage,
                credits: deduction.success ? {
                    used: deduction.creditsUsed,
                    remaining: deduction.creditsRemaining,
                    cost: deduction.cost
                } : null,
                model,
                provider
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // OpenAI API request
    async makeOpenAIRequest(model, messages, options = {}) {
        try {
            const apiKey = options.apiKey;
            if (!apiKey) {
                throw new Error('OpenAI API key is required');
            }

            const requestBody = {
                model,
                messages,
                max_tokens: options.maxTokens || 1000,
                temperature: options.temperature || 0.7,
                stream: false // We'll handle streaming separately
            };

            const response = await fetch(`${this.providers.openai.baseUrl}/chat/completions`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error?.message || `OpenAI API error: ${response.status}`);
            }

            const data = await response.json();
            
            return {
                success: true,
                content: data.choices[0].message.content,
                usage: {
                    inputTokens: data.usage.prompt_tokens,
                    outputTokens: data.usage.completion_tokens,
                    totalTokens: data.usage.total_tokens
                },
                model: data.model,
                finishReason: data.choices[0].finish_reason
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Anthropic API request
    async makeAnthropicRequest(model, messages, options = {}) {
        try {
            const apiKey = options.apiKey;
            if (!apiKey) {
                throw new Error('Anthropic API key is required');
            }

            // Convert messages format for Anthropic
            const systemMessage = messages.find(m => m.role === 'system');
            const userMessages = messages.filter(m => m.role !== 'system');

            const requestBody = {
                model,
                max_tokens: options.maxTokens || 1000,
                temperature: options.temperature || 0.7,
                messages: userMessages,
                system: systemMessage?.content || undefined
            };

            const response = await fetch(`${this.providers.anthropic.baseUrl}/messages`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey,
                    'anthropic-version': '2023-06-01'
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error?.message || `Anthropic API error: ${response.status}`);
            }

            const data = await response.json();
            
            return {
                success: true,
                content: data.content[0].text,
                usage: {
                    inputTokens: data.usage.input_tokens,
                    outputTokens: data.usage.output_tokens,
                    totalTokens: data.usage.input_tokens + data.usage.output_tokens
                },
                model: data.model,
                finishReason: data.stop_reason
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Google Gemini API request
    async makeGoogleRequest(model, messages, options = {}) {
        try {
            const apiKey = options.apiKey;
            if (!apiKey) {
                throw new Error('Google API key is required');
            }

            // Convert messages format for Gemini
            const contents = messages.map(msg => ({
                role: msg.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: msg.content }]
            }));

            const requestBody = {
                contents,
                generationConfig: {
                    maxOutputTokens: options.maxTokens || 1000,
                    temperature: options.temperature || 0.7
                }
            };

            const response = await fetch(
                `${this.providers.google.baseUrl}/models/${model}:generateContent?key=${apiKey}`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(requestBody)
                }
            );

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error?.message || `Google API error: ${response.status}`);
            }

            const data = await response.json();
            
            if (!data.candidates || data.candidates.length === 0) {
                throw new Error('No response generated');
            }

            const candidate = data.candidates[0];
            const content = candidate.content.parts[0].text;

            // Estimate token usage (Gemini doesn't always provide exact counts)
            const inputTokens = this.estimateTokens(messages.map(m => m.content).join(' '));
            const outputTokens = this.estimateTokens(content);

            return {
                success: true,
                content,
                usage: {
                    inputTokens,
                    outputTokens,
                    totalTokens: inputTokens + outputTokens
                },
                model,
                finishReason: candidate.finishReason
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Cohere API request
    async makeCohereRequest(model, messages, options = {}) {
        try {
            const apiKey = options.apiKey;
            if (!apiKey) {
                throw new Error('Cohere API key is required');
            }

            // Convert messages to Cohere format
            const chatHistory = messages.slice(0, -1).map(msg => ({
                role: msg.role === 'assistant' ? 'CHATBOT' : 'USER',
                message: msg.content
            }));

            const lastMessage = messages[messages.length - 1];

            const requestBody = {
                model,
                message: lastMessage.content,
                chat_history: chatHistory,
                max_tokens: options.maxTokens || 1000,
                temperature: options.temperature || 0.7
            };

            const response = await fetch(`${this.providers.cohere.baseUrl}/chat`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify(requestBody)
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || `Cohere API error: ${response.status}`);
            }

            const data = await response.json();
            
            // Estimate token usage
            const inputTokens = this.estimateTokens(messages.map(m => m.content).join(' '));
            const outputTokens = this.estimateTokens(data.text);

            return {
                success: true,
                content: data.text,
                usage: {
                    inputTokens,
                    outputTokens,
                    totalTokens: inputTokens + outputTokens
                },
                model,
                finishReason: data.finish_reason
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Transcribe audio using provider-specific APIs
    async transcribeAudio(userId, provider, audioData, options = {}) {
        try {
            // Check if user can make request (using a base model for transcription)
            const transcriptionModel = provider === 'openai' ? 'whisper-1' : 'transcription';
            const canMake = await this.creditsService.canMakeRequest(userId, transcriptionModel, provider);
            
            if (!canMake.allowed) {
                return {
                    success: false,
                    error: canMake.reason,
                    details: canMake
                };
            }

            let response;
            switch (provider) {
                case 'openai':
                    response = await this.transcribeWithOpenAI(audioData, options);
                    break;
                case 'google':
                    response = await this.transcribeWithGoogle(audioData, options);
                    break;
                default:
                    throw new Error(`Audio transcription not supported for provider: ${provider}`);
            }

            if (!response.success) {
                return response;
            }

            // Deduct credits for transcription (estimate 1 credit per request)
            const deduction = await this.creditsService.deductCredits(
                userId,
                transcriptionModel,
                provider,
                100, // Estimated input tokens for audio
                response.text.length / 4 // Rough estimate of output tokens
            );

            return {
                success: true,
                text: response.text,
                credits: deduction.success ? {
                    used: deduction.creditsUsed,
                    remaining: deduction.creditsRemaining
                } : null
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // OpenAI Whisper transcription
    async transcribeWithOpenAI(audioData, options = {}) {
        try {
            const apiKey = options.apiKey;
            if (!apiKey) {
                throw new Error('OpenAI API key is required');
            }

            // Convert base64 to blob
            const audioBlob = this.base64ToBlob(audioData, 'audio/webm');
            
            const formData = new FormData();
            formData.append('file', audioBlob, 'audio.webm');
            formData.append('model', 'whisper-1');
            formData.append('language', options.language || 'en');

            const response = await fetch(`${this.providers.openai.baseUrl}/audio/transcriptions`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                },
                body: formData
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error?.message || 'OpenAI Whisper API error');
            }

            const result = await response.json();
            return {
                success: true,
                text: result.text
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Google Speech-to-Text transcription
    async transcribeWithGoogle(audioData, options = {}) {
        try {
            const apiKey = options.apiKey;
            if (!apiKey) {
                throw new Error('Google API key is required');
            }

            const requestBody = {
                contents: [{
                    parts: [{
                        inline_data: {
                            mime_type: 'audio/webm',
                            data: audioData.split(',')[1] // Remove data:audio/webm;base64, prefix
                        }
                    }, {
                        text: 'Please transcribe this audio to text. Only return the transcribed text, nothing else.'
                    }]
                }],
                generationConfig: {
                    maxOutputTokens: 1000,
                    temperature: 0.1
                }
            };

            const response = await fetch(
                `${this.providers.google.baseUrl}/models/gemini-1.5-pro-latest:generateContent?key=${apiKey}`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify(requestBody)
                }
            );

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error?.message || 'Google transcription API error');
            }

            const result = await response.json();
            const text = result.candidates?.[0]?.content?.parts?.[0]?.text || 'No transcription available';

            return {
                success: true,
                text
            };
        } catch (error) {
            return {
                success: false,
                error: error.message
            };
        }
    }

    // Utility function to estimate tokens (rough approximation)
    estimateTokens(text) {
        // Rough estimation: 1 token ≈ 4 characters for English text
        return Math.ceil(text.length / 4);
    }

    // Utility function to convert base64 to blob
    base64ToBlob(base64, mimeType) {
        const byteCharacters = atob(base64.split(',')[1]);
        const byteNumbers = new Array(byteCharacters.length);
        
        for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        
        const byteArray = new Uint8Array(byteNumbers);
        return new Blob([byteArray], { type: mimeType });
    }

    // Get model information
    getModelInfo(provider, model) {
        const pricing = this.creditsService.getLLMPricing();
        const providerInfo = this.providers[provider];
        const modelPricing = pricing[provider]?.models[model];

        if (!providerInfo || !modelPricing) {
            return null;
        }

        return {
            id: model,
            name: model,
            provider,
            providerName: providerInfo.name,
            creditsPerRequest: modelPricing.creditsPerRequest,
            maxTokens: modelPricing.maxTokens,
            inputCostPer1K: modelPricing.inputCostPer1K,
            outputCostPer1K: modelPricing.outputCostPer1K,
            features: {
                streaming: providerInfo.supportsStreaming,
                images: providerInfo.supportsImages,
                audio: providerInfo.supportsAudio
            }
        };
    }

    // Validate API key for a provider
    async validateApiKey(provider, apiKey) {
        try {
            switch (provider) {
                case 'openai':
                    return await this.validateOpenAIKey(apiKey);
                case 'anthropic':
                    return await this.validateAnthropicKey(apiKey);
                case 'google':
                    return await this.validateGoogleKey(apiKey);
                case 'cohere':
                    return await this.validateCohereKey(apiKey);
                default:
                    return { valid: false, error: 'Unsupported provider' };
            }
        } catch (error) {
            return { valid: false, error: error.message };
        }
    }

    // Validate OpenAI API key
    async validateOpenAIKey(apiKey) {
        try {
            const response = await fetch(`${this.providers.openai.baseUrl}/models`, {
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                }
            });

            if (response.ok) {
                return { valid: true };
            } else {
                const error = await response.json();
                return { valid: false, error: error.error?.message || 'Invalid API key' };
            }
        } catch (error) {
            return { valid: false, error: error.message };
        }
    }

    // Validate Anthropic API key
    async validateAnthropicKey(apiKey) {
        try {
            const response = await fetch(`${this.providers.anthropic.baseUrl}/messages`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': apiKey,
                    'anthropic-version': '2023-06-01'
                },
                body: JSON.stringify({
                    model: 'claude-3-haiku',
                    max_tokens: 1,
                    messages: [{ role: 'user', content: 'test' }]
                })
            });

            if (response.ok || response.status === 400) { // 400 might be expected for minimal request
                return { valid: true };
            } else {
                const error = await response.json();
                return { valid: false, error: error.error?.message || 'Invalid API key' };
            }
        } catch (error) {
            return { valid: false, error: error.message };
        }
    }

    // Validate Google API key
    async validateGoogleKey(apiKey) {
        try {
            const response = await fetch(
                `${this.providers.google.baseUrl}/models?key=${apiKey}`
            );

            if (response.ok) {
                return { valid: true };
            } else {
                const error = await response.json();
                return { valid: false, error: error.error?.message || 'Invalid API key' };
            }
        } catch (error) {
            return { valid: false, error: error.message };
        }
    }

    // Validate Cohere API key
    async validateCohereKey(apiKey) {
        try {
            const response = await fetch(`${this.providers.cohere.baseUrl}/check-api-key`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                }
            });

            if (response.ok) {
                return { valid: true };
            } else {
                return { valid: false, error: 'Invalid API key' };
            }
        } catch (error) {
            return { valid: false, error: error.message };
        }
    }
}

module.exports = LLMService;
