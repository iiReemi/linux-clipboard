const { app, BrowserWindow, clipboard, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { v4: uuidv4 } = require('uuid');
const StorageManager = require('./storage-manager');
const WindowManager = require('./window-manager');
const GlobalShortcutsManager = require('./shortcuts-manager');

let win;
let history = [];
let storageManager;
let windowManager;
let shortcutsManager;

// Clipboard tracking variables (global scope for IPC handlers)
let lastClipboardText = '';
let lastClipboardImage = null;
let ignoreNextClipboardChange = 0;

// Default max history size
let maxHistorySize = 50;

async function createWindow() {
  // Initialize StorageManager with user data path
  storageManager = new StorageManager(app.getPath('userData'));
  
  // Load config to get max history size
  const initialConfig = await storageManager.loadConfig();
  maxHistorySize = initialConfig.maxHistorySize || 50;
  
  // Load existing history from disk
  const savedHistory = await storageManager.loadHistory();
  
  // Limit history to configured max on load
  if (savedHistory.length > maxHistorySize) {
    history = savedHistory.slice(-maxHistorySize);
    // Save the trimmed history back to disk
    await storageManager.saveHistory(history);
  } else {
    history = savedHistory;
  }
  
  win = new BrowserWindow({
    width: 1000,
    height: 600,
    autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      devTools: false
    }
  });

  win.loadFile('index.html');
  
  // Initialize WindowManager after creating BrowserWindow
  windowManager = new WindowManager(win, storageManager);
  
  // Configure always-on-top
  windowManager.setAlwaysOnTop(true);
  
  // Restore saved position or use default (centered)
  await windowManager.restorePosition();
  
  // Add listener for 'move' event to save position
  win.on('move', () => {
    windowManager.savePosition();
  });
  
  // Also save position when window is resized
  win.on('resize', () => {
    windowManager.savePosition();
  });
  
  // Initialize GlobalShortcutsManager after creating window
  shortcutsManager = new GlobalShortcutsManager(win);
  
  // Load saved shortcut from config or use default
  const config = await storageManager.loadConfig();
  const savedShortcut = config.shortcuts?.toggle || 'Control+CapsLock';
  
  // Register global shortcut
  // Connect shortcut to WindowManager toggle() method
  shortcutsManager.register(savedShortcut, () => {
    windowManager.toggle();
  });
  
  // Send initial history to renderer after page is loaded
  win.webContents.on('did-finish-load', () => {
    if (history.length > 0) {
      win.webContents.send('clipboard-update', history);
    }
  });

  // Monitorar clipboard a cada 1s
  lastClipboardText = clipboard.readText();
  lastClipboardImage = null;
  
  // Helper function to check if path is an image file
  function isImagePath(filePath) {
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp', '.svg'];
    const ext = path.extname(filePath).toLowerCase();
    return imageExtensions.includes(ext);
  }
  
  // Helper function to load image from file path
  function loadImageFromPath(filePath) {
    try {
      if (fs.existsSync(filePath) && isImagePath(filePath)) {
        const imageBuffer = fs.readFileSync(filePath);
        const base64 = imageBuffer.toString('base64');
        const ext = path.extname(filePath).toLowerCase().substring(1);
        const mimeType = ext === 'jpg' ? 'jpeg' : ext;
        return `data:image/${mimeType};base64,${base64}`;
      }
    } catch (err) {
      console.error('Error loading image from path:', err);
    }
    return null;
  }
  
  setInterval(() => {
    // Skip this check if we just copied something internally
    if (ignoreNextClipboardChange > 0) {
      ignoreNextClipboardChange--;
      return;
    }
    
    const text = clipboard.readText();
    const image = clipboard.readImage();
    
    // Check for image first
    if (!image.isEmpty()) {
      const imageDataUrl = image.toDataURL();
      
      // Check if image changed
      if (imageDataUrl !== lastClipboardImage) {
        lastClipboardImage = imageDataUrl;
        lastClipboardText = ''; // Reset text tracking
        
        console.log('Image detected in clipboard');
        
        // Check if image already exists in history
        const existingIndex = history.findIndex(item => item.content === imageDataUrl);
        
        if (existingIndex !== -1) {
          // Item exists - move it to the end (most recent)
          const existingItem = history.splice(existingIndex, 1)[0];
          existingItem.timestamp = Date.now();
          history.push(existingItem);
        } else {
          // Create new history item for image
          const historyItem = {
            id: uuidv4(),
            content: imageDataUrl,
            type: 'image',
            timestamp: Date.now(),
            pinned: false
          };
          
          history.push(historyItem);
          
          // Limit history to configured max (remove oldest unpinned)
          if (history.length > maxHistorySize) {
            const unpinnedItems = history.filter(item => !item.pinned);
            if (unpinnedItems.length > 0) {
              const oldestUnpinned = unpinnedItems[0];
              const indexToRemove = history.indexOf(oldestUnpinned);
              history.splice(indexToRemove, 1);
            }
          }
        }
        
        // Save history to disk immediately
        storageManager.saveHistory(history).catch(err => {
          console.error('Failed to save history:', err);
        });
        
        win.webContents.send('clipboard-update', history);
      }
    }
    // Check for text if no image
    else if (text && text !== lastClipboardText) {
      // Check if text is an image file path
      const imageDataUrl = loadImageFromPath(text.trim());
      
      if (imageDataUrl) {
        // It's an image file path - load and store the image
        lastClipboardText = text;
        lastClipboardImage = imageDataUrl;
        
        console.log('Image file path detected:', text);
        
        // Check if image already exists in history
        const existingIndex = history.findIndex(item => item.content === imageDataUrl);
        
        if (existingIndex !== -1) {
          // Item exists - move it to the end (most recent)
          const existingItem = history.splice(existingIndex, 1)[0];
          existingItem.timestamp = Date.now();
          history.push(existingItem);
        } else {
          const historyItem = {
            id: uuidv4(),
            content: imageDataUrl,
            type: 'image',
            timestamp: Date.now(),
            pinned: false
          };
          
          history.push(historyItem);
          
          // Limit history to configured max (remove oldest unpinned)
          if (history.length > maxHistorySize) {
            const unpinnedItems = history.filter(item => !item.pinned);
            if (unpinnedItems.length > 0) {
              const oldestUnpinned = unpinnedItems[0];
              const indexToRemove = history.indexOf(oldestUnpinned);
              history.splice(indexToRemove, 1);
            }
          }
        }
        
        storageManager.saveHistory(history).catch(err => {
          console.error('Failed to save history:', err);
        });
        
        win.webContents.send('clipboard-update', history);
      }
      // Regular text
      else if (!imageDataUrl) {
        lastClipboardText = text;
        lastClipboardImage = null; // Reset image tracking
        
        console.log('Text detected in clipboard:', text.substring(0, 50));
        
        // Check if text already exists in history
        const existingIndex = history.findIndex(item => item.content === text);
        
        if (existingIndex !== -1) {
          // Item exists - move it to the end (most recent)
          const existingItem = history.splice(existingIndex, 1)[0];
          existingItem.timestamp = Date.now();
          history.push(existingItem);
        } else {
          // Create new history item with id, timestamp, and pinned status
          const historyItem = {
            id: uuidv4(),
            content: text,
            type: 'text',
            timestamp: Date.now(),
            pinned: false
          };
          
          history.push(historyItem);
          
          // Limit history to configured max (remove oldest unpinned)
          if (history.length > maxHistorySize) {
            const unpinnedItems = history.filter(item => !item.pinned);
            if (unpinnedItems.length > 0) {
              const oldestUnpinned = unpinnedItems[0];
              const indexToRemove = history.indexOf(oldestUnpinned);
              history.splice(indexToRemove, 1);
            }
          }
        }
        
        // Save history to disk immediately
        storageManager.saveHistory(history).catch(err => {
          console.error('Failed to save history:', err);
        });
        
        win.webContents.send('clipboard-update', history);
      }
    }
  }, 1000);
}

app.whenReady().then(createWindow);

// IPC Handlers
ipcMain.on('clear-history', () => {
  // Clear the clipboard to prevent re-adding
  clipboard.clear();
  
  // Clear the history array
  history = [];
  
  // Save empty history to disk
  if (storageManager) {
    storageManager.saveHistory(history).catch(err => {
      console.error('Failed to save cleared history:', err);
    });
  }
  
  // Send empty history to renderer
  if (win && win.webContents) {
    win.webContents.send('clipboard-update', history);
  }
});

ipcMain.on('toggle-pin', (event, itemId) => {
  // Find the item in history
  const item = history.find(h => h.id === itemId);
  
  if (item) {
    // Toggle the pinned status
    item.pinned = !item.pinned;
    
    // Save updated history to disk
    if (storageManager) {
      storageManager.saveHistory(history).catch(err => {
        console.error('Failed to save history after pin toggle:', err);
      });
    }
    
    // Send updated history to renderer
    if (win && win.webContents) {
      win.webContents.send('clipboard-update', history);
    }
  }
});

ipcMain.on('remove-item', (event, itemId) => {
  // Remove the item from history
  history = history.filter(h => h.id !== itemId);
  
  // Save updated history to disk
  if (storageManager) {
    storageManager.saveHistory(history).catch(err => {
      console.error('Failed to save history after item removal:', err);
    });
  }
  
  // Send updated history to renderer
  if (win && win.webContents) {
    win.webContents.send('clipboard-update', history);
  }
});

ipcMain.on('copy-image', (event, dataUrl) => {
  try {
    // Convert data URL to NativeImage
    const nativeImage = require('electron').nativeImage.createFromDataURL(dataUrl);
    clipboard.writeImage(nativeImage);
    
    // Update tracking - store the new data URL that will be in clipboard
    const newDataUrl = nativeImage.toDataURL();
    lastClipboardImage = newDataUrl;
    lastClipboardText = '';
    
    // Set flag to ignore next clipboard changes (after updating tracking)
    ignoreNextClipboardChange = 3;
    
    console.log('Image copied to clipboard');
  } catch (err) {
    console.error('Failed to copy image to clipboard:', err);
  }
});

ipcMain.on('copy-text', (event, text) => {
  try {
    // Set flag to ignore next clipboard change
    ignoreNextClipboardChange = 2;
    
    // Copy text to clipboard
    clipboard.writeText(text);
    
    // Update tracking variables
    lastClipboardText = text;
    lastClipboardImage = null;
    
    console.log('Text copied to clipboard');
  } catch (err) {
    console.error('Failed to copy text to clipboard:', err);
    ignoreNextClipboardChange = 0;
  }
});

// Settings IPC Handlers
ipcMain.handle('get-settings', async () => {
  if (storageManager) {
    return await storageManager.loadConfig();
  }
  return null;
});

ipcMain.on('save-shortcut', async (event, shortcut) => {
  try {
    // Unregister old shortcut
    if (shortcutsManager) {
      shortcutsManager.unregisterAll();
    }
    
    // Register new shortcut
    const success = shortcutsManager.register(shortcut, () => {
      windowManager.toggle();
    });
    
    if (success) {
      // Save to config
      const config = await storageManager.loadConfig();
      config.shortcuts = config.shortcuts || {};
      config.shortcuts.toggle = shortcut;
      await storageManager.saveConfig(config);
      console.log(`Shortcut updated to: ${shortcut}`);
    } else {
      console.error(`Failed to register shortcut: ${shortcut}`);
    }
  } catch (err) {
    console.error('Error saving shortcut:', err);
  }
});

ipcMain.on('set-auto-start', async (event, enabled) => {
  try {
    if (process.platform === 'linux') {
      const autostartDir = path.join(os.homedir(), '.config', 'autostart');
      const desktopFile = path.join(autostartDir, 'linux-clipboard.desktop');
      
      if (enabled) {
        // Create autostart directory if it doesn't exist
        if (!fs.existsSync(autostartDir)) {
          fs.mkdirSync(autostartDir, { recursive: true });
        }
        
        // Determine the correct Exec path
        // When packaged: use the app's actual executable
        // When in dev: use electron with the app path
        let execCommand;
        if (app.isPackaged) {
          execCommand = process.execPath;
        } else {
          // In development, use the full electron path with the app directory
          execCommand = `${process.execPath} ${app.getAppPath()}`;
        }
        
        // Try to find the .desktop icon from installed location
        const iconPath = path.join(__dirname, 'icon.png');
        
        // Create .desktop file for autostart
        const desktopContent = `[Desktop Entry]
Type=Application
Version=1.0
Name=Linux Clipboard
Comment=Gerenciador de histórico da área de transferência
Exec=${execCommand}
Icon=${iconPath}
Terminal=false
Categories=Utility;
StartupNotify=false
X-GNOME-Autostart-enabled=true
`;
        
        fs.writeFileSync(desktopFile, desktopContent, 'utf8');
        console.log('Created autostart .desktop file:', desktopFile);
        console.log('Exec command:', execCommand);
      } else {
        // Remove .desktop file if it exists
        if (fs.existsSync(desktopFile)) {
          fs.unlinkSync(desktopFile);
          console.log('Removed autostart .desktop file');
        }
      }
    } else {
      // macOS/Windows: use Electron's built-in API
      app.setLoginItemSettings({
        openAtLogin: enabled,
        openAsHidden: false,
        path: process.execPath,
        args: []
      });
    }
    
    // Save to config
    const config = await storageManager.loadConfig();
    config.autoStart = enabled;
    await storageManager.saveConfig(config);
    console.log(`Auto-start ${enabled ? 'enabled' : 'disabled'}`);
  } catch (err) {
    console.error('Error setting auto-start:', err);
  }
});

// Unregister all global shortcuts when app is about to quit
app.on('will-quit', () => {
  if (shortcutsManager) {
    shortcutsManager.unregisterAll();
  }
});

ipcMain.on('save-max-history', async (event, value) => {
  try {
    const size = parseInt(value, 10);
    if (isNaN(size) || size < 5 || size > 500) {
      console.error('Invalid max history size:', value);
      return;
    }
    
    maxHistorySize = size;
    
    // Save to config
    const config = await storageManager.loadConfig();
    config.maxHistorySize = size;
    await storageManager.saveConfig(config);
    
    // Trim current history if needed
    if (history.length > maxHistorySize) {
      // Keep pinned items, remove oldest unpinned
      const pinned = history.filter(item => item.pinned);
      const unpinned = history.filter(item => !item.pinned);
      
      if (pinned.length >= maxHistorySize) {
        history = pinned.slice(-maxHistorySize);
      } else {
        const unpinnedSlots = maxHistorySize - pinned.length;
        history = [...pinned, ...unpinned.slice(-unpinnedSlots)];
      }
      
      await storageManager.saveHistory(history);
      
      if (win && win.webContents) {
        win.webContents.send('clipboard-update', history);
      }
    }
    
    console.log(`Max history size updated to: ${size}`);
  } catch (err) {
    console.error('Error saving max history size:', err);
  }
});
