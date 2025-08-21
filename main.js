const { app, BrowserWindow, ipcMain, globalShortcut, dialog, screen, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// File parsing dependencies
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

let mainWindow;
let isOverlayMode = false;
let currentUser = null;

// Enable live reload for development
if (process.env.NODE_ENV === 'development') {
  require('electron-reload')(__dirname, {
    electron: path.join(__dirname, '..', 'node_modules', '.bin', 'electron'),
    hardResetMethod: 'exit'
  });
}

function createWindow() {
  // Get primary display dimensions
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  mainWindow = new BrowserWindow({
    width: 400,
    height: 600,
    x: width - 420,
    y: 20,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true
    },
    show: false,
    titleBarStyle: 'hidden',
    vibrancy: 'ultra-dark', // macOS
    backgroundMaterial: 'acrylic' // Windows 11
  });

  mainWindow.loadFile('index.html');

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    
    // Enable screen recording protection
    mainWindow.setContentProtection(true);
    
    // Set initial window properties
    mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    mainWindow.setAlwaysOnTop(true, 'screen-saver');
  });

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Prevent navigation
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl);
    if (parsedUrl.origin !== 'file://') {
      event.preventDefault();
    }
  });

  // Development tools
  if (process.env.NODE_ENV === 'development') {
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  }
}

// App event handlers
app.whenReady().then(() => {
  createWindow();
  
  // Register global shortcuts
  registerGlobalShortcuts();
  
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // Unregister all shortcuts
  globalShortcut.unregisterAll();
  
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

// Global shortcuts
function registerGlobalShortcuts() {
  // Toggle visibility shortcut
  const toggleShortcut = process.platform === 'darwin' ? 'Cmd+Shift+O' : 'Ctrl+Shift+O';
  
  globalShortcut.register(toggleShortcut, () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
  
  // Exit overlay mode shortcut
  const exitOverlayShortcut = process.platform === 'darwin' ? 'Cmd+Shift+E' : 'Ctrl+Shift+E';
  
  globalShortcut.register(exitOverlayShortcut, () => {
    if (mainWindow && isOverlayMode) {
      // Exit overlay mode
      isOverlayMode = false;
      mainWindow.setIgnoreMouseEvents(false);
      mainWindow.setOpacity(1.0);
      mainWindow.webContents.send('overlay-mode-changed', false);
      mainWindow.focus();
    }
  });
}

// Google authentication handlers
ipcMain.handle('google-login', async () => {
  try {
    // Open Google OAuth URL in default browser
    const clientId = 'your-google-client-id'; // This should be configured
    const redirectUri = 'http://localhost:3000/auth/callback'; // This should be configured
    const scope = 'openid profile email';
    
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${clientId}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `response_type=code&` +
      `scope=${encodeURIComponent(scope)}&` +
      `access_type=offline&` +
      `prompt=consent`;
    
    // For now, show instructions to user since full OAuth setup requires configuration
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'Google Authentication Setup Required',
      message: 'Google OAuth Setup Required',
      detail: 'To use Google authentication, please:\n\n' +
              '1. Set up Google OAuth credentials\n' +
              '2. Configure the client ID and redirect URI\n' +
              '3. See GOOGLE_OAUTH_SETUP.md for detailed instructions\n\n' +
              'For now, you can skip authentication and use the app directly.',
      buttons: ['Skip Authentication', 'Open Setup Guide', 'Cancel'],
      defaultId: 0,
      cancelId: 2
    });
    
    if (result.response === 0) {
      // Skip authentication - allow user to proceed
      currentUser = {
        id: 'local-user',
        name: 'Local User',
        email: 'user@local.app',
        picture: null
      };
      return { success: true, user: currentUser };
    } else if (result.response === 1) {
      // Open setup guide
      shell.openExternal('https://github.com/your-repo/interview-app/blob/main/GOOGLE_OAUTH_SETUP.md');
      return { error: 'Authentication cancelled - setup required' };
    } else {
      return { error: 'Authentication cancelled' };
    }
  } catch (error) {
    console.error('Google login error:', error);
    return { error: error.message };
  }
});

ipcMain.handle('google-logout', async () => {
  try {
    currentUser = null;
    
    // Notify renderer process about logout
    if (mainWindow) {
      mainWindow.webContents.send('user-logged-out');
    }
    
    return { success: true };
  } catch (error) {
    console.error('Logout error:', error);
    return { error: error.message };
  }
});

ipcMain.handle('get-current-user', () => {
  return currentUser;
});

// IPC Handlers
ipcMain.handle('toggle-overlay-mode', async () => {
  if (!mainWindow) return false;
  
  isOverlayMode = !isOverlayMode;
  
  if (isOverlayMode) {
    // Enable overlay mode - transparent and click-through
    mainWindow.setIgnoreMouseEvents(true, { forward: true });
    mainWindow.setOpacity(0.8);
    mainWindow.webContents.send('overlay-mode-changed', true);
  } else {
    // Disable overlay mode - normal interaction
    mainWindow.setIgnoreMouseEvents(false);
    mainWindow.setOpacity(1.0);
    mainWindow.webContents.send('overlay-mode-changed', false);
  }
  
  return isOverlayMode;
});

ipcMain.handle('get-overlay-mode', async () => {
  return isOverlayMode;
});

ipcMain.handle('minimize-window', async () => {
  if (mainWindow) {
    // Instead of minimizing, hide the window so it can be restored with global shortcut
    mainWindow.hide();
  }
});

ipcMain.handle('close-window', async () => {
  if (mainWindow) {
    mainWindow.close();
  }
});

ipcMain.handle('set-window-position', async (event, x, y) => {
  if (mainWindow) {
    mainWindow.setPosition(x, y);
  }
});

// File handling for resume upload
ipcMain.handle('select-resume-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Documents', extensions: ['pdf', 'doc', 'docx', 'txt'] },
      { name: 'PDF Files', extensions: ['pdf'] },
      { name: 'Word Documents', extensions: ['doc', 'docx'] },
      { name: 'Text Files', extensions: ['txt'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (result.canceled) {
    return null;
  }

  const filePath = result.filePaths[0];
  const fileExtension = path.extname(filePath).toLowerCase();
  
  try {
    let extractedText = '';
    
    switch (fileExtension) {
      case '.pdf':
        extractedText = await extractTextFromPDF(filePath);
        break;
      case '.doc':
      case '.docx':
        extractedText = await extractTextFromWord(filePath);
        break;
      case '.txt':
        extractedText = await extractTextFromTxt(filePath);
        break;
      default:
        throw new Error('Unsupported file format');
    }
    
    return {
      fileName: path.basename(filePath),
      filePath: filePath,
      content: extractedText,
      fileType: fileExtension
    };
  } catch (error) {
    console.error('Error processing file:', error);
    return {
      error: `Failed to process file: ${error.message}`
    };
  }
});

// File extraction functions
async function extractTextFromPDF(filePath) {
  const dataBuffer = fs.readFileSync(filePath);
  const data = await pdfParse(dataBuffer);
  return data.text;
}

async function extractTextFromWord(filePath) {
  const result = await mammoth.extractRawText({ path: filePath });
  return result.value;
}

async function extractTextFromTxt(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

// API request handler for AI services
ipcMain.handle('make-api-request', async (event, requestData) => {
  const { url, options } = requestData;
  
  try {
    const fetch = (await import('node-fetch')).default;
    const response = await fetch(url, options);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    return { success: true, data };
  } catch (error) {
    console.error('API request failed:', error);
    return { success: false, error: error.message };
  }
});

// Window drag functionality
ipcMain.handle('start-drag', async (event) => {
  if (mainWindow && !isOverlayMode) {
    const [x, y] = mainWindow.getPosition();
    return { x, y };
  }
  return null;
});

// System information
ipcMain.handle('get-system-info', async () => {
  return {
    platform: process.platform,
    version: app.getVersion(),
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node
  };
});

// Error handling
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});
