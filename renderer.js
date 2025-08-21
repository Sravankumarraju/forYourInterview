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

// DOM elements
const elements = {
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
    checkUserAuthentication();
    loadSavedConfig();
    checkMicrophonePermission();
});

// Event listeners setup
function initializeEventListeners() {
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
    
    // Google login
    elements.googleLoginBtn.addEventListener('click', handleGoogleLogin);
    elements.logoutBtn.addEventListener('click', handleLogout);
    
    // Overlay mode listener
    window.electronAPI.onOverlayModeChanged((isOverlay) => {
        updateOverlayUI(isOverlay);
    });
}

// Authentication functions
async function checkUserAuthentication() {
    try {
        const user = await window.electronAPI.getCurrentUser();
        if (user) {
            showMainApp(user);
        } else {
            showLoginScreen();
        }
    } catch (error) {
        console.error('Error checking authentication:', error);
        showLoginScreen();
    }
}

async function handleGoogleLogin() {
    try {
        elements.googleLoginBtn.disabled = true;
        elements.googleLoginBtn.innerHTML = `
            <div class="loading"></div>
            Signing in...
        `;
        
        const result = await window.electronAPI.googleLogin();
        
        if (result.success && result.user) {
            showMainApp(result.user);
            showMessage('Successfully signed in with Google!', 'success');
        } else {
            throw new Error(result.error || 'Login failed');
        }
    } catch (error) {
        console.error('Google login error:', error);
        showMessage('Failed to sign in: ' + error.message, 'error');
        
        // Reset button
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
    elements.loginSection.classList.remove('hidden');
    elements.configSection.classList.add('hidden');
    elements.interviewSection.classList.add('hidden');
    elements.userInfo.classList.add('hidden');
}

function showMainApp(user) {
    elements.loginSection.classList.add('hidden');
    elements.configSection.classList.remove('hidden');
    elements.userInfo.classList.remove('hidden');
    
    // Update user info in title bar
    elements.userAvatar.src = user.picture || '';
    elements.userName.textContent = user.name || user.email || 'User';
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
    const messages = [
        {
            role: 'system',
            content: `You are an AI interview assistant. Based on the following resume, provide a concise, professional answer to the interview question. Keep responses under 150 words and focus on relevant experience and skills.\n\nResume:\n${currentConfig.resumeContent}`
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
    return result.choices?.[0]?.message?.content || 'No response generated';
}

async function generateWithGemini(question) {
    const prompt = `Based on the following resume, provide a concise, professional answer to this interview question. Keep the response under 150 words and focus on relevant experience and skills.

Resume:
${currentConfig.resumeContent}

Question: ${question}

Answer:`;
    
    const requestBody = {
        contents: [{
            parts: [{
                text: prompt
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
    return result.candidates?.[0]?.content?.parts?.[0]?.text || 'No response generated';
}

// UI updates
function displayResponse(question, answer) {
    // Clear welcome message if it exists
    const welcomeMessage = elements.responseText.querySelector('.welcome-message');
    if (welcomeMessage) {
        welcomeMessage.remove();
    }
    
    // Create new response container with enhanced styling
    const responseContainer = document.createElement('div');
    responseContainer.className = 'response-container';
    responseContainer.style.cssText = `
        margin-bottom: 20px;
        padding: 16px;
        background: linear-gradient(135deg, rgba(255, 255, 255, 0.08), rgba(255, 255, 255, 0.04));
        border-radius: 12px;
        border-left: 4px solid rgba(64, 150, 255, 0.7);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
        backdrop-filter: blur(10px);
        animation: slideIn 0.3s ease-out;
    `;
    
    // Add timestamp
    const timestamp = new Date().toLocaleTimeString();
    const timestampDiv = document.createElement('div');
    timestampDiv.style.cssText = `
        font-size: 10px;
        color: rgba(255, 255, 255, 0.5);
        margin-bottom: 8px;
        text-align: right;
    `;
    timestampDiv.textContent = timestamp;
    
    const questionDiv = document.createElement('div');
    questionDiv.className = 'question-text';
    questionDiv.style.cssText = `
        font-size: 13px;
        color: rgba(255, 255, 255, 0.8);
        font-weight: 600;
        margin-bottom: 12px;
        padding: 8px 12px;
        background: rgba(64, 150, 255, 0.1);
        border-radius: 8px;
        border-left: 3px solid rgba(64, 150, 255, 0.5);
    `;
    questionDiv.textContent = `❓ ${question}`;
    
    const answerDiv = document.createElement('div');
    answerDiv.className = 'response-text';
    answerDiv.style.cssText = `
        font-size: 13px;
        line-height: 1.6;
        color: rgba(255, 255, 255, 0.9);
        padding: 8px 12px;
        background: rgba(82, 196, 26, 0.05);
        border-radius: 8px;
        border-left: 3px solid rgba(82, 196, 26, 0.5);
        white-space: pre-wrap;
    `;
    answerDiv.textContent = `💡 ${answer}`;
    
    responseContainer.appendChild(timestampDiv);
    responseContainer.appendChild(questionDiv);
    responseContainer.appendChild(answerDiv);
    
    // Add to top of responses (latest first)
    if (elements.responseText.firstChild) {
        elements.responseText.insertBefore(responseContainer, elements.responseText.firstChild);
    } else {
        elements.responseText.appendChild(responseContainer);
    }
    
    // Scroll to top to show latest answer
    elements.responseArea.scrollTop = 0;
    
    // Add slide-in animation
    const style = document.createElement('style');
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
    if (!document.head.querySelector('style[data-animations]')) {
        style.setAttribute('data-animations', 'true');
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
    elements.responseText.innerHTML = `
        <div class="welcome-message" style="text-align: center; padding: 20px; color: rgba(255, 255, 255, 0.7);">
            <h3>🎯 AI Interview Assistant Ready</h3>
            <p>Click the microphone to start continuous recording mode.</p>
            <p>Ask questions naturally - I'll provide contextual answers based on your resume.</p>
        </div>
    `;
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
window.electronAPI.onUserLoggedOut(() => {
    hideUserInfo();
    showLoginSection();
    showMessage('Successfully signed out', 'success');
});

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
