// Application state
let isRecording = false;
let isContinuousMode = false;
let mediaRecorder = null;
let audioChunks = [];
let silenceTimer = null;
let currentConfig = {
    provider: 'openai',
    openaiApiKey: '',
    geminiApiKey: '',
    resumeContent: '',
    openaiModel: 'gpt-3.5-turbo',
    geminiModel: 'gemini-pro'
};

// Experience tracking utility functions
function generateSessionId() {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// Experience tracking system
let experienceData = {
    sessionId: generateSessionId(),
    startTime: Date.now(),
    interactions: [],
    contextHistory: [],
    userProfile: {
        responsePatterns: {},
        preferredTopics: [],
        difficultyLevel: 'medium',
        engagementScore: 0.5
    },
    realTimeMetrics: {
        averageResponseTime: 0,
        questionComplexity: 0,
        conversationFlow: 'good',
        adaptationNeeded: false
    }
};

// Experience scoring weights
const EXPERIENCE_WEIGHTS = {
    responseRelevance: 0.3,
    conversationFlow: 0.25,
    userEngagement: 0.2,
    questionComplexity: 0.15,
    adaptationSuccess: 0.1
};

// DOM elements
const elements = {
    // Activation
    activationSection: document.getElementById('activationSection'),
    activationCodeInput: document.getElementById('activationCodeInput'),
    activateBtn: document.getElementById('activateBtn'),
    skipActivationBtn: document.getElementById('skipActivationBtn'),
    getCodeLink: document.getElementById('getCodeLink'),
    
    // Login
    loginSection: document.getElementById('loginSection'),
    googleLoginBtn: document.getElementById('googleLoginBtn'),
    userInfo: document.getElementById('userInfo'),
    userAvatar: document.getElementById('userAvatar'),
    userName: document.getElementById('userName'),
    logoutBtn: document.getElementById('logoutBtn'),
    
    // Configuration
    aiProvider: document.getElementById('aiProvider'),
    openaiModel: document.getElementById('openaiModel'),
    geminiModel: document.getElementById('geminiModel'),
    openaiModelGroup: document.getElementById('openaiModelGroup'),
    geminiModelGroup: document.getElementById('geminiModelGroup'),
    openaiApiKeyGroup: document.getElementById('openaiApiKeyGroup'),
    geminiApiKeyGroup: document.getElementById('geminiApiKeyGroup'),
    openaiApiKey: document.getElementById('openaiApiKey'),
    geminiApiKey: document.getElementById('geminiApiKey'),
    resumeContent: document.getElementById('resumeContent'),
    fileUploadArea: document.getElementById('fileUploadArea'),
    fileInfo: document.getElementById('fileInfo'),
    fileName: document.getElementById('fileName'),
    startInterviewBtn: document.getElementById('startInterviewBtn'),
    
    // Interview
    micButton: document.getElementById('micButton'),
    statusIndicator: document.getElementById('statusIndicator'),
    responseArea: document.getElementById('responseArea'),
    responseText: document.getElementById('responseText'),
    backToConfigBtn: document.getElementById('backToConfigBtn'),
    clearResponseBtn: document.getElementById('clearResponseBtn'),
    continuousToggle: document.getElementById('continuousToggle'),
    audioVisualizer: document.getElementById('audioVisualizer'),
    
    // Sections
    configSection: document.getElementById('configSection'),
    interviewSection: document.getElementById('interviewSection'),
    messageArea: document.getElementById('messageArea'),
    
    // Window controls
    closeBtn: document.getElementById('closeBtn'),
    minimizeBtn: document.getElementById('minimizeBtn'),
    overlayBtn: document.getElementById('overlayBtn')
};

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    checkActivationStatus();
    loadSavedConfig();
    checkMicrophonePermission();
    setupWindowResizeHandling();
});

// Window resize handling
function setupWindowResizeHandling() {
    // Handle window resize events
    window.addEventListener('resize', handleWindowResize);
    
    // Initial layout calculation
    handleWindowResize();
}

function handleWindowResize() {
    // Ensure minimum dimensions are respected
    const minWidth = 400;
    const minHeight = 500;
    
    // Get current window dimensions
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;
    
    // Adjust layout based on window size
    if (windowWidth < 600) {
        // Compact mode for smaller windows
        document.body.classList.add('compact-mode');
    } else {
        document.body.classList.remove('compact-mode');
    }
    
    // Adjust questions/answers container layout for very small heights
    const questionsAnswersContainer = document.querySelector('.questions-answers-container');
    if (questionsAnswersContainer && windowHeight < 600) {
        questionsAnswersContainer.style.flexDirection = 'row';
        questionsAnswersContainer.style.gap = '8px';
    } else if (questionsAnswersContainer) {
        questionsAnswersContainer.style.flexDirection = 'column';
        questionsAnswersContainer.style.gap = '12px';
    }
    
    // Recalculate resizable areas if needed
    recalculateResizableAreas();
}

function recalculateResizableAreas() {
    // Ensure resizable areas don't exceed window bounds
    const questionsSection = document.getElementById('questionsSection');
    const answersSection = document.getElementById('answersSection');
    
    if (questionsSection && answersSection) {
        const containerHeight = window.innerHeight - 200; // Account for other UI elements
        const maxSectionHeight = Math.max(150, containerHeight / 2);
        
        // Reset any inline styles that might conflict
        questionsSection.style.maxHeight = `${maxSectionHeight}px`;
        answersSection.style.maxHeight = `${maxSectionHeight}px`;
    }
}

// Event listeners setup
function initializeEventListeners() {
    // Activation controls
    if (elements.activateBtn) {
        elements.activateBtn.addEventListener('click', handleActivation);
    }
    if (elements.skipActivationBtn) {
        elements.skipActivationBtn.addEventListener('click', skipActivation);
    }
    if (elements.getCodeLink) {
        elements.getCodeLink.addEventListener('click', openActivationCodePage);
    }
    if (elements.activationCodeInput) {
        // Auto-format activation code input - flexible formatting for variable length codes
        elements.activationCodeInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/[^A-Z0-9-]/g, '').toUpperCase();
            
            // Don't auto-format if user is typing a dash or if it already looks formatted
            if (value.includes('-') && value.startsWith('LLM-')) {
                // Just ensure it's uppercase and limit length
                e.target.value = value.substring(0, 30); // Allow up to 30 characters for longer codes
                return;
            }
            
            // Remove any existing dashes for processing
            let cleanValue = value.replace(/[^A-Z0-9]/g, '');
            
            // Ensure it starts with LLM
            if (cleanValue.length > 0 && !cleanValue.startsWith('LLM')) {
                // If user types something that doesn't start with LLM, prepend LLM
                if (cleanValue.length <= 20) { // Only if it's not too long
                    cleanValue = 'LLM' + cleanValue;
                }
            }
            
            // Format with dashes every 4 characters after LLM
            let formatted = '';
            if (cleanValue.length > 0) {
                formatted = cleanValue.substring(0, 3); // LLM
                let remaining = cleanValue.substring(3);
                
                // Add dashes every 4 characters
                for (let i = 0; i < remaining.length; i += 4) {
                    if (i > 0 || formatted.length > 3) {
                        formatted += '-';
                    }
                    formatted += remaining.substring(i, i + 4);
                }
            }
            
            // Limit to reasonable length (30 characters to accommodate longer codes)
            if (formatted.length > 30) {
                formatted = formatted.substring(0, 30);
            }
            
            e.target.value = formatted;
        });

        // Handle paste events - more flexible for different code formats
        elements.activationCodeInput.addEventListener('paste', (e) => {
            e.preventDefault();
            const paste = (e.clipboardData || window.clipboardData).getData('text');
            
            // If the pasted content already looks like a properly formatted activation code, use it as-is
            if (paste.match(/^LLM-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+-[A-Z0-9]+$/i)) {
                e.target.value = paste.toUpperCase().substring(0, 30);
                return;
            }
            
            // Otherwise, clean and format it
            const cleaned = paste.replace(/[^A-Z0-9]/g, '').toUpperCase();
            
            // Format the pasted content
            let formatted = '';
            if (cleaned.length >= 3) {
                // Check if it starts with LLM, if not prepend it
                let processValue = cleaned.startsWith('LLM') ? cleaned : 'LLM' + cleaned;
                
                formatted = processValue.substring(0, 3); // LLM
                let remaining = processValue.substring(3);
                
                // Add dashes every 4 characters
                for (let i = 0; i < remaining.length; i += 4) {
                    if (i > 0 || formatted.length > 3) {
                        formatted += '-';
                    }
                    formatted += remaining.substring(i, i + 4);
                }
            }
            
            // Limit to reasonable length
            if (formatted.length > 30) {
                formatted = formatted.substring(0, 30);
            }
            
            e.target.value = formatted;
        });

        // Enter key handling
        elements.activationCodeInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                handleActivation();
            }
        });
    }
    
    // Window controls
    elements.closeBtn.addEventListener('click', () => {
        window.electronAPI.closeWindow();
    });
    
    elements.minimizeBtn.addEventListener('click', () => {
        window.electronAPI.minimizeWindow();
    });
    
    elements.overlayBtn.addEventListener('click', async () => {
        const isOverlay = await window.electronAPI.toggleOverlayMode();
        updateOverlayUI(isOverlay);
    });
    
    // Configuration
    elements.aiProvider.addEventListener('change', handleProviderChange);
    elements.openaiModel.addEventListener('change', updateConfiguration);
    elements.geminiModel.addEventListener('change', updateConfiguration);
    elements.openaiApiKey.addEventListener('input', updateConfiguration);
    elements.geminiApiKey.addEventListener('input', updateConfiguration);
    elements.resumeContent.addEventListener('input', updateConfiguration);
    
    // File upload
    elements.fileUploadArea.addEventListener('click', selectResumeFile);
    elements.fileUploadArea.addEventListener('dragover', handleDragOver);
    elements.fileUploadArea.addEventListener('dragleave', handleDragLeave);
    elements.fileUploadArea.addEventListener('drop', handleFileDrop);
    
    // Google login
    const googleLoginBtn = document.getElementById('googleLoginBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    if (googleLoginBtn) {
        googleLoginBtn.addEventListener('click', handleGoogleLogin);
    }
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
    
    // Interview controls
    elements.startInterviewBtn.addEventListener('click', startInterview);
    elements.micButton.addEventListener('click', toggleRecording);
    elements.backToConfigBtn.addEventListener('click', backToConfig);
    elements.clearResponseBtn.addEventListener('click', clearResponse);
    elements.continuousToggle.addEventListener('click', toggleContinuousMode);
    
    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeyDown);
    
    // Overlay mode listener
    if (window.electronAPI && window.electronAPI.onOverlayModeChanged) {
        window.electronAPI.onOverlayModeChanged((isOverlay) => {
            updateOverlayUI(isOverlay);
        });
    }
}

// Activation functions
async function checkActivationStatus() {
    try {
        // Always show activation section first, then check status
        showActivationSection();
        
        // Check if electronAPI is available
        if (!window.electronAPI || !window.electronAPI.checkActivation) {
            console.warn('ElectronAPI not available, keeping activation section visible');
            return;
        }
        
        const isActivated = await window.electronAPI.checkActivation();
        if (isActivated) {
            // Hide activation section and show config directly
            if (elements.activationSection) {
                elements.activationSection.classList.add('hidden');
            }
            showConfigScreen();
        }
        // If not activated, keep activation section visible (already shown above)
    } catch (error) {
        console.error('Error checking activation status:', error);
        // On error, keep activation section visible (already shown above)
    }
}

function showActivationSection() {
    // Show activation section
    if (elements.activationSection) {
        elements.activationSection.classList.remove('hidden');
    }
    // Hide other sections
    if (elements.loginSection) {
        elements.loginSection.classList.add('hidden');
    }
    if (elements.configSection) {
        elements.configSection.classList.add('hidden');
    }
    if (elements.interviewSection) {
        elements.interviewSection.classList.add('hidden');
    }
}

async function handleActivation() {
    if (!elements.activationCodeInput || !elements.activateBtn) return;
    
    const code = elements.activationCodeInput.value.trim();
    if (!code) {
        showMessage('Please enter an activation code', 'error');
        return;
    }
    
    try {
        elements.activateBtn.disabled = true;
        elements.activateBtn.textContent = 'Activating...';
        
        const result = await window.electronAPI.activateWithCode(code);
        
        if (result.success) {
            showMessage('Successfully activated! Welcome to For Your Interview.', 'success');
            // Hide activation section and proceed to login
            elements.activationSection.classList.add('hidden');
            checkUserAuthentication();
        } else {
            throw new Error(result.error || 'Activation failed');
        }
    } catch (error) {
        console.error('Activation error:', error);
        showMessage(error.message || 'Activation failed. Please check your code and try again.', 'error');
    } finally {
        elements.activateBtn.disabled = false;
        elements.activateBtn.textContent = 'Activate';
    }
}

async function skipActivation() {
    try {
        const result = await window.electronAPI.skipActivation();
        if (result.success) {
            showMessage('Continuing with trial mode', 'success');
            // Hide activation section and proceed to login
            if (elements.activationSection) {
                elements.activationSection.classList.add('hidden');
            }
            checkUserAuthentication();
        } else {
            throw new Error(result.error || 'Failed to skip activation');
        }
    } catch (error) {
        console.error('Skip activation error:', error);
        showMessage(error.message || 'Failed to skip activation', 'error');
    }
}

function openActivationCodePage() {
    // Open the activation code page in the default browser
    window.electronAPI.openExternal('https://cluely.ai/activate');
}

// Authentication functions
async function checkUserAuthentication() {
    try {
        // Check if activation is already done first
        const storedCode = await window.electronAPI.getStoredActivationCode();
        if (storedCode) {
            // Already activated, skip login and go directly to configuration
            showConfigScreen();
        } else {
            // Not activated, let activation-handler.js handle the flow
            return;
        }
    } catch (error) {
        console.error('Error checking authentication:', error);
        // Let activation-handler.js handle the initial flow
    }
}

async function handleGoogleLogin() {
    try {
        elements.googleLoginBtn.disabled = true;
        elements.googleLoginBtn.innerHTML = `
            <div class="loading"></div>
            Opening browser...
        `;
        
        const result = await window.electronAPI.googleLogin();
        
        if (result.success && result.user) {
            showMainApp(result.user);
            showMessage('Successfully signed in with Google!', 'success');
        } else if (result.error && result.error.includes('cancelled')) {
            showMessage('Authentication was cancelled', 'info');
        } else {
            throw new Error(result.error || 'Login failed');
        }
    } catch (error) {
        console.error('Google login error:', error);
        
        // Show more user-friendly error messages
        let errorMessage = 'Failed to sign in';
        if (error.message.includes('network') || error.message.includes('fetch')) {
            errorMessage = 'Network error. Please check your internet connection.';
        } else if (error.message.includes('invalid_grant') || error.message.includes('authorization')) {
            errorMessage = 'Invalid authorization code. Please try again.';
        } else if (error.message.includes('cancelled')) {
            errorMessage = 'Authentication was cancelled';
        } else {
            errorMessage = `Authentication failed: ${error.message}`;
        }
        
        showMessage(errorMessage, 'error');
    } finally {
        // Reset button state
        elements.googleLoginBtn.disabled = false;
        elements.googleLoginBtn.innerHTML = `
            <svg class="google-icon" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            Continue with Google
        `;
    }
}

async function handleLogout() {
    try {
        await window.electronAPI.googleLogout();
        showLoginScreen();
        showMessage('Successfully signed out', 'success');
    } catch (error) {
        console.error('Logout error:', error);
        showMessage('Failed to sign out: ' + error.message, 'error');
    }
}

function showLoginScreen() {
    if (elements.loginSection) elements.loginSection.classList.remove('hidden');
    if (elements.configSection) elements.configSection.classList.add('hidden');
    if (elements.interviewSection) elements.interviewSection.classList.add('hidden');
    if (elements.userInfo) elements.userInfo.classList.add('hidden');
}

function showConfigScreen() {
    // Hide all other sections and show configuration
    const activationSection = document.getElementById('activationSection');
    if (activationSection) activationSection.classList.add('hidden');
    if (elements.loginSection) elements.loginSection.classList.add('hidden');
    if (elements.configSection) elements.configSection.classList.remove('hidden');
    if (elements.interviewSection) elements.interviewSection.classList.add('hidden');
}

function showMainApp(user) {
    if (elements.loginSection) elements.loginSection.classList.add('hidden');
    if (elements.configSection) elements.configSection.classList.remove('hidden');
    if (elements.userInfo) elements.userInfo.classList.remove('hidden');
    
    // Update user info in title bar
    if (elements.userAvatar) elements.userAvatar.src = user.picture || '';
    if (elements.userName) elements.userName.textContent = user.name || user.email || 'User';
}

// Configuration management
function handleProviderChange() {
    const provider = elements.aiProvider.value;
    
    // Show/hide model selection and API key fields based on provider
    if (provider === 'openai') {
        elements.openaiModelGroup.classList.remove('hidden');
        elements.geminiModelGroup.classList.add('hidden');
        elements.openaiApiKeyGroup.classList.remove('hidden');
        elements.geminiApiKeyGroup.classList.add('hidden');
    } else {
        elements.openaiModelGroup.classList.add('hidden');
        elements.geminiModelGroup.classList.remove('hidden');
        elements.openaiApiKeyGroup.classList.add('hidden');
        elements.geminiApiKeyGroup.classList.remove('hidden');
    }
    
    updateConfiguration();
}

function updateConfiguration() {
    currentConfig.provider = elements.aiProvider.value;
    currentConfig.openaiApiKey = elements.openaiApiKey.value.trim();
    currentConfig.geminiApiKey = elements.geminiApiKey.value.trim();
    currentConfig.resumeContent = elements.resumeContent.value.trim();
    
    // Update model selections
    if (currentConfig.provider === 'openai') {
        currentConfig.openaiModel = elements.openaiModel.value;
    } else {
        currentConfig.geminiModel = elements.geminiModel.value;
    }
    
    // Enable start button if all required fields are filled
    let isValid = false;
    if (currentConfig.provider === 'openai') {
        isValid = currentConfig.openaiApiKey && currentConfig.resumeContent;
    } else {
        isValid = currentConfig.geminiApiKey && currentConfig.resumeContent;
    }
    elements.startInterviewBtn.disabled = !isValid;
    
    // Save configuration
    saveConfig();
}

function saveConfig() {
    try {
        localStorage.setItem('cluely-config', JSON.stringify({
            provider: currentConfig.provider
            // Note: API key and resume content are not saved for security/privacy
        }));
    } catch (error) {
        console.error('Failed to save configuration:', error);
    }
}

function loadSavedConfig() {
    try {
        const saved = localStorage.getItem('cluely-config');
        if (saved) {
            const config = JSON.parse(saved);
            elements.aiProvider.value = config.provider || 'openai';
            // Don't restore resume content for security/privacy - always start fresh
            elements.resumeContent.value = '';
            handleProviderChange(); // Initialize UI based on provider
        } else {
            handleProviderChange(); // Initialize UI for default provider
        }
    } catch (error) {
        console.error('Failed to load configuration:', error);
        handleProviderChange(); // Initialize UI even if config loading fails
    }
}

// File handling
async function selectResumeFile() {
    try {
        const result = await window.electronAPI.selectResumeFile();
        if (result && !result.error) {
            handleFileContent(result);
        } else if (result && result.error) {
            showMessage(result.error, 'error');
        }
    } catch (error) {
        showMessage('Failed to select file: ' + error.message, 'error');
    }
}

function handleDragOver(e) {
    e.preventDefault();
    elements.fileUploadArea.classList.add('dragover');
}

function handleDragLeave(e) {
    e.preventDefault();
    elements.fileUploadArea.classList.remove('dragover');
}

function handleFileDrop(e) {
    e.preventDefault();
    elements.fileUploadArea.classList.remove('dragover');
    
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        const file = files[0];
        const allowedTypes = ['.pdf', '.doc', '.docx', '.txt'];
        const fileExtension = '.' + file.name.split('.').pop().toLowerCase();
        
        if (allowedTypes.includes(fileExtension)) {
            // For drag and drop, we'll read the file in the renderer process
            readDroppedFile(file);
        } else {
            showMessage('Unsupported file type. Please use PDF, DOC, DOCX, or TXT files.', 'error');
        }
    }
}

function readDroppedFile(file) {
    const reader = new FileReader();
    
    reader.onload = function(e) {
        if (file.type === 'text/plain') {
            handleFileContent({
                fileName: file.name,
                content: e.target.result,
                fileType: '.txt'
            });
        } else {
            showMessage('Drag and drop is only supported for text files. Please use the file selector for other formats.', 'error');
        }
    };
    
    reader.onerror = function() {
        showMessage('Failed to read file', 'error');
    };
    
    reader.readAsText(file);
}

function handleFileContent(fileData) {
    elements.fileName.textContent = `📄 ${fileData.fileName}`;
    elements.fileInfo.style.display = 'block';
    elements.resumeContent.value = fileData.content;
    updateConfiguration();
    showMessage(`Successfully loaded ${fileData.fileName}`, 'success');
}

// Interview mode
function startInterview() {
    elements.configSection.classList.add('hidden');
    elements.interviewSection.classList.remove('hidden');
    updateStatus('ready', 'Ready to record');
}

function backToConfig() {
    elements.interviewSection.classList.add('hidden');
    elements.configSection.classList.remove('hidden');
    stopRecording();
}

// Audio recording
async function checkMicrophonePermission() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach(track => track.stop());
    } catch (error) {
        showMessage('Microphone access is required for voice recording. Please grant permission.', 'error');
    }
}

async function toggleRecording() {
    if (isContinuousMode) {
        toggleContinuousMode();
    } else {
        if (isRecording) {
            stopRecording();
        } else {
            startRecording();
        }
    }
}

function toggleContinuousMode() {
    isContinuousMode = !isContinuousMode;
    
    if (isContinuousMode) {
        elements.continuousToggle.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="margin-right: 6px;">
                <path d="M6 6h4v12H6V6zm8 0h4v12h-4V6z"/>
            </svg>
            Stop Continuous
        `;
        elements.continuousToggle.classList.add('active');
        updateStatus('recording', 'Continuous mode active - Speak naturally');
        startContinuousRecording();
    } else {
        elements.continuousToggle.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" style="margin-right: 6px;">
                <path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/>
            </svg>
            Continuous Mode
        `;
        elements.continuousToggle.classList.remove('active');
        stopContinuousRecording();
        updateStatus('ready', 'Ready to record');
    }
}

async function startContinuousRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
            }
        });
        
        mediaRecorder = new MediaRecorder(stream, {
            mimeType: 'audio/webm;codecs=opus'
        });
        
        audioChunks = [];
        
        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                audioChunks.push(event.data);
            }
        };
        
        mediaRecorder.onstop = () => {
            if (isContinuousMode && audioChunks.length > 0) {
                processRecording();
                // Restart recording after processing
                setTimeout(() => {
                    if (isContinuousMode) {
                        startContinuousRecording();
                    }
                }, 1000);
            }
        };
        
        // Record in chunks for continuous processing
        mediaRecorder.start();
        isRecording = true;
        
        elements.micButton.classList.add('recording');
        elements.micButton.innerHTML = `
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
            </svg>
        `;
        
        // Auto-stop after 10 seconds to process and restart
        setTimeout(() => {
            if (isContinuousMode && mediaRecorder && mediaRecorder.state === 'recording') {
                mediaRecorder.stop();
            }
        }, 10000);
        
    } catch (error) {
        showMessage('Failed to start continuous recording: ' + error.message, 'error');
        isContinuousMode = false;
        toggleContinuousMode();
    }
}

function stopContinuousRecording() {
    if (mediaRecorder && isRecording) {
        mediaRecorder.stop();
        mediaRecorder.stream.getTracks().forEach(track => track.stop());
        isRecording = false;
        
        elements.micButton.classList.remove('recording');
        elements.micButton.innerHTML = `
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
            </svg>
        `;
    }
}

async function startRecording() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
            }
        });
        
        mediaRecorder = new MediaRecorder(stream, {
            mimeType: 'audio/webm;codecs=opus'
        });
        
        audioChunks = [];
        
        mediaRecorder.ondataavailable = (event) => {
            if (event.data.size > 0) {
                audioChunks.push(event.data);
            }
        };
        
        mediaRecorder.onstop = () => {
            processRecording();
        };
        
        mediaRecorder.start();
        isRecording = true;
        
        elements.micButton.classList.add('recording');
        elements.micButton.innerHTML = `
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                <path d="M6 6h12v12H6z"/>
            </svg>
        `;
        updateStatus('recording', 'Recording... Click to stop');
        
    } catch (error) {
        showMessage('Failed to start recording: ' + error.message, 'error');
    }
}

function stopRecording() {
    if (mediaRecorder && isRecording) {
        mediaRecorder.stop();
        mediaRecorder.stream.getTracks().forEach(track => track.stop());
        isRecording = false;
        
        elements.micButton.classList.remove('recording');
        elements.micButton.innerHTML = `
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
            </svg>
        `;
        updateStatus('processing', 'Processing...');
    }
}

async function processRecording() {
    try {
        if (audioChunks.length === 0) {
            updateStatus('ready', 'No audio recorded');
            return;
        }
        
        const audioBlob = new Blob(audioChunks, { type: 'audio/webm;codecs=opus' });
        
        // Convert to base64 for API transmission
        const base64Audio = await blobToBase64(audioBlob);
        
        // Transcribe audio
        const transcription = await transcribeAudio(base64Audio);
        
        if (transcription) {
            // Generate response
            const response = await generateResponse(transcription);
            displayResponse(transcription, response);
        }
        
        updateStatus('ready', 'Ready to record');
        
    } catch (error) {
        showMessage('Failed to process recording: ' + error.message, 'error');
        updateStatus('ready', 'Ready to record');
    }
}

// AI API integration
async function transcribeAudio(base64Audio) {
    updateStatus('processing', 'Transcribing audio...');
    
    try {
        if (currentConfig.provider === 'openai') {
            return await transcribeWithOpenAI(base64Audio);
        } else {
            return await transcribeWithGemini(base64Audio);
        }
    } catch (error) {
        throw new Error('Transcription failed: ' + error.message);
    }
}

async function transcribeWithOpenAI(base64Audio) {
    // Convert base64 to blob for FormData
    const audioBlob = base64ToBlob(base64Audio, 'audio/webm');
    
    const formData = new FormData();
    formData.append('file', audioBlob, 'audio.webm');
    formData.append('model', 'whisper-1');
    
    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${currentConfig.openaiApiKey}`
        },
        body: formData
    });
    
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'OpenAI Whisper API error');
    }
    
    const result = await response.json();
    return result.text;
}

async function transcribeWithGemini(base64Audio) {
    const requestBody = {
        contents: [{
            parts: [{
                inline_data: {
                    mime_type: 'audio/webm',
                    data: base64Audio.split(',')[1] // Remove data:audio/webm;base64, prefix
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
    
    // Use a model that supports audio (Gemini 1.5 Pro or later)
    const modelName = currentConfig.geminiModel === 'gemini-pro' ? 'gemini-1.5-pro-latest' : currentConfig.geminiModel;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${currentConfig.geminiApiKey}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'Gemini transcription API error');
    }
    
    const result = await response.json();
    return result.candidates?.[0]?.content?.parts?.[0]?.text || 'No transcription available';
}

async function generateResponse(question) {
    updateStatus('processing', 'Generating response...');
    
    try {
        if (currentConfig.provider === 'openai') {
            return await generateWithOpenAI(question);
        } else {
            return await generateWithGemini(question);
        }
    } catch (error) {
        throw new Error('Response generation failed: ' + error.message);
    }
}

async function generateWithOpenAI(question) {
    const startTime = Date.now();
    
    // Use dynamic prompt with real-time experience context
    const dynamicPrompt = buildDynamicPrompt(question);
    
    const messages = [
        {
            role: 'system',
            content: dynamicPrompt
        },
        {
            role: 'user',
            content: question
        }
    ];
    
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${currentConfig.openaiApiKey}`
        },
        body: JSON.stringify({
            model: currentConfig.openaiModel || 'gpt-3.5-turbo',
            messages: messages,
            max_tokens: 200,
            temperature: 0.7
        })
    });
    
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'OpenAI Chat API error');
    }
    
    const result = await response.json();
    const answer = result.choices?.[0]?.message?.content || 'No response generated';
    
    // Track the interaction with real-time experience data
    const responseTime = Date.now() - startTime;
    trackInteraction(question, answer, responseTime, {
        provider: 'openai',
        model: currentConfig.openaiModel,
        tokens: result.usage?.total_tokens || 0
    });
    
    return answer;
}

async function generateWithGemini(question) {
    const startTime = Date.now();
    
    // Use dynamic prompt with real-time experience context
    const dynamicPrompt = buildDynamicPrompt(question);
    
    const requestBody = {
        contents: [{
            parts: [{
                text: dynamicPrompt
            }]
        }],
        generationConfig: {
            maxOutputTokens: 200,
            temperature: 0.7
        }
    };
    
    const modelName = currentConfig.geminiModel || 'gemini-pro';
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${currentConfig.geminiApiKey}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message || 'Gemini API error');
    }
    
    const result = await response.json();
    const answer = result.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated';
    
    // Track the interaction with real-time experience data
    const responseTime = Date.now() - startTime;
    trackInteraction(question, answer, responseTime, {
        provider: 'gemini',
        model: currentConfig.geminiModel,
        tokens: 0 // Gemini doesn't provide token usage in response
    });
    
    return answer;
}

// UI updates
function displayResponse(question, answer) {
    // Get the Q&A content area
    const qaContent = document.getElementById('qaContent');
    
    // Clear welcome message if it exists
    const welcomeMessage = qaContent.querySelector('div[style*="text-align: center"]');
    if (welcomeMessage) welcomeMessage.remove();
    
    // Add timestamp
    const timestamp = new Date().toLocaleTimeString();
    
    // Create Q&A pair
    const qaPair = document.createElement('div');
    qaPair.className = 'qa-pair';
    qaPair.innerHTML = `
        <div class="qa-timestamp">${timestamp}</div>
        <div class="qa-question">
            <div class="qa-label">❓ Question</div>
            <div class="qa-content-text">${question}</div>
        </div>
        <div class="qa-answer">
            <div class="qa-label">💡 Answer</div>
            <div class="qa-content-text">${answer}</div>
        </div>
    `;
    
    // Add to top of the content area (latest first)
    if (qaContent.firstChild) {
        qaContent.insertBefore(qaPair, qaContent.firstChild);
    } else {
        qaContent.appendChild(qaPair);
    }
    
    // Scroll to top to show latest Q&A pair
    document.getElementById('qaSection').scrollTop = 0;
    
    // Add slide-in animation
    qaPair.style.animation = 'slideIn 0.3s ease-out';
    
    // Add slide-in animation keyframes if not already present
    if (!document.head.querySelector('style[data-animations]')) {
        const style = document.createElement('style');
        style.setAttribute('data-animations', 'true');
        style.textContent = `
            @keyframes slideIn {
                from {
                    opacity: 0;
                    transform: translateY(-10px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }
        `;
        document.head.appendChild(style);
    }
}

function updateStatus(type, message) {
    elements.statusIndicator.className = `status-indicator status-${type}`;
    
    // Add processing dots for processing status
    if (type === 'processing') {
        elements.statusIndicator.innerHTML = `
            ${message}
            <span class="processing-dots">
                <span class="processing-dot"></span>
                <span class="processing-dot"></span>
                <span class="processing-dot"></span>
            </span>
        `;
    } else {
        elements.statusIndicator.textContent = message;
    }
    
    // Control audio visualizer - only show during actual recording
    if (type === 'recording') {
        elements.audioVisualizer.classList.add('active');
    } else {
        elements.audioVisualizer.classList.remove('active');
    }
}

function clearResponse() {
    // Clear Q&A content
    const qaContent = document.getElementById('qaContent');
    if (qaContent) {
        qaContent.innerHTML = `
            <div style="text-align: center; padding: 20px; color: rgba(255, 255, 255, 0.5); font-size: 11px;">
                Your questions and AI responses will appear here...
            </div>
        `;
    }
    
    // Also clear the old response area if it exists (for backward compatibility)
    if (elements.responseText) {
        elements.responseText.innerHTML = `
            <div class="welcome-message" style="text-align: center; padding: 20px; color: rgba(255, 255, 255, 0.7);">
                <h3>🎯 AI Interview Assistant Ready</h3>
                <p>Click the microphone to start continuous recording mode.</p>
                <p>Ask questions naturally - I'll provide contextual answers based on your resume.</p>
            </div>
        `;
    }
}

function updateOverlayUI(isOverlay) {
    if (isOverlay) {
        document.body.classList.add('overlay-mode');
        elements.overlayBtn.style.background = '#ff4d4f';
    } else {
        document.body.classList.remove('overlay-mode');
        elements.overlayBtn.style.background = '#28ca42';
    }
}

function showMessage(message, type) {
    const messageDiv = document.createElement('div');
    messageDiv.className = type === 'error' ? 'error-message' : 'success-message';
    messageDiv.textContent = message;
    
    elements.messageArea.innerHTML = '';
    elements.messageArea.appendChild(messageDiv);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (elements.messageArea.contains(messageDiv)) {
            elements.messageArea.removeChild(messageDiv);
        }
    }, 5000);
}

// Keyboard shortcuts
function handleKeyDown(event) {
    // Spacebar for recording (only in interview mode)
    if (event.code === 'Space' && !elements.interviewSection.classList.contains('hidden')) {
        event.preventDefault();
        toggleRecording();
    }
    
    // Escape to go back to config
    if (event.code === 'Escape' && !elements.interviewSection.classList.contains('hidden')) {
        backToConfig();
    }
}

// Experience tracking functions
function trackInteraction(question, answer, responseTime, metadata = {}) {
    const interaction = {
        id: generateInteractionId(),
        timestamp: Date.now(),
        question: question,
        answer: answer,
        responseTime: responseTime,
        questionComplexity: analyzeQuestionComplexity(question),
        answerRelevance: analyzeAnswerRelevance(question, answer),
        userEngagement: calculateUserEngagement(),
        metadata: metadata
    };
    
    experienceData.interactions.push(interaction);
    updateContextHistory(interaction);
    updateUserProfile(interaction);
    updateRealTimeMetrics(interaction);
    
    // Keep only last 50 interactions for performance
    if (experienceData.interactions.length > 50) {
        experienceData.interactions = experienceData.interactions.slice(-50);
    }
    
    return interaction;
}

function generateInteractionId() {
    return 'int_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
}

function analyzeQuestionComplexity(question) {
    const complexityIndicators = {
        technical: /\b(algorithm|architecture|design pattern|database|api|framework|optimization|scalability)\b/i,
        behavioral: /\b(tell me about|describe|experience|situation|challenge|conflict|leadership)\b/i,
        analytical: /\b(how would you|what if|analyze|solve|approach|strategy)\b/i,
        specific: /\b(specific|particular|exact|precise|detailed)\b/i
    };
    
    let complexity = 0.3; // Base complexity
    const wordCount = question.split(' ').length;
    
    // Word count factor
    if (wordCount > 20) complexity += 0.3;
    else if (wordCount > 10) complexity += 0.2;
    else complexity += 0.1;
    
    // Content complexity
    Object.keys(complexityIndicators).forEach(type => {
        if (complexityIndicators[type].test(question)) {
            complexity += 0.2;
        }
    });
    
    return Math.min(complexity, 1.0);
}

function analyzeAnswerRelevance(question, answer) {
    // Simple relevance scoring based on keyword overlap and length appropriateness
    const questionWords = question.toLowerCase().split(/\W+/).filter(w => w.length > 3);
    const answerWords = answer.toLowerCase().split(/\W+/).filter(w => w.length > 3);
    
    const overlap = questionWords.filter(word => answerWords.includes(word)).length;
    const keywordRelevance = questionWords.length > 0 ? overlap / questionWords.length : 0;
    
    // Length appropriateness (150 words is target)
    const answerLength = answer.split(' ').length;
    const lengthScore = answerLength > 50 && answerLength < 200 ? 1.0 : 
                       answerLength > 20 && answerLength < 250 ? 0.8 : 0.6;
    
    return (keywordRelevance * 0.6 + lengthScore * 0.4);
}

function calculateUserEngagement() {
    const recentInteractions = experienceData.interactions.slice(-5);
    if (recentInteractions.length === 0) return 0.5;
    
    const avgResponseTime = recentInteractions.reduce((sum, int) => sum + int.responseTime, 0) / recentInteractions.length;
    const avgComplexity = recentInteractions.reduce((sum, int) => sum + int.questionComplexity, 0) / recentInteractions.length;
    
    // Engagement based on response time and question complexity progression
    let engagement = 0.5;
    
    // Faster responses to complex questions indicate higher engagement
    if (avgResponseTime < 3000 && avgComplexity > 0.6) engagement += 0.3;
    else if (avgResponseTime < 5000 && avgComplexity > 0.4) engagement += 0.2;
    else if (avgResponseTime > 10000) engagement -= 0.2;
    
    return Math.max(0.1, Math.min(1.0, engagement));
}

function updateContextHistory(interaction) {
    const contextEntry = {
        timestamp: interaction.timestamp,
        questionType: categorizeQuestion(interaction.question),
        complexity: interaction.questionComplexity,
        relevance: interaction.answerRelevance,
        responseTime: interaction.responseTime
    };
    
    experienceData.contextHistory.push(contextEntry);
    
    // Keep only last 20 context entries
    if (experienceData.contextHistory.length > 20) {
        experienceData.contextHistory = experienceData.contextHistory.slice(-20);
    }
}

function categorizeQuestion(question) {
    const categories = {
        technical: /\b(code|programming|algorithm|database|api|framework|technology|system)\b/i,
        behavioral: /\b(tell me|describe|experience|situation|time when|challenge|conflict)\b/i,
        analytical: /\b(how would|what if|analyze|solve|approach|design|strategy)\b/i,
        background: /\b(background|education|previous|career|journey|why)\b/i,
        situational: /\b(if you were|imagine|scenario|hypothetical|what would you do)\b/i
    };
    
    for (const [category, pattern] of Object.entries(categories)) {
        if (pattern.test(question)) {
            return category;
        }
    }
    
    return 'general';
}

function updateUserProfile(interaction) {
    const questionType = categorizeQuestion(interaction.question);
    
    // Update response patterns
    if (!experienceData.userProfile.responsePatterns[questionType]) {
        experienceData.userProfile.responsePatterns[questionType] = {
            count: 0,
            avgRelevance: 0,
            avgResponseTime: 0,
            avgComplexity: 0
        };
    }
    
    const pattern = experienceData.userProfile.responsePatterns[questionType];
    pattern.count++;
    pattern.avgRelevance = (pattern.avgRelevance * (pattern.count - 1) + interaction.answerRelevance) / pattern.count;
    pattern.avgResponseTime = (pattern.avgResponseTime * (pattern.count - 1) + interaction.responseTime) / pattern.count;
    pattern.avgComplexity = (pattern.avgComplexity * (pattern.count - 1) + interaction.questionComplexity) / pattern.count;
    
    // Update preferred topics
    if (interaction.answerRelevance > 0.7) {
        if (!experienceData.userProfile.preferredTopics.includes(questionType)) {
            experienceData.userProfile.preferredTopics.push(questionType);
        }
    }
    
    // Update difficulty level
    const recentComplexity = experienceData.interactions.slice(-10).reduce((sum, int) => sum + int.questionComplexity, 0) / Math.min(10, experienceData.interactions.length);
    if (recentComplexity > 0.7) {
        experienceData.userProfile.difficultyLevel = 'hard';
    } else if (recentComplexity > 0.4) {
        experienceData.userProfile.difficultyLevel = 'medium';
    } else {
        experienceData.userProfile.difficultyLevel = 'easy';
    }
    
    // Update engagement score
    experienceData.userProfile.engagementScore = calculateUserEngagement();
}

function updateRealTimeMetrics(interaction) {
    const recentInteractions = experienceData.interactions.slice(-10);
    
    // Update average response time
    experienceData.realTimeMetrics.averageResponseTime = 
        recentInteractions.reduce((sum, int) => sum + int.responseTime, 0) / recentInteractions.length;
    
    // Update question complexity
    experienceData.realTimeMetrics.questionComplexity = 
        recentInteractions.reduce((sum, int) => sum + int.questionComplexity, 0) / recentInteractions.length;
    
    // Update conversation flow
    const recentRelevance = recentInteractions.slice(-3).reduce((sum, int) => sum + int.answerRelevance, 0) / Math.min(3, recentInteractions.length);
    if (recentRelevance > 0.8) {
        experienceData.realTimeMetrics.conversationFlow = 'excellent';
    } else if (recentRelevance > 0.6) {
        experienceData.realTimeMetrics.conversationFlow = 'good';
    } else if (recentRelevance > 0.4) {
        experienceData.realTimeMetrics.conversationFlow = 'fair';
    } else {
        experienceData.realTimeMetrics.conversationFlow = 'poor';
    }
    
    // Check if adaptation is needed
    experienceData.realTimeMetrics.adaptationNeeded = 
        recentRelevance < 0.5 || experienceData.realTimeMetrics.averageResponseTime > 8000;
}

function buildDynamicPrompt(question) {
    const basePrompt = `You are an AI interview assistant. Based on the following resume and real-time conversation context, provide a concise, professional answer to the interview question.`;
    
    // Add experience-based context
    const contextPrompt = buildExperienceContext();
    
    // Add adaptive instructions
    const adaptivePrompt = buildAdaptiveInstructions();
    
    // Combine all parts
    return `${basePrompt}\n\n${contextPrompt}\n\n${adaptivePrompt}\n\nResume:\n${currentConfig.resumeContent}\n\nQuestion: ${question}\n\nAnswer:`;
}

function buildExperienceContext() {
    const recentInteractions = experienceData.interactions.slice(-5);
    const userProfile = experienceData.userProfile;
    const metrics = experienceData.realTimeMetrics;
    
    let context = "CONVERSATION CONTEXT:\n";
    
    // Add interaction history
    if (recentInteractions.length > 0) {
        context += `- Recent interaction patterns: ${recentInteractions.length} questions covered\n`;
        context += `- Question types discussed: ${[...new Set(recentInteractions.map(int => categorizeQuestion(int.question)))].join(', ')}\n`;
        context += `- Average response relevance: ${(recentInteractions.reduce((sum, int) => sum + int.answerRelevance, 0) / recentInteractions.length * 100).toFixed(0)}%\n`;
    }
    
    // Add user profile insights
    context += `- User engagement level: ${userProfile.engagementScore > 0.7 ? 'High' : userProfile.engagementScore > 0.4 ? 'Medium' : 'Low'}\n`;
    context += `- Preferred difficulty: ${userProfile.difficultyLevel}\n`;
    
    if (userProfile.preferredTopics.length > 0) {
        context += `- Strong areas: ${userProfile.preferredTopics.join(', ')}\n`;
    }
    
    // Add real-time metrics
    context += `- Conversation flow: ${metrics.conversationFlow}\n`;
    context += `- Current question complexity: ${(metrics.questionComplexity * 100).toFixed(0)}%\n`;
    
    return context;
}

function buildAdaptiveInstructions() {
    const metrics = experienceData.realTimeMetrics;
    const userProfile = experienceData.userProfile;
    
    let instructions = "ADAPTIVE RESPONSE GUIDELINES:\n";
    
    // Adapt based on conversation flow
    if (metrics.conversationFlow === 'poor') {
        instructions += "- Focus on clearer, more direct answers with specific examples\n";
        instructions += "- Use simpler language and shorter sentences\n";
    } else if (metrics.conversationFlow === 'excellent') {
        instructions += "- Provide more detailed insights and advanced concepts\n";
        instructions += "- Include industry best practices and forward-thinking perspectives\n";
    }
    
    // Adapt based on engagement
    if (userProfile.engagementScore < 0.4) {
        instructions += "- Make responses more engaging with concrete examples\n";
        instructions += "- Ask follow-up questions to encourage interaction\n";
    } else if (userProfile.engagementScore > 0.7) {
        instructions += "- Provide comprehensive answers with multiple perspectives\n";
        instructions += "- Include advanced technical details where appropriate\n";
    }
    
    // Adapt based on difficulty level
    if (userProfile.difficultyLevel === 'hard') {
        instructions += "- Include advanced concepts and technical depth\n";
        instructions += "- Reference industry standards and best practices\n";
    } else if (userProfile.difficultyLevel === 'easy') {
        instructions += "- Keep explanations simple and accessible\n";
        instructions += "- Focus on fundamental concepts and basic examples\n";
    }
    
    // Adaptation needed flag
    if (metrics.adaptationNeeded) {
        instructions += "- IMPORTANT: Previous responses may not have been optimal. Adjust approach significantly.\n";
        instructions += "- Focus on relevance and clarity over complexity\n";
    }
    
    instructions += "\nKeep responses under 150 words and focus on relevant experience and skills.";
    
    return instructions;
}

// Utility functions
function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
}

function base64ToBlob(base64, mimeType) {
    const byteCharacters = atob(base64.split(',')[1]);
    const byteNumbers = new Array(byteCharacters.length);
    
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    
    const byteArray = new Uint8Array(byteNumbers);
    return new Blob([byteArray], { type: mimeType });
}

// Listen for logout events from main process
if (window.electronAPI && window.electronAPI.onUserLoggedOut) {
    window.electronAPI.onUserLoggedOut(() => {
        hideUserInfo();
        showLoginSection();
        showMessage('Successfully signed out', 'success');
    });
}

// Helper functions for UI state management
function hideUserInfo() {
    const userInfo = document.getElementById('userInfo');
    if (userInfo) {
        userInfo.classList.add('hidden');
    }
}

function showLoginSection() {
    const loginSection = document.getElementById('loginSection');
    const configSection = document.getElementById('configSection');
    const interviewSection = document.getElementById('interviewSection');
    
    if (loginSection) loginSection.classList.remove('hidden');
    if (configSection) configSection.classList.add('hidden');
    if (interviewSection) interviewSection.classList.add('hidden');
}

// Error handling
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
    showMessage('An unexpected error occurred. Please try again.', 'error');
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    showMessage('An unexpected error occurred. Please try again.', 'error');
});
