const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Window controls
  toggleOverlayMode: () => ipcRenderer.invoke('toggle-overlay-mode'),
  getOverlayMode: () => ipcRenderer.invoke('get-overlay-mode'),
  minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
  closeWindow: () => ipcRenderer.invoke('close-window'),
  setWindowPosition: (x, y) => ipcRenderer.invoke('set-window-position', x, y),
  
  // File operations
  selectResumeFile: () => ipcRenderer.invoke('select-resume-file'),
  
  // Google OAuth
  googleLogin: () => ipcRenderer.invoke('google-login'),
  googleLogout: () => ipcRenderer.invoke('google-logout'),
  getCurrentUser: () => ipcRenderer.invoke('get-current-user'),
  submitAuthCode: (authCode) => ipcRenderer.invoke('submit-auth-code', authCode),
  
  // API requests
  makeApiRequest: (requestData) => ipcRenderer.invoke('make-api-request', requestData),
  
  // Drag functionality
  startDrag: () => ipcRenderer.invoke('start-drag'),
  
  // System information
  getSystemInfo: () => ipcRenderer.invoke('get-system-info'),
  
  // Activation system
  validateActivationCode: (code) => ipcRenderer.invoke('validate-activation-code', code),
  storeActivationCode: (code) => ipcRenderer.invoke('store-activation-code', code),
  getStoredActivationCode: () => ipcRenderer.invoke('get-stored-activation-code'),
  clearStoredActivationCode: () => ipcRenderer.invoke('clear-stored-activation-code'),
  closeActivationWindow: () => ipcRenderer.invoke('close-activation-window'),
  openMainWindow: () => ipcRenderer.invoke('open-main-window'),
  showSkipConfirmation: () => ipcRenderer.invoke('show-skip-confirmation'),
  setTrialMode: () => ipcRenderer.invoke('set-trial-mode'),
  openExternalURL: (url) => ipcRenderer.invoke('open-external-url', url),
  
  // Main window activation methods
  checkActivation: () => ipcRenderer.invoke('check-activation'),
  activateWithCode: (code) => ipcRenderer.invoke('activate-with-code', code),
  skipActivation: () => ipcRenderer.invoke('skip-activation'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  
  // Usage tracking
  trackUsage: (usageData) => ipcRenderer.invoke('track-usage', usageData),
  getUsageStats: () => ipcRenderer.invoke('get-usage-stats'),
  checkUsageLimits: () => ipcRenderer.invoke('check-usage-limits'),
  
  // Event listeners
  onOverlayModeChanged: (callback) => {
    ipcRenderer.on('overlay-mode-changed', (event, isOverlay) => callback(isOverlay));
  },
  
  onUserLoggedOut: (callback) => {
    ipcRenderer.on('user-logged-out', callback);
  },
  
  // Remove listeners
  removeAllListeners: (channel) => {
    ipcRenderer.removeAllListeners(channel);
  }
});

// Security: Remove access to Node.js APIs in renderer
delete window.require;
delete window.exports;
delete window.module;

// Prevent new window creation
window.addEventListener('DOMContentLoaded', () => {
  // Prevent context menu
  document.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });
  
  // Prevent drag and drop of files (except in designated areas)
  document.addEventListener('dragover', (e) => {
    if (!e.target.classList.contains('drop-zone')) {
      e.preventDefault();
    }
  });
  
  document.addEventListener('drop', (e) => {
    if (!e.target.classList.contains('drop-zone')) {
      e.preventDefault();
    }
  });
  
  // Prevent text selection in non-input elements
  document.addEventListener('selectstart', (e) => {
    if (!['INPUT', 'TEXTAREA'].includes(e.target.tagName)) {
      e.preventDefault();
    }
  });
});

// Console security - remove in production
if (process.env.NODE_ENV !== 'development') {
  console.log = () => {};
  console.warn = () => {};
  console.error = () => {};
  console.info = () => {};
  console.debug = () => {};
}
