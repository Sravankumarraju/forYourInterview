// Landing Page JavaScript
// Handles user interactions, animations, and navigation

class LandingPage {
    constructor() {
        this.init();
        this.setupEventListeners();
        this.setupAnimations();
        this.setupScrollEffects();
    }

    init() {
        // Initialize page state
        this.isLoading = false;
        this.currentSection = 'hero';
        
        // Check if user is already logged in
        this.checkAuthStatus();
        
        // Initialize intersection observer for animations
        this.setupIntersectionObserver();
        
        console.log('Landing page initialized');
    }

    setupEventListeners() {
        // Navigation buttons
        const getStartedBtn = document.getElementById('getStartedBtn');
        const startFreeBtn = document.getElementById('startFreeBtn');
        const learnMoreBtn = document.getElementById('learnMoreBtn');
        const ctaStartBtn = document.getElementById('ctaStartBtn');
        const ctaContactBtn = document.getElementById('ctaContactBtn');

        // Pricing buttons
        const pricingBtns = document.querySelectorAll('.pricing-btn');

        // Navigation links
        const navLinks = document.querySelectorAll('.nav-link');

        // Event listeners
        if (getStartedBtn) {
            getStartedBtn.addEventListener('click', () => this.handleGetStarted());
        }

        if (startFreeBtn) {
            startFreeBtn.addEventListener('click', () => this.handleStartFreeTrial());
        }

        if (learnMoreBtn) {
            learnMoreBtn.addEventListener('click', () => this.handleLearnMore());
        }

        if (ctaStartBtn) {
            ctaStartBtn.addEventListener('click', () => this.handleStartFreeTrial());
        }

        if (ctaContactBtn) {
            ctaContactBtn.addEventListener('click', () => this.handleContactSales());
        }

        // Pricing button handlers
        pricingBtns.forEach(btn => {
            btn.addEventListener('click', (e) => this.handlePricingClick(e));
        });

        // Navigation link handlers
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => this.handleNavClick(e));
        });

        // Scroll to top on page load
        window.addEventListener('load', () => {
            window.scrollTo(0, 0);
        });

        // Handle browser back/forward
        window.addEventListener('popstate', (e) => {
            this.handlePopState(e);
        });

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyDown(e));
    }

    setupAnimations() {
        // Add animation classes to elements
        const animatedElements = document.querySelectorAll('.feature-card, .pricing-card, .about-feature');
        
        animatedElements.forEach((element, index) => {
            element.style.animationDelay = `${index * 0.1}s`;
        });

        // Hero animations
        const heroTitle = document.querySelector('.hero-title');
        const heroSubtitle = document.querySelector('.hero-subtitle');
        const heroActions = document.querySelector('.hero-actions');
        const heroStats = document.querySelector('.hero-stats');

        if (heroTitle) heroTitle.classList.add('fade-in');
        if (heroSubtitle) {
            heroSubtitle.classList.add('fade-in');
            heroSubtitle.style.animationDelay = '0.2s';
        }
        if (heroActions) {
            heroActions.classList.add('fade-in');
            heroActions.style.animationDelay = '0.4s';
        }
        if (heroStats) {
            heroStats.classList.add('fade-in');
            heroStats.style.animationDelay = '0.6s';
        }

        // Hero visual animation
        const heroCard = document.querySelector('.hero-card');
        if (heroCard) {
            heroCard.classList.add('slide-in-right');
            heroCard.style.animationDelay = '0.3s';
        }
    }

    setupIntersectionObserver() {
        const options = {
            threshold: 0.1,
            rootMargin: '0px 0px -50px 0px'
        };

        this.observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('fade-in');
                    
                    // Update current section
                    const sectionId = entry.target.id;
                    if (sectionId) {
                        this.currentSection = sectionId;
                        this.updateNavigation();
                    }
                }
            });
        }, options);

        // Observe sections
        const sections = document.querySelectorAll('section[id]');
        sections.forEach(section => {
            this.observer.observe(section);
        });

        // Observe animated elements
        const animatedElements = document.querySelectorAll('.feature-card, .pricing-card, .stat-item');
        animatedElements.forEach(element => {
            this.observer.observe(element);
        });
    }

    setupScrollEffects() {
        let ticking = false;

        const updateScrollEffects = () => {
            const scrollY = window.scrollY;
            const navbar = document.querySelector('.navbar');
            
            // Navbar background opacity
            if (navbar) {
                const opacity = Math.min(scrollY / 100, 1);
                navbar.style.background = `rgba(255, 255, 255, ${0.95 + (opacity * 0.05)})`;
            }

            // Parallax effect for hero
            const hero = document.querySelector('.hero');
            if (hero && scrollY < window.innerHeight) {
                hero.style.transform = `translateY(${scrollY * 0.5}px)`;
            }

            ticking = false;
        };

        window.addEventListener('scroll', () => {
            if (!ticking) {
                requestAnimationFrame(updateScrollEffects);
                ticking = true;
            }
        });
    }

    updateNavigation() {
        const navLinks = document.querySelectorAll('.nav-link');
        navLinks.forEach(link => {
            const href = link.getAttribute('href');
            if (href && href.startsWith('#')) {
                const sectionId = href.substring(1);
                if (sectionId === this.currentSection) {
                    link.classList.add('active');
                } else {
                    link.classList.remove('active');
                }
            }
        });
    }

    async checkAuthStatus() {
        try {
            // Check if running in Electron
            if (window.electronAPI) {
                const user = await window.electronAPI.getCurrentUser();
                if (user) {
                    this.showLoggedInState(user);
                }
            }
        } catch (error) {
            console.log('Not running in Electron environment');
        }
    }

    showLoggedInState(user) {
        // Update UI to show logged in state
        const getStartedBtn = document.getElementById('getStartedBtn');
        if (getStartedBtn) {
            getStartedBtn.textContent = 'Go to Dashboard';
            getStartedBtn.onclick = () => this.goToDashboard();
        }

        // Show user info in navbar if space allows
        const navMenu = document.querySelector('.nav-menu');
        if (navMenu && window.innerWidth > 768) {
            const userInfo = document.createElement('div');
            userInfo.className = 'user-info';
            userInfo.innerHTML = `
                <img src="${user.avatar || '/assets/default-avatar.png'}" alt="${user.name}" class="user-avatar">
                <span class="user-name">${user.name}</span>
            `;
            navMenu.insertBefore(userInfo, getStartedBtn);
        }
    }

    handleGetStarted() {
        if (this.isLoading) return;
        
        this.setLoading(true);
        
        // Check if in Electron environment
        if (window.electronAPI) {
            this.goToAuth();
        } else {
            // Web environment - show download options
            this.showDownloadModal();
        }
        
        this.setLoading(false);
    }

    handleStartFreeTrial() {
        this.trackEvent('start_free_trial_clicked');
        
        // Scroll to pricing section first
        const pricingSection = document.getElementById('pricing');
        if (pricingSection) {
            pricingSection.scrollIntoView({ behavior: 'smooth' });
            
            // Highlight free plan
            setTimeout(() => {
                const freePlan = document.querySelector('.pricing-card:first-child');
                if (freePlan) {
                    freePlan.classList.add('highlighted');
                    setTimeout(() => {
                        freePlan.classList.remove('highlighted');
                    }, 2000);
                }
            }, 1000);
        }
    }

    handleLearnMore() {
        this.trackEvent('learn_more_clicked');
        
        // Scroll to features section
        const featuresSection = document.getElementById('features');
        if (featuresSection) {
            featuresSection.scrollIntoView({ behavior: 'smooth' });
        }
    }

    handleContactSales() {
        this.trackEvent('contact_sales_clicked');
        
        // Open contact modal or redirect
        this.showContactModal();
    }

    handlePricingClick(event) {
        const button = event.target;
        const card = button.closest('.pricing-card');
        const planName = card.querySelector('.pricing-title').textContent.toLowerCase();
        
        this.trackEvent('pricing_plan_selected', { plan: planName });
        
        if (planName === 'free') {
            this.handleGetStarted();
        } else if (planName === 'enterprise') {
            this.handleContactSales();
        } else {
            // Basic or Pro plan
            this.handlePlanSelection(planName);
        }
    }

    handleNavClick(event) {
        event.preventDefault();
        
        const link = event.target;
        const href = link.getAttribute('href');
        
        if (href && href.startsWith('#')) {
            const targetId = href.substring(1);
            const targetElement = document.getElementById(targetId);
            
            if (targetElement) {
                targetElement.scrollIntoView({ 
                    behavior: 'smooth',
                    block: 'start'
                });
                
                this.trackEvent('nav_link_clicked', { section: targetId });
            }
        }
    }

    handlePopState(event) {
        // Handle browser navigation
        if (event.state && event.state.section) {
            const section = document.getElementById(event.state.section);
            if (section) {
                section.scrollIntoView({ behavior: 'smooth' });
            }
        }
    }

    handleKeyDown(event) {
        // Keyboard shortcuts
        if (event.ctrlKey || event.metaKey) {
            switch (event.key) {
                case 'k':
                    event.preventDefault();
                    this.showSearchModal();
                    break;
                case '/':
                    event.preventDefault();
                    this.showHelpModal();
                    break;
            }
        }
        
        // Escape key
        if (event.key === 'Escape') {
            this.closeAllModals();
        }
    }

    goToAuth() {
        // Navigate to authentication page
        if (window.electronAPI) {
            window.electronAPI.navigateToAuth();
        } else {
            window.location.href = '/auth/login.html';
        }
    }

    goToDashboard() {
        // Navigate to dashboard
        if (window.electronAPI) {
            window.electronAPI.navigateToDashboard();
        } else {
            window.location.href = '/dashboard/index.html';
        }
    }

    handlePlanSelection(planName) {
        // Store selected plan and navigate to signup
        localStorage.setItem('selectedPlan', planName);
        this.goToAuth();
    }

    showDownloadModal() {
        const modal = this.createModal('download-modal', 'Download LLM Assistant', `
            <div class="download-options">
                <h3>Choose your platform:</h3>
                <div class="download-buttons">
                    <button class="btn btn-primary download-btn" data-platform="windows">
                        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M3 12V6.75l6-1.32V12H3zm6 0v5.25l-6-1.32V12h6zm0 0h7V6.75L16 5.43V12zm7 0v5.25L16 18.57V12h7z"/>
                        </svg>
                        Windows
                    </button>
                    <button class="btn btn-primary download-btn" data-platform="macos">
                        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/>
                        </svg>
                        macOS
                    </button>
                    <button class="btn btn-primary download-btn" data-platform="linux">
                        <svg class="btn-icon" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M12.504 0c-.155 0-.315.008-.48.021-4.226.333-3.105 4.807-3.17 6.298-.076 1.092-.3 1.953-1.05 3.02-.885 1.051-2.127 2.75-2.716 4.521-.278.832-.41 1.684-.287 2.489a.424.424 0 00-.11.135c-.26.268-.45.6-.663.839-.199.199-.485.267-.797.4-.313.136-.658.269-.864.68-.09.189-.136.394-.132.602 0 .199.027.4.055.536.058.399.116.728.04.97-.249.68-.28 1.145-.106 1.484.174.334.535.47.94.601.81.2 1.91.135 2.774.6.926.466 1.866.67 2.616.47.526-.116.97-.464 1.208-.946.587-.003 1.23-.269 2.26-.334.699-.058 1.574.267 2.577.2.025.134.063.198.114.333l.003.003c.391.778 1.113 1.132 1.884 1.071.771-.06 1.592-.536 2.257-1.306.631-.765 1.683-1.084 2.378-1.503.348-.199.629-.469.649-.853.023-.4-.2-.811-.714-1.376v-.097l-.003-.003c-.17-.2-.25-.535-.338-.926-.085-.401-.182-.786-.492-1.046h-.003c-.059-.054-.123-.067-.188-.135a.357.357 0 00-.19-.064c.431-1.278.264-2.55-.173-3.694-.533-1.41-1.465-2.638-2.175-3.483-.796-1.005-1.576-1.957-1.56-3.368.026-2.152.236-6.133-3.544-6.139zm.529 3.405h.013c.213 0 .396.062.584.198.19.135.33.332.438.533.105.259.158.459.166.724 0-.02.006-.04.006-.06v.105a.086.086 0 01-.004-.021l-.004-.024a1.807 1.807 0 01-.15.706.953.953 0 01-.213.335.71.71 0 01-.088.066c-.297.168-.623.336-.995.268-.4-.051-.811-.03-1.206-.125-.365-.086-.718-.224-1.05-.479-.297-.228-.634-.49-.788-.82a1.156 1.156 0 01-.157-.611c.017-.2.08-.402.177-.585.1-.202.24-.335.404-.463.334-.24.748-.301 1.067-.301z"/>
                        </svg>
                        Linux
                    </button>
                </div>
                <p class="download-note">
                    Or try our web version (coming soon)
                </p>
            </div>
        `);

        // Add download button handlers
        const downloadBtns = modal.querySelectorAll('.download-btn');
        downloadBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                const platform = e.target.dataset.platform;
                this.handleDownload(platform);
            });
        });

        this.showModal(modal);
    }

    showContactModal() {
        const modal = this.createModal('contact-modal', 'Contact Sales', `
            <div class="contact-form">
                <form id="contactForm">
                    <div class="form-group">
                        <label for="contactName">Name *</label>
                        <input type="text" id="contactName" name="name" required>
                    </div>
                    <div class="form-group">
                        <label for="contactEmail">Email *</label>
                        <input type="email" id="contactEmail" name="email" required>
                    </div>
                    <div class="form-group">
                        <label for="contactCompany">Company</label>
                        <input type="text" id="contactCompany" name="company">
                    </div>
                    <div class="form-group">
                        <label for="contactMessage">Message *</label>
                        <textarea id="contactMessage" name="message" rows="4" required placeholder="Tell us about your needs..."></textarea>
                    </div>
                    <div class="form-actions">
                        <button type="button" class="btn btn-secondary" onclick="this.closest('.modal').remove()">Cancel</button>
                        <button type="submit" class="btn btn-primary">Send Message</button>
                    </div>
                </form>
            </div>
        `);

        // Add form handler
        const form = modal.querySelector('#contactForm');
        form.addEventListener('submit', (e) => this.handleContactSubmit(e));

        this.showModal(modal);
    }

    createModal(id, title, content) {
        const modal = document.createElement('div');
        modal.className = 'modal';
        modal.id = id;
        modal.innerHTML = `
            <div class="modal-overlay" onclick="this.parentElement.remove()"></div>
            <div class="modal-content">
                <div class="modal-header">
                    <h3 class="modal-title">${title}</h3>
                    <button class="modal-close" onclick="this.closest('.modal').remove()">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                        </svg>
                    </button>
                </div>
                <div class="modal-body">
                    ${content}
                </div>
            </div>
        `;

        return modal;
    }

    showModal(modal) {
        document.body.appendChild(modal);
        document.body.style.overflow = 'hidden';
        
        // Animate in
        requestAnimationFrame(() => {
            modal.classList.add('show');
        });
    }

    closeAllModals() {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            modal.remove();
        });
        document.body.style.overflow = '';
    }

    handleDownload(platform) {
        this.trackEvent('download_clicked', { platform });
        
        // Simulate download
        const downloadUrls = {
            windows: '/downloads/llm-assistant-setup.exe',
            macos: '/downloads/llm-assistant.dmg',
            linux: '/downloads/llm-assistant.AppImage'
        };

        const url = downloadUrls[platform];
        if (url) {
            // Create temporary download link
            const link = document.createElement('a');
            link.href = url;
            link.download = '';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // Show success message
            this.showNotification('Download started! Check your downloads folder.', 'success');
        }
        
        this.closeAllModals();
    }

    handleContactSubmit(event) {
        event.preventDefault();
        
        const form = event.target;
        const formData = new FormData(form);
        const data = Object.fromEntries(formData);
        
        this.trackEvent('contact_form_submitted', data);
        
        // Simulate form submission
        this.setLoading(true);
        
        setTimeout(() => {
            this.setLoading(false);
            this.showNotification('Thank you! We\'ll get back to you within 24 hours.', 'success');
            this.closeAllModals();
        }, 1000);
    }

    showNotification(message, type = 'info') {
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

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 5000);

        // Animate in
        requestAnimationFrame(() => {
            notification.classList.add('show');
        });
    }

    setLoading(loading) {
        this.isLoading = loading;
        
        const buttons = document.querySelectorAll('.btn');
        buttons.forEach(btn => {
            if (loading) {
                btn.disabled = true;
                btn.classList.add('loading');
            } else {
                btn.disabled = false;
                btn.classList.remove('loading');
            }
        });
    }

    trackEvent(eventName, data = {}) {
        // Analytics tracking
        console.log('Event tracked:', eventName, data);
        
        // In a real app, you would send this to your analytics service
        if (window.gtag) {
            window.gtag('event', eventName, data);
        }
        
        if (window.analytics) {
            window.analytics.track(eventName, data);
        }
    }
}

// Initialize landing page when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new LandingPage();
});

// Add modal styles dynamically
const modalStyles = `
<style>
.modal {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 10000;
    display: flex;
    align-items: center;
    justify-content: center;
    opacity: 0;
    visibility: hidden;
    transition: all 0.3s ease;
}

.modal.show {
    opacity: 1;
    visibility: visible;
}

.modal-overlay {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.5);
    backdrop-filter: blur(4px);
}

.modal-content {
    background: white;
    border-radius: 16px;
    box-shadow: 0 20px 25px rgba(0, 0, 0, 0.15);
    max-width: 500px;
    width: 90%;
    max-height: 90vh;
    overflow-y: auto;
    position: relative;
    transform: scale(0.9);
    transition: transform 0.3s ease;
}

.modal.show .modal-content {
    transform: scale(1);
}

.modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 24px 24px 16px;
    border-bottom: 1px solid #e8e8e8;
}

.modal-title {
    font-size: 20px;
    font-weight: 600;
    margin: 0;
}

.modal-close {
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px;
    border-radius: 4px;
    transition: background-color 0.2s ease;
}

.modal-close:hover {
    background: #f5f5f5;
}

.modal-close svg {
    width: 20px;
    height: 20px;
}

.modal-body {
    padding: 24px;
}

.download-options {
    text-align: center;
}

.download-buttons {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin: 24px 0;
}

.download-btn {
    width: 100%;
    justify-content: center;
    padding: 16px 24px;
    font-size: 16px;
}

.download-note {
    color: #8c8c8c;
    font-size: 14px;
    margin-top: 16px;
}

.contact-form .form-group {
    margin-bottom: 20px;
}

.contact-form label {
    display: block;
    margin-bottom: 6px;
    font-weight: 500;
    color: #262626;
}

.contact-form input,
.contact-form textarea {
    width: 100%;
    padding: 12px 16px;
    border: 1px solid #d9d9d9;
    border-radius: 8px;
    font-size: 14px;
    transition: border-color 0.2s ease;
}

.contact-form input:focus,
.contact-form textarea:focus {
    outline: none;
    border-color: #4096ff;
}

.form-actions {
    display: flex;
    gap: 12px;
    justify-content: flex-end;
    margin-top: 24px;
}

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
}

.notification-close {
    background: none;
    border: none;
    cursor: pointer;
    padding: 4px;
    border-radius: 4px;
    transition: background-color 0.2s ease;
}

.notification-close:hover {
    background: #f5f5f5;
}

.notification-close svg {
    width: 16px;
    height: 16px;
}

.highlighted {
    animation: highlight 2s ease;
}

@keyframes highlight {
    0%, 100% { transform: scale(1); }
    50% { transform: scale(1.05); box-shadow: 0 20px 40px rgba(64, 150, 255, 0.3); }
}

.user-info {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    background: #f5f5f5;
    border-radius: 20px;
    font-size: 14px;
}

.user-avatar {
    width: 24px;
    height: 24px;
    border-radius: 50%;
}

.user-name {
    font-weight: 500;
    color: #262626;
}

@media (max-width: 768px) {
    .download-buttons {
        flex-direction: column;
    }
    
    .form-actions {
        flex-direction: column;
    }
    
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

document.head.insertAdjacentHTML('beforeend', modalStyles);
