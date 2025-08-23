// Activation form logic
let isActivating = false;

// DOM elements
const elements = {
    form: document.getElementById('activationForm'),
    codeInput: document.getElementById('activationCode'),
    activateBtn: document.getElementById('activateBtn'),
    skipBtn: document.getElementById('skipBtn'),
    loadingSpinner: document.getElementById('loadingSpinner'),
    errorMessage: document.getElementById('errorMessage'),
    successMessage: document.getElementById('successMessage'),
    getCodeLink: document.getElementById('getCodeLink'),
    btnText: document.querySelector('.btn-text')
};

// Initialize activation form
document.addEventListener('DOMContentLoaded', () => {
    initializeEventListeners();
    focusCodeInput();
    checkExistingActivation();
});

function initializeEventListeners() {
    // Form submission
    elements.form.addEventListener('submit', handleActivation);
    
    // Skip button
    elements.skipBtn.addEventListener('click', handleSkip);
    
    // Get code link
    elements.getCodeLink.addEventListener('click', handleGetCode);
    
    // Auto-format activation code input
    elements.codeInput.addEventListener('input', formatActivationCode);
    elements.codeInput.addEventListener('paste', handlePaste);
    
    // Enter key handling
    elements.codeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !isActivating) {
            handleActivation(e);
        }
    });
}

function focusCodeInput() {
    // Focus on the activation code input
    setTimeout(() => {
        elements.codeInput.focus();
    }, 100);
}

async function checkExistingActivation() {
    try {
        // Check if there's already an activation code stored
        const existingCode = await window.electronAPI.getStoredActivationCode();
        if (existingCode) {
            showMessage('Checking existing activation...', 'info');
            const result = await window.electronAPI.validateActivationCode(existingCode);
            if (result.success) {
                showSuccess('Account already activated!');
                setTimeout(() => {
                    window.electronAPI.closeActivationWindow();
                }, 1500);
            } else {
                // Invalid stored code, clear it
                await window.electronAPI.clearStoredActivationCode();
            }
        }
    } catch (error) {
        console.error('Error checking existing activation:', error);
    }
}

async function handleActivation(e) {
    e.preventDefault();
    
    if (isActivating) return;
    
    const code = elements.codeInput.value.trim();
    
    if (!code) {
        showError('Please enter an activation code');
        return;
    }
    
    if (!isValidCodeFormat(code)) {
        showError('Invalid code format. Please use: LLM-XXXX-XXXX-XXXX-XXXX');
        return;
    }
    
    try {
        setActivatingState(true);
        showMessage('Validating activation code...', 'info');
        
        const result = await window.electronAPI.validateActivationCode(code);
        
        if (result.success) {
            showSuccess('Activation successful! Welcome to For Your Interview!');
            
            // Store the activation code
            await window.electronAPI.storeActivationCode(code);
            
            // Open main window after successful activation
            setTimeout(async () => {
                await window.electronAPI.openMainWindow();
            }, 2000);
        } else {
            showError(result.error || 'Invalid activation code. Please check and try again.');
        }
    } catch (error) {
        console.error('Activation error:', error);
        showError('Activation failed. Please check your internet connection and try again.');
    } finally {
        setActivatingState(false);
    }
}

async function handleSkip() {
    try {
        const result = await window.electronAPI.showSkipConfirmation();
        if (result.confirmed) {
            // Set trial mode
            await window.electronAPI.setTrialMode();
            window.electronAPI.closeActivationWindow();
        }
    } catch (error) {
        console.error('Skip error:', error);
        // Fallback: just close the window
        window.electronAPI.closeActivationWindow();
    }
}

function handleGetCode(e) {
    e.preventDefault();
    // Open the website to get activation code
    window.electronAPI.openExternalURL('https://foryourinterview.com/pricing');
}

function formatActivationCode(e) {
    let value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    
    // Auto-format with dashes
    if (value.length > 3) {
        value = value.substring(0, 3) + '-' + value.substring(3);
    }
    if (value.length > 8) {
        value = value.substring(0, 8) + '-' + value.substring(8);
    }
    if (value.length > 13) {
        value = value.substring(0, 13) + '-' + value.substring(13);
    }
    if (value.length > 18) {
        value = value.substring(0, 18) + '-' + value.substring(18);
    }
    
    // Limit to 24 characters (LLM-XXXX-XXXX-XXXX-XXXX)
    if (value.length > 24) {
        value = value.substring(0, 24);
    }
    
    e.target.value = value;
}

function handlePaste(e) {
    e.preventDefault();
    const paste = (e.clipboardData || window.clipboardData).getData('text');
    const cleaned = paste.toUpperCase().replace(/[^A-Z0-9]/g, '');
    
    // Format the pasted content
    let formatted = '';
    if (cleaned.length >= 3) {
        formatted = cleaned.substring(0, 3);
        if (cleaned.length > 3) formatted += '-' + cleaned.substring(3, 7);
        if (cleaned.length > 7) formatted += '-' + cleaned.substring(7, 11);
        if (cleaned.length > 11) formatted += '-' + cleaned.substring(11, 15);
        if (cleaned.length > 15) formatted += '-' + cleaned.substring(15, 19);
    } else {
        formatted = cleaned;
    }
    
    elements.codeInput.value = formatted.substring(0, 24);
}

function isValidCodeFormat(code) {
    // Check if code matches LLM-XXXX-XXXX-XXXX-XXXX pattern
    const pattern = /^LLM-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
    return pattern.test(code);
}

function setActivatingState(activating) {
    isActivating = activating;
    elements.activateBtn.disabled = activating;
    elements.skipBtn.disabled = activating;
    elements.codeInput.disabled = activating;
    
    if (activating) {
        elements.btnText.style.display = 'none';
        elements.loadingSpinner.style.display = 'inline-block';
    } else {
        elements.btnText.style.display = 'inline';
        elements.loadingSpinner.style.display = 'none';
    }
}

function showMessage(message, type) {
    hideAllMessages();
    
    if (type === 'error') {
        elements.errorMessage.textContent = message;
        elements.errorMessage.style.display = 'block';
    } else if (type === 'success') {
        elements.successMessage.textContent = message;
        elements.successMessage.style.display = 'block';
    } else {
        // Info message - show in success style but different color
        elements.successMessage.textContent = message;
        elements.successMessage.style.display = 'block';
        elements.successMessage.style.background = 'rgba(64, 150, 255, 0.1)';
        elements.successMessage.style.borderColor = 'rgba(64, 150, 255, 0.3)';
        elements.successMessage.style.color = '#69b1ff';
    }
}

function showError(message) {
    showMessage(message, 'error');
    // Shake animation for error
    elements.codeInput.style.animation = 'shake 0.5s ease-in-out';
    setTimeout(() => {
        elements.codeInput.style.animation = '';
    }, 500);
}

function showSuccess(message) {
    showMessage(message, 'success');
    // Reset success message styles
    elements.successMessage.style.background = 'rgba(82, 196, 26, 0.1)';
    elements.successMessage.style.borderColor = 'rgba(82, 196, 26, 0.3)';
    elements.successMessage.style.color = '#73d13d';
}

function hideAllMessages() {
    elements.errorMessage.style.display = 'none';
    elements.successMessage.style.display = 'none';
}

// Add shake animation CSS
const style = document.createElement('style');
style.textContent = `
    @keyframes shake {
        0%, 100% { transform: translateX(0); }
        10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); }
        20%, 40%, 60%, 80% { transform: translateX(5px); }
    }
`;
document.head.appendChild(style);

// Handle window close
window.addEventListener('beforeunload', () => {
    // Clean up any ongoing operations
    isActivating = false;
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Escape key to close
    if (e.key === 'Escape') {
        window.electronAPI.closeActivationWindow();
    }
    
    // Ctrl/Cmd + V for paste (additional paste handling)
    if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        // Let the default paste handler work, then format
        setTimeout(() => {
            const event = new Event('input');
            elements.codeInput.dispatchEvent(event);
        }, 10);
    }
});
