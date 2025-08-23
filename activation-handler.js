// Activation Handler for Main Application
// This handles the activation flow when running in the main Electron app

document.addEventListener('DOMContentLoaded', () => {
    // Check if we're in Electron environment
    if (typeof window.electronAPI === 'undefined') {
        console.log('Not in Electron environment, showing activation section');
        return;
    }

    // Get DOM elements
    const activationSection = document.getElementById('activationSection');
    const loginSection = document.getElementById('loginSection');
    const configSection = document.getElementById('configSection');
    const activationCodeInput = document.getElementById('activationCodeInput');
    const activateBtn = document.getElementById('activateBtn');
    const skipActivationBtn = document.getElementById('skipActivationBtn');
    const getCodeLink = document.getElementById('getCodeLink');
    const messageArea = document.getElementById('messageArea');

    // Auto-format activation code input
    if (activationCodeInput) {
        activationCodeInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/[^A-Z0-9]/g, '').toUpperCase();
            
            // Ensure it starts with LLM
            if (value.length > 0 && !value.startsWith('LLM')) {
                // If user types something that doesn't start with LLM, prepend LLM
                if (value.length <= 16) { // Only if it's not too long
                    value = 'LLM' + value;
                }
            }
            
            // Format as LLM-XXXX-XXXX-XXXX-XXXX (3-4-4-4-4 pattern)
            let formatted = '';
            if (value.length > 0) {
                formatted = value.substring(0, 3); // LLM
                if (value.length > 3) {
                    formatted += '-' + value.substring(3, 7); // First 4 chars after LLM
                }
                if (value.length > 7) {
                    formatted += '-' + value.substring(7, 11); // Second 4 chars
                }
                if (value.length > 11) {
                    formatted += '-' + value.substring(11, 15); // Third 4 chars
                }
                if (value.length > 15) {
                    formatted += '-' + value.substring(15, 19); // Fourth 4 chars
                }
            }
            
            // Limit to 24 characters total (LLM-XXXX-XXXX-XXXX-XXXX)
            if (formatted.length > 24) {
                formatted = formatted.substring(0, 24);
            }
            
            e.target.value = formatted;
        });

        // Handle paste events
        activationCodeInput.addEventListener('paste', (e) => {
            e.preventDefault();
            const paste = (e.clipboardData || window.clipboardData).getData('text');
            const cleaned = paste.replace(/[^A-Z0-9]/g, '').toUpperCase();
            
            // Format the pasted content
            let formatted = '';
            if (cleaned.length >= 3) {
                // Check if it starts with LLM, if not prepend it
                let processValue = cleaned.startsWith('LLM') ? cleaned : 'LLM' + cleaned;
                
                formatted = processValue.substring(0, 3); // LLM
                if (processValue.length > 3) {
                    formatted += '-' + processValue.substring(3, 7);
                }
                if (processValue.length > 7) {
                    formatted += '-' + processValue.substring(7, 11);
                }
                if (processValue.length > 11) {
                    formatted += '-' + processValue.substring(11, 15);
                }
                if (processValue.length > 15) {
                    formatted += '-' + processValue.substring(15, 19);
                }
            }
            
            // Limit to 24 characters
            if (formatted.length > 24) {
                formatted = formatted.substring(0, 24);
            }
            
            e.target.value = formatted;
        });
    }

    // Handle activation button click
    if (activateBtn) {
        activateBtn.addEventListener('click', async () => {
            const code = activationCodeInput.value.trim();
            
            if (!code) {
                showMessage('Please enter an activation code', 'error');
                return;
            }
            
            if (!isValidActivationCode(code)) {
                showMessage('Please enter a valid activation code in format: LLM-XXXX-XXXX-XXXX-XXXX', 'error');
                return;
            }
            
            try {
                activateBtn.disabled = true;
                activateBtn.innerHTML = '<div class="loading"></div> Activating...';
                
                const result = await window.electronAPI.activateWithCode(code);
                
                if (result.success) {
                    showMessage('Activation successful!', 'success');
                    
                    // Hide activation section and show configuration section directly
                    setTimeout(() => {
                        activationSection.classList.add('hidden');
                        const configSection = document.getElementById('configSection');
                        if (configSection) {
                            configSection.classList.remove('hidden');
                        }
                    }, 1500);
                } else {
                    showMessage(result.error || 'Invalid activation code', 'error');
                }
            } catch (error) {
                console.error('Activation error:', error);
                showMessage('Activation failed. Please try again.', 'error');
            } finally {
                activateBtn.disabled = false;
                activateBtn.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                    </svg>
                    Activate Account
                `;
            }
        });
    }

    // Handle skip activation button click
    if (skipActivationBtn) {
        skipActivationBtn.addEventListener('click', async () => {
            try {
                const result = await window.electronAPI.skipActivation();
                if (result.success) {
                    showMessage('Trial mode activated!', 'success');
                    
                    // Hide activation section and show configuration section directly
                    setTimeout(() => {
                        activationSection.classList.add('hidden');
                        const configSection = document.getElementById('configSection');
                        if (configSection) {
                            configSection.classList.remove('hidden');
                        }
                    }, 1500);
                } else {
                    showMessage(result.error || 'Failed to activate trial mode', 'error');
                }
            } catch (error) {
                console.error('Skip activation error:', error);
                showMessage('Failed to activate trial mode', 'error');
            }
        });
    }

    // Handle get code link click
    if (getCodeLink) {
        getCodeLink.addEventListener('click', async (e) => {
            e.preventDefault();
            try {
                await window.electronAPI.openExternalURL('https://foryourinterview.com/pricing');
            } catch (error) {
                console.error('Failed to open external URL:', error);
            }
        });
    }

    // Check activation status on load
    checkActivationStatus();

    async function checkActivationStatus() {
        try {
            const storedCode = await window.electronAPI.getStoredActivationCode();
            if (storedCode) {
                // Already activated, skip to configuration
                if (activationSection) {
                    activationSection.classList.add('hidden');
                }
                const configSection = document.getElementById('configSection');
                if (configSection) {
                    configSection.classList.remove('hidden');
                }
            } else {
                // Not activated, ensure activation section is visible
                if (activationSection) {
                    activationSection.classList.remove('hidden');
                }
            }
        } catch (error) {
            console.error('Error checking activation status:', error);
            // Show activation section by default on error
            if (activationSection) {
                activationSection.classList.remove('hidden');
            }
        }
    }

    function isValidActivationCode(code) {
        const pattern = /^LLM-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
        return pattern.test(code);
    }

    function showMessage(message, type) {
        if (!messageArea) return;
        
        const messageDiv = document.createElement('div');
        messageDiv.className = type === 'error' ? 'error-message' : 'success-message';
        messageDiv.textContent = message;
        
        messageArea.innerHTML = '';
        messageArea.appendChild(messageDiv);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (messageArea.contains(messageDiv)) {
                messageArea.removeChild(messageDiv);
            }
        }, 5000);
    }
});
