// Authentication Page JavaScript
// Handles user authentication, registration, activation, and password reset

class AuthPage {
    constructor() {
        this.currentTab = 'signin';
        this.isLoading = false;
        this.authService = null;
        this.activationService = null;
        
        this.init();
        this.setupEventListeners();
        this.setupFormValidation();
        this.checkInitialState();
    }

    async init() {
        try {
            // Initialize services if in Electron environment
            if (window.electronAPI) {
                // Services will be accessed through IPC
                console.log('Running in Electron environment');
            } else {
                console.log('Running in web environment');
            }
            
            // Check for selected plan from landing page
            const selectedPlan = localStorage.getItem('selectedPlan');
            if (selectedPlan) {
                this.selectedPlan = selectedPlan;
                this.showPlanInfo();
            }
            
            console.log('Auth page initialized');
        } catch (error) {
            console.error('Failed to initialize auth page:', error);
        }
    }

    setupEventListeners() {
        // Tab switching
        const authTabs = document.querySelectorAll('.auth-tab');
        authTabs.forEach(tab => {
            tab.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
        });

        // Form submissions
        const signinForm = document.getElementById('signinFormElement');
        const signupForm = document.getElementById('signupFormElement');
        const activationForm = document.getElementById('activationFormElement');
        const forgotPasswordForm = document.getElementById('forgotPasswordFormElement');

        if (signinForm) {
            signinForm.addEventListener('submit', (e) => this.handleSignin(e));
        }

        if (signupForm) {
            signupForm.addEventListener('submit', (e) => this.handleSignup(e));
        }

        if (activationForm) {
            activationForm.addEventListener('submit', (e) => this.handleActivation(e));
        }

        if (forgotPasswordForm) {
            forgotPasswordForm.addEventListener('submit', (e) => this.handleForgotPassword(e));
        }

        // Google authentication
        const googleSigninBtn = document.getElementById('googleSigninBtn');
        const googleSignupBtn = document.getElementById('googleSignupBtn');

        if (googleSigninBtn) {
            googleSigninBtn.addEventListener('click', () => this.handleGoogleAuth('signin'));
        }

        if (googleSignupBtn) {
            googleSignupBtn.addEventListener('click', () => this.handleGoogleAuth('signup'));
        }

        // Password toggles
        const passwordToggles = document.querySelectorAll('.password-toggle');
        passwordToggles.forEach(toggle => {
            toggle.addEventListener('click', (e) => this.togglePassword(e));
        });

        // Navigation links
        const forgotPasswordLink = document.getElementById('forgotPasswordLink');
        const backToSigninLink = document.getElementById('backToSigninLink');
        const requestCodeLink = document.getElementById('requestCodeLink');

        if (forgotPasswordLink) {
            forgotPasswordLink.addEventListener('click', (e) => {
                e.preventDefault();
                this.showForgotPassword();
            });
        }

        if (backToSigninLink) {
            backToSigninLink.addEventListener('click', (e) => {
                e.preventDefault();
                this.showSignin();
            });
        }

        if (requestCodeLink) {
            requestCodeLink.addEventListener('click', (e) => {
                e.preventDefault();
                this.handleRequestCode();
            });
        }

        // Success/Error message handlers
        const continueBtn = document.getElementById('continueBtn');
        const dismissErrorBtn = document.getElementById('dismissErrorBtn');

        if (continueBtn) {
            continueBtn.addEventListener('click', () => this.handleContinue());
        }

        if (dismissErrorBtn) {
            dismissErrorBtn.addEventListener('click', () => this.hideError());
        }

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
    }

    setupFormValidation() {
        // Password strength validation
        const signupPassword = document.getElementById('signupPassword');
        if (signupPassword) {
            signupPassword.addEventListener('input', (e) => this.updatePasswordStrength(e.target.value));
        }

        // Confirm password validation
        const confirmPassword = document.getElementById('confirmPassword');
        if (confirmPassword) {
            confirmPassword.addEventListener('input', (e) => this.validatePasswordMatch());
        }

        // Activation code formatting
        const activationCode = document.getElementById('activationCode');
        if (activationCode) {
            activationCode.addEventListener('input', (e) => this.formatActivationCode(e));
            activationCode.addEventListener('paste', (e) => this.handleActivationCodePaste(e));
        }

        // Email validation
        const emailInputs = document.querySelectorAll('input[type="email"]');
        emailInputs.forEach(input => {
            input.addEventListener('blur', (e) => this.validateEmail(e.target));
        });
    }

    checkInitialState() {
        // Check URL parameters for initial state
        const urlParams = new URLSearchParams(window.location.search);
        const tab = urlParams.get('tab');
        const code = urlParams.get('code');

        if (tab && ['signin', 'signup'].includes(tab)) {
            this.switchTab(tab);
        }

        if (code) {
            this.switchTab('activation');
            const activationInput = document.getElementById('activationCode');
            if (activationInput) {
                activationInput.value = code;
            }
        }

        // Check if user is already authenticated
        this.checkAuthStatus();
    }

    async checkAuthStatus() {
        try {
            if (window.electronAPI) {
                const user = await window.electronAPI.getCurrentUser();
                if (user) {
                    this.handleAuthSuccess(user);
                }
            }
        } catch (error) {
            console.log('No existing authentication found');
        }
    }

    switchTab(tabName) {
        if (this.isLoading) return;

        this.currentTab = tabName;

        // Update tab buttons
        const tabs = document.querySelectorAll('.auth-tab');
        tabs.forEach(tab => {
            if (tab.dataset.tab === tabName) {
                tab.classList.add('active');
            } else {
                tab.classList.remove('active');
            }
        });

        // Show/hide form containers
        const containers = document.querySelectorAll('.auth-form-container');
        containers.forEach(container => {
            container.classList.add('hidden');
        });

        const targetContainer = document.getElementById(`${tabName}Form`);
        if (targetContainer) {
            targetContainer.classList.remove('hidden');
        }

        // Update URL without reload
        const url = new URL(window.location);
        url.searchParams.set('tab', tabName);
        window.history.replaceState({}, '', url);

        this.trackEvent('tab_switched', { tab: tabName });
    }

    async handleSignin(event) {
        event.preventDefault();
        
        if (this.isLoading) return;

        const form = event.target;
        const formData = new FormData(form);
        const email = formData.get('email');
        const password = formData.get('password');
        const rememberMe = formData.get('rememberMe') === 'on';

        // Validate inputs
        if (!this.validateEmail(document.getElementById('signinEmail'))) {
            return;
        }

        if (!password || password.length < 1) {
            this.showError('Please enter your password');
            return;
        }

        this.setLoading(true, 'signinBtn');

        try {
            let result;
            
            if (window.electronAPI) {
                // Use Electron IPC
                result = await window.electronAPI.loginUser(email, password);
            } else {
                // Web environment - simulate API call
                result = await this.simulateLogin(email, password);
            }

            if (result.success) {
                this.trackEvent('signin_success', { email, rememberMe });
                this.handleAuthSuccess(result.user);
            } else {
                this.showError(result.error || 'Sign in failed');
                this.trackEvent('signin_failed', { email, error: result.error });
            }
        } catch (error) {
            console.error('Sign in error:', error);
            this.showError('An unexpected error occurred. Please try again.');
            this.trackEvent('signin_error', { email, error: error.message });
        } finally {
            this.setLoading(false, 'signinBtn');
        }
    }

    async handleSignup(event) {
        event.preventDefault();
        
        if (this.isLoading) return;

        const form = event.target;
        const formData = new FormData(form);
        const name = formData.get('name');
        const email = formData.get('email');
        const password = formData.get('password');
        const confirmPassword = formData.get('confirmPassword');
        const agreeTerms = formData.get('agreeTerms') === 'on';
        const subscribeNewsletter = formData.get('subscribeNewsletter') === 'on';

        // Validate inputs
        if (!name || name.trim().length < 2) {
            this.showError('Please enter your full name');
            return;
        }

        if (!this.validateEmail(document.getElementById('signupEmail'))) {
            return;
        }

        if (!this.validatePassword(password)) {
            return;
        }

        if (password !== confirmPassword) {
            this.showError('Passwords do not match');
            return;
        }

        if (!agreeTerms) {
            this.showError('Please agree to the Terms of Service and Privacy Policy');
            return;
        }

        this.setLoading(true, 'signupBtn');

        try {
            let result;
            
            if (window.electronAPI) {
                // Use Electron IPC
                result = await window.electronAPI.createUser(email, password, name);
            } else {
                // Web environment - simulate API call
                result = await this.simulateSignup(name, email, password);
            }

            if (result.success) {
                this.trackEvent('signup_success', { email, subscribeNewsletter });
                this.handleSignupSuccess(result.user);
            } else {
                this.showError(result.error || 'Sign up failed');
                this.trackEvent('signup_failed', { email, error: result.error });
            }
        } catch (error) {
            console.error('Sign up error:', error);
            this.showError('An unexpected error occurred. Please try again.');
            this.trackEvent('signup_error', { email, error: error.message });
        } finally {
            this.setLoading(false, 'signupBtn');
        }
    }

    async handleActivation(event) {
        event.preventDefault();
        
        if (this.isLoading) return;

        const form = event.target;
        const formData = new FormData(form);
        const activationCode = formData.get('activationCode');

        // Validate activation code format
        if (!this.validateActivationCode(activationCode)) {
            this.showError('Please enter a valid activation code');
            return;
        }

        this.setLoading(true, 'activateBtn');

        try {
            let result;
            
            if (window.electronAPI) {
                // Use Electron IPC
                result = await window.electronAPI.activateUser(activationCode);
            } else {
                // Web environment - simulate API call
                result = await this.simulateActivation(activationCode);
            }

            if (result.success) {
                this.trackEvent('activation_success', { code: activationCode });
                this.handleActivationSuccess(result);
            } else {
                this.showError(result.error || 'Activation failed');
                this.trackEvent('activation_failed', { code: activationCode, error: result.error });
            }
        } catch (error) {
            console.error('Activation error:', error);
            this.showError('An unexpected error occurred. Please try again.');
            this.trackEvent('activation_error', { code: activationCode, error: error.message });
        } finally {
            this.setLoading(false, 'activateBtn');
        }
    }

    async handleForgotPassword(event) {
        event.preventDefault();
        
        if (this.isLoading) return;

        const form = event.target;
        const formData = new FormData(form);
        const email = formData.get('email');

        if (!this.validateEmail(document.getElementById('resetEmail'))) {
            return;
        }

        this.setLoading(true, 'resetBtn');

        try {
            let result;
            
            if (window.electronAPI) {
                // Use Electron IPC
                result = await window.electronAPI.requestPasswordReset(email);
            } else {
                // Web environment - simulate API call
                result = await this.simulatePasswordReset(email);
            }

            if (result.success) {
                this.trackEvent('password_reset_requested', { email });
                this.showSuccess('Password reset code sent to your email');
                setTimeout(() => this.showSignin(), 3000);
            } else {
                this.showError(result.error || 'Failed to send reset code');
                this.trackEvent('password_reset_failed', { email, error: result.error });
            }
        } catch (error) {
            console.error('Password reset error:', error);
            this.showError('An unexpected error occurred. Please try again.');
            this.trackEvent('password_reset_error', { email, error: error.message });
        } finally {
            this.setLoading(false, 'resetBtn');
        }
    }

    async handleGoogleAuth(type) {
        if (this.isLoading) return;

        this.setLoading(true, type === 'signin' ? 'googleSigninBtn' : 'googleSignupBtn');

        try {
            let result;
            
            if (window.electronAPI) {
                // Use existing Google OAuth implementation
                result = await window.electronAPI.googleLogin();
            } else {
                // Web environment - simulate Google auth
                result = await this.simulateGoogleAuth();
            }

            if (result.success) {
                this.trackEvent(`google_${type}_success`, { email: result.user.email });
                this.handleAuthSuccess(result.user);
            } else {
                if (!result.error.includes('cancelled')) {
                    this.showError(result.error || 'Google authentication failed');
                }
                this.trackEvent(`google_${type}_failed`, { error: result.error });
            }
        } catch (error) {
            console.error('Google auth error:', error);
            this.showError('Google authentication failed. Please try again.');
            this.trackEvent(`google_${type}_error`, { error: error.message });
        } finally {
            this.setLoading(false, type === 'signin' ? 'googleSigninBtn' : 'googleSignupBtn');
        }
    }

    handleSignupSuccess(user) {
        // Show activation form with the activation code
        this.switchTab('activation');
        
        if (user.activationCode) {
            const activationInput = document.getElementById('activationCode');
            if (activationInput) {
                activationInput.value = user.activationCode;
            }
            
            // Show success message with activation code
            this.showNotification(
                `Account created! Your activation code is: ${user.activationCode}`,
                'success',
                10000
            );
        }
    }

    handleActivationSuccess(result) {
        // Show success message
        this.showSuccess('Account activated successfully!');
        
        // Navigate to dashboard after delay
        setTimeout(() => {
            this.navigateToDashboard();
        }, 2000);
    }

    handleAuthSuccess(user) {
        // Store user session
        this.currentUser = user;
        
        // Show success message
        this.showSuccess(`Welcome back, ${user.name}!`);
        
        // Navigate to dashboard after delay
        setTimeout(() => {
            this.navigateToDashboard();
        }, 2000);
    }

    navigateToDashboard() {
        if (window.electronAPI) {
            // In Electron, navigate to dashboard
            window.electronAPI.navigateToDashboard();
        } else {
            // In web, redirect to dashboard
            window.location.href = '/dashboard/index.html';
        }
    }

    // Validation methods
    validateEmail(emailInput) {
        const email = emailInput.value.trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        
        if (!email) {
            this.showFieldError(emailInput, 'Email is required');
            return false;
        }
        
        if (!emailRegex.test(email)) {
            this.showFieldError(emailInput, 'Please enter a valid email address');
            return false;
        }
        
        this.clearFieldError(emailInput);
        return true;
    }

    validatePassword(password) {
        if (!password || password.length < 8) {
            this.showError('Password must be at least 8 characters long');
            return false;
        }
        
        const hasUpperCase = /[A-Z]/.test(password);
        const hasLowerCase = /[a-z]/.test(password);
        const hasNumbers = /\d/.test(password);
        const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);
        
        if (!hasUpperCase || !hasLowerCase || !hasNumbers) {
            this.showError('Password must contain uppercase, lowercase, and numbers');
            return false;
        }
        
        return true;
    }

    validatePasswordMatch() {
        const password = document.getElementById('signupPassword').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const confirmInput = document.getElementById('confirmPassword');
        
        if (confirmPassword && password !== confirmPassword) {
            this.showFieldError(confirmInput, 'Passwords do not match');
            return false;
        }
        
        this.clearFieldError(confirmInput);
        return true;
    }

    validateActivationCode(code) {
        const codeRegex = /^[A-Z]{3}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
        return codeRegex.test(code);
    }

    updatePasswordStrength(password) {
        const strengthBar = document.querySelector('.strength-fill');
        const strengthText = document.querySelector('.strength-text');
        
        if (!strengthBar || !strengthText) return;
        
        let strength = 0;
        let strengthLabel = 'Very Weak';
        
        if (password.length >= 8) strength++;
        if (/[a-z]/.test(password)) strength++;
        if (/[A-Z]/.test(password)) strength++;
        if (/[0-9]/.test(password)) strength++;
        if (/[^A-Za-z0-9]/.test(password)) strength++;
        
        // Remove all strength classes
        strengthBar.className = 'strength-fill';
        
        switch (strength) {
            case 0:
            case 1:
                strengthBar.classList.add('weak');
                strengthLabel = 'Weak';
                break;
            case 2:
                strengthBar.classList.add('fair');
                strengthLabel = 'Fair';
                break;
            case 3:
            case 4:
                strengthBar.classList.add('good');
                strengthLabel = 'Good';
                break;
            case 5:
                strengthBar.classList.add('strong');
                strengthLabel = 'Strong';
                break;
        }
        
        strengthText.textContent = strengthLabel;
    }

    formatActivationCode(event) {
        let value = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
        
        // Format as XXX-XXXX-XXXX-XXXX-XXXX
        if (value.length > 0) {
            const parts = [];
            parts.push(value.substring(0, 3));
            if (value.length > 3) parts.push(value.substring(3, 7));
            if (value.length > 7) parts.push(value.substring(7, 11));
            if (value.length > 11) parts.push(value.substring(11, 15));
            if (value.length > 15) parts.push(value.substring(15, 19));
            
            value = parts.join('-');
        }
        
        event.target.value = value;
    }

    handleActivationCodePaste(event) {
        event.preventDefault();
        
        const paste = (event.clipboardData || window.clipboardData).getData('text');
        const cleaned = paste.toUpperCase().replace(/[^A-Z0-9]/g, '');
        
        if (cleaned.length >= 19) {
            const formatted = `${cleaned.substring(0, 3)}-${cleaned.substring(3, 7)}-${cleaned.substring(7, 11)}-${cleaned.substring(11, 15)}-${cleaned.substring(15, 19)}`;
            event.target.value = formatted;
        }
    }

    togglePassword(event) {
        const button = event.currentTarget;
        const targetId = button.dataset.target;
        const input = document.getElementById(targetId);
        
        if (input.type === 'password') {
            input.type = 'text';
            button.innerHTML = `
                <svg class="eye-icon" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"/>
                </svg>
            `;
        } else {
            input.type = 'password';
            button.innerHTML = `
                <svg class="eye-icon" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>
                </svg>
            `;
        }
    }

    showForgotPassword() {
        // Hide all forms
        const containers = document.querySelectorAll('.auth-form-container');
        containers.forEach(container => container.classList.add('hidden'));
        
        // Show forgot password form
        const forgotForm = document.getElementById('forgotPasswordForm');
        if (forgotForm) {
            forgotForm.classList.remove('hidden');
        }
    }

    showSignin() {
        this.switchTab('signin');
    }

    async handleRequestCode() {
        // Show modal or redirect to request activation code
        this.showNotification('Please contact support to request an activation code', 'info');
    }

    handleContinue() {
        this.navigateToDashboard();
    }

    // UI Helper Methods
    setLoading(loading, buttonId) {
        this.isLoading = loading;
        
        const button = document.getElementById(buttonId);
        if (!button) return;
        
        const btnText = button.querySelector('.btn-text');
        const btnLoader = button.querySelector('.btn-loader');
        
        if (loading) {
            button.disabled = true;
            if (btnText) btnText.style.opacity = '0';
            if (btnLoader) btnLoader.classList.remove('hidden');
        } else {
            button.disabled = false;
            if (btnText) btnText.style.opacity = '1';
            if (btnLoader) btnLoader.classList.add('hidden');
        }
    }

    showSuccess(message) {
        const successMessage = document.getElementById('successMessage');
        const successText = successMessage.querySelector('.success-text');
        
        if (successText) {
            successText.textContent = message;
        }
        
        successMessage.classList.remove('hidden');
    }

    showError(message) {
        const errorMessage = document.getElementById('errorMessage');
        const errorText = document.getElementById('errorText');
        
        if (errorText) {
            errorText.textContent = message;
        }
        
        errorMessage.classList.remove('hidden');
    }

    hideError() {
        const errorMessage = document.getElementById('errorMessage');
        errorMessage.classList.add('hidden');
    }

    showFieldError(input, message) {
        // Remove existing error
        this.clearFieldError(input);
        
        // Add error styling
        input.classList.add('error');
        
        // Create error message
        const errorDiv = document.createElement('div');
        errorDiv.className = 'field-error';
        errorDiv.textContent = message;
        errorDiv.style.cssText = `
            color: var(--error-color);
            font-size: 12px;
            margin-top: 4px;
            animation: fadeIn 0.3s ease;
        `;
        
        input.parentNode.appendChild(errorDiv);
    }

    clearFieldError(input) {
        input.classList.remove('error');
        const existingError = input.parentNode.querySelector('.field-error');
        if (existingError) {
            existingError.remove();
        }
    }

    showNotification(message, type = 'info', duration = 5000) {
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <span class="notification-message">${message}</span>
                <button class="notification-close" onclick="this.parentElement.parentElement.remove()">
                    <svg viewBox="0 0 24 24" fill="currentColor">
                        <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                    </svg>
                </button>
            </div>
        `;

        document.body.appendChild(notification);

        // Auto remove
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, duration);

        // Animate in
        requestAnimationFrame(() => {
            notification.classList.add('show');
        });
    }

    showPlanInfo() {
        if (!this.selectedPlan) return;
        
        const planInfo = document.createElement('div');
        planInfo.className = 'plan-info';
        planInfo.innerHTML = `
            <div class="plan-badge">
                Selected Plan: ${this.selectedPlan.charAt(0).toUpperCase() + this.selectedPlan.slice(1)}
            </div>
        `;
        
        const authHeader = document.querySelector('.auth-header');
        if (authHeader) {
            authHeader.appendChild(planInfo);
        }
    }

    handleKeyDown(event) {
        // Escape key to close modals/errors
        if (event.key === 'Escape') {
            this.hideError();
        }
        
        // Enter key to submit forms
        if (event.key === 'Enter' && event.target.tagName !== 'TEXTAREA') {
            const activeForm = document.querySelector('.auth-form-container:not(.hidden) form');
            if (activeForm && !this.isLoading) {
                activeForm.dispatchEvent(new Event('submit'));
            }
        }
    }

    trackEvent(eventName, data = {}) {
        console.log('Event tracked:', eventName, data);
        
        // Analytics tracking
        if (window.gtag) {
            window.gtag('event', eventName, data);
        }
        
        if (window.analytics) {
            window.analytics.track(eventName, data);
        }
    }

    // Simulation methods for web environment
    async simulateLogin(email, password) {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Mock validation
        if (email === 'demo@example.com' && password === 'password123') {
            return {
                success: true,
                user: {
                    id: '1',
                    name: 'Demo User',
                    email: 'demo@example.com',
                    subscription: {
                        plan: 'free',
                        credits: 1000,
                        creditsUsed: 0
                    }
                }
            };
        }
        
        return {
            success: false,
            error: 'Invalid email or password'
        };
    }

    async simulateSignup(name, email, password) {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        return {
            success: true,
            user: {
                id: '2',
                name,
                email,
                activationCode: 'LLM-DEMO-CODE-1234-ABCD',
                isActivated: false
            }
        };
    }

    async simulateActivation(code) {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        if (code === 'LLM-DEMO-CODE-1234-ABCD') {
            return {
                success: true,
                message: 'Account activated successfully'
            };
        }
        
        return {
            success: false,
            error: 'Invalid activation code'
        };
    }

    async simulatePasswordReset(email) {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        return {
            success: true,
            message: 'Password reset code sent to your email'
        };
    }

    async simulateGoogleAuth() {
        // Simulate API delay
        await new Promise(resolve => setTimeout(resolve, 1500));
        
        return {
            success: true,
            user: {
                id: '3',
                name: 'Google User',
                email: 'user@gmail.com',
                avatar: 'https://via.placeholder.com/40',
                subscription: {
                    plan: 'free',
                    credits: 1000,
                    creditsUsed: 0
                }
            }
        };
    }
}

// Initialize auth page when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new AuthPage();
});

// Add notification styles
const notificationStyles = `
<style>
.notification {
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 10001;
    background: white;
    border-radius: 8px;
    box-shadow: 0 10px 15px rgba(0, 0, 0, 0.1);
    border-left: 4px solid #4096ff;
    opacity: 0;
    transform: translateX(100%);
    transition: all 0.3s ease;
    max-width: 400px;
}

.notification.show {
    opacity: 1;
    transform: translateX(0);
}

.notification-success {
    border-left-color: #52c41a;
}

.notification-error {
    border-left-color: #ff4d4f;
}

.notification-warning {
    border-left-color: #faad14;
}

.notification-content {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16px 20px;
    gap: 12px;
}

.notification-message {
    font-size: 14px;
    color: #262626;
    line-height: 1.4;
}

.notification-close {
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px;
    border-radius: 4px;
    transition: background-color 0.2s ease;
    flex-shrink: 0;
}

.notification-close:hover {
    background: #f5f5f5;
}

.notification-close svg {
    width: 16px;
    height: 16px;
}

.plan-info {
    margin-top: 16px;
    text-align: center;
}

.plan-badge {
    display: inline-block;
    background: linear-gradient(135deg, #4096ff, #1677ff);
    color: white;
    padding: 6px 12px;
    border-radius: 16px;
    font-size: 12px;
    font-weight: 600;
}

.field-error {
    color: #ff4d4f;
    font-size: 12px;
    margin-top: 4px;
    animation: fadeIn 0.3s ease;
}

.form-input.error {
    border-color: #ff4d4f;
    box-shadow: 0 0 0 3px rgba(255, 77, 79, 0.1);
}

@keyframes fadeIn {
    from {
        opacity: 0;
        transform: translateY(-5px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@media (max-width: 768px) {
    .notification {
        left: 20px;
        right: 20px;
        transform: translateY(-100%);
    }
    
    .notification.show {
        transform: translateY(0);
    }
}
</style>
`;

document.head.insertAdjacentHTML('beforeend', notificationStyles);
