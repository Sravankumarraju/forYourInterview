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
    width: 800,
    height: 700,
    minWidth: 400,
    minHeight: 500,
    x: width - 820,
    y: 20,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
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
    // Use a public Google Client ID (safe to embed in client applications)
    const clientId = '764086051850-6qr4p6gpi6hn506pt8ejuq83di341hur.apps.googleusercontent.com';
    const redirectUri = 'urn:ietf:wg:oauth:2.0:oob'; // For installed applications
    const scope = 'openid profile email';
    
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?` +
      `client_id=${clientId}&` +
      `redirect_uri=${encodeURIComponent(redirectUri)}&` +
      `response_type=code&` +
      `scope=${encodeURIComponent(scope)}&` +
      `access_type=offline&` +
      `prompt=consent`;
    
    // Open the authentication URL in the default browser
    await shell.openExternal(authUrl);
    
    // Show dialog for user to input the authorization code
    const result = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'For Your Interview - Google Authentication',
      message: 'Complete Authentication in Browser',
      detail: 'A browser window has opened for Google authentication.\n\n' +
              '1. Sign in to your Google account\n' +
              '2. Grant permissions to For Your Interview\n' +
              '3. Copy the authorization code from the browser\n' +
              '4. Click "Enter Code" to paste it here\n\n' +
              'Or click "Skip" to use the app without Google authentication.',
      buttons: ['Enter Code', 'Skip Authentication', 'Cancel'],
      defaultId: 0,
      cancelId: 2
    });
    
    if (result.response === 0) {
      // User wants to enter the authorization code
      return await handleAuthorizationCode(clientId);
    } else if (result.response === 1) {
      // Skip authentication - allow user to proceed
      currentUser = {
        id: 'local-user',
        name: 'Local User',
        email: 'user@local.app',
        picture: null
      };
      return { success: true, user: currentUser };
    } else {
      return { error: 'Authentication cancelled' };
    }
  } catch (error) {
    console.error('Google login error:', error);
    return { error: error.message };
  }
});

// Handle authorization code input and token exchange
async function handleAuthorizationCode(clientId) {
  try {
    // Show input dialog for authorization code
    const { response, checkboxChecked } = await dialog.showMessageBox(mainWindow, {
      type: 'question',
      title: 'For Your Interview - Enter Authorization Code',
      message: 'Paste Authorization Code',
      detail: 'Please paste the authorization code you received from Google:',
      buttons: ['OK', 'Cancel'],
      defaultId: 0,
      cancelId: 1
    });
    
    if (response === 1) {
      return { error: 'Authorization cancelled' };
    }
    
    // Create a simple input window for the code
    const codeWindow = new BrowserWindow({
      width: 500,
      height: 300,
      parent: mainWindow,
      modal: true,
      show: false,
      frame: true,
      resizable: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js')
      }
    });
    
    // Create HTML content for code input
    const inputHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>For Your Interview - Enter Authorization Code</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            padding: 20px;
            background: #f5f5f5;
            margin: 0;
          }
          .container {
            background: white;
            padding: 30px;
            border-radius: 8px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.1);
          }
          h2 {
            color: #333;
            margin-top: 0;
          }
          .instructions {
            color: #666;
            margin-bottom: 20px;
            line-height: 1.5;
          }
          input[type="text"] {
            width: 100%;
            padding: 12px;
            border: 2px solid #ddd;
            border-radius: 4px;
            font-size: 14px;
            margin-bottom: 20px;
            box-sizing: border-box;
          }
          input[type="text"]:focus {
            outline: none;
            border-color: #4285f4;
          }
          .buttons {
            text-align: right;
          }
          button {
            padding: 10px 20px;
            margin-left: 10px;
            border: none;
            border-radius: 4px;
            cursor: pointer;
            font-size: 14px;
          }
          .primary {
            background: #4285f4;
            color: white;
          }
          .primary:hover {
            background: #3367d6;
          }
          .secondary {
            background: #f8f9fa;
            color: #333;
            border: 1px solid #ddd;
          }
          .secondary:hover {
            background: #e8f0fe;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <h2>🔐 Enter Authorization Code</h2>
          <div class="instructions">
            Please paste the authorization code you received from Google after completing authentication in your browser.
          </div>
          <input type="text" id="authCode" placeholder="Paste your authorization code here..." autofocus>
          <div class="buttons">
            <button type="button" class="secondary" onclick="window.close()">Cancel</button>
            <button type="button" class="primary" onclick="submitCode()">Continue</button>
          </div>
        </div>
        <script>
          function submitCode() {
            const code = document.getElementById('authCode').value.trim();
            if (code) {
              window.electronAPI.submitAuthCode(code);
            } else {
              alert('Please enter the authorization code');
            }
          }
          
          document.getElementById('authCode').addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
              submitCode();
            }
          });
        </script>
      </body>
      </html>
    `;
    
    // Load the HTML content
    codeWindow.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(inputHtml));
    codeWindow.show();
    
    // Handle code submission
    return new Promise((resolve) => {
      ipcMain.once('submit-auth-code', async (event, authCode) => {
        codeWindow.close();
        
        try {
          // Exchange authorization code for access token
          const tokenResponse = await exchangeCodeForToken(clientId, authCode);
          
          if (tokenResponse.access_token) {
            // Get user info from Google
            const userInfo = await getUserInfo(tokenResponse.access_token);
            
            currentUser = {
              id: userInfo.id,
              name: userInfo.name,
              email: userInfo.email,
              picture: userInfo.picture
            };
            
            resolve({ success: true, user: currentUser });
          } else {
            resolve({ error: 'Failed to get access token' });
          }
        } catch (error) {
          console.error('Token exchange error:', error);
          resolve({ error: 'Authentication failed: ' + error.message });
        }
      });
      
      codeWindow.on('closed', () => {
        resolve({ error: 'Authentication cancelled' });
      });
    });
    
  } catch (error) {
    console.error('Authorization code handling error:', error);
    return { error: error.message };
  }
}

// Exchange authorization code for access token
async function exchangeCodeForToken(clientId, authCode) {
  const fetch = (await import('node-fetch')).default;
  
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: '', // Not needed for public clients
      code: authCode,
      grant_type: 'authorization_code',
      redirect_uri: 'urn:ietf:wg:oauth:2.0:oob'
    })
  });
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error_description || 'Token exchange failed');
  }
  
  return await response.json();
}

// Get user information from Google
async function getUserInfo(accessToken) {
  const fetch = (await import('node-fetch')).default;
  
  const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
    headers: {
      'Authorization': `Bearer ${accessToken}`
    }
  });
  
  if (!response.ok) {
    throw new Error('Failed to get user information');
  }
  
  return await response.json();
}

// Handle auth code submission from the input window
ipcMain.handle('submit-auth-code', async (event, authCode) => {
  event.sender.emit('submit-auth-code', authCode);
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
