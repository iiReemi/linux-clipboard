const { globalShortcut } = require('electron');

/**
 * GlobalShortcutsManager
 * 
 * Manages global keyboard shortcuts for the application.
 * Handles registration, unregistration, and error handling for global shortcuts.
 */
class GlobalShortcutsManager {
  /**
   * Creates a new GlobalShortcutsManager instance
   * @param {BrowserWindow} window - The Electron BrowserWindow instance to control
   */
  constructor(window) {
    this.window = window;
    this.registeredShortcuts = new Set();
  }

  /**
   * Registers a global shortcut with a callback
   * @param {string} accelerator - The keyboard shortcut (e.g., "CommandOrControl+Shift+V")
   * @param {Function} callback - The function to call when the shortcut is triggered
   * @returns {boolean} - True if registration succeeded, false otherwise
   */
  register(accelerator, callback) {
    try {
      // Check if already registered
      if (this.registeredShortcuts.has(accelerator)) {
        console.warn(`Shortcut ${accelerator} is already registered`);
        return true;
      }

      // Attempt to register the shortcut
      const success = globalShortcut.register(accelerator, callback);
      
      if (success) {
        this.registeredShortcuts.add(accelerator);
        console.log(`Successfully registered global shortcut: ${accelerator}`);
        return true;
      } else {
        console.error(`Failed to register global shortcut: ${accelerator}`);
        return false;
      }
    } catch (error) {
      console.error(`Error registering shortcut ${accelerator}:`, error);
      return false;
    }
  }

  /**
   * Unregisters all registered global shortcuts
   */
  unregisterAll() {
    try {
      globalShortcut.unregisterAll();
      this.registeredShortcuts.clear();
      console.log('All global shortcuts unregistered');
    } catch (error) {
      console.error('Error unregistering shortcuts:', error);
    }
  }

  /**
   * Checks if a specific shortcut is registered
   * @param {string} accelerator - The keyboard shortcut to check
   * @returns {boolean} - True if the shortcut is registered
   */
  isRegistered(accelerator) {
    return globalShortcut.isRegistered(accelerator);
  }
}

module.exports = GlobalShortcutsManager;
