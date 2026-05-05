/**
 * WindowManager - Manages window behavior and positioning
 * 
 * Responsibilities:
 * - Configure always-on-top behavior
 * - Save and restore window position
 * - Toggle window visibility
 */

class WindowManager {
  /**
   * @param {BrowserWindow} window - Electron BrowserWindow instance
   * @param {StorageManager} storageManager - Storage manager for persisting config
   */
  constructor(window, storageManager) {
    this.window = window;
    this.storageManager = storageManager;
    this.savePositionTimeout = null;
  }

  /**
   * Set the always-on-top flag for the window
   * @param {boolean} flag - Whether window should be always on top
   */
  setAlwaysOnTop(flag) {
    this.window.setAlwaysOnTop(flag);
  }

  /**
   * Save current window position to config with debouncing
   * Debounced to 300ms to avoid excessive I/O operations
   */
  savePosition() {
    // Clear existing timeout
    if (this.savePositionTimeout) {
      clearTimeout(this.savePositionTimeout);
    }

    // Debounce: wait 300ms before saving
    this.savePositionTimeout = setTimeout(async () => {
      try {
        const bounds = this.window.getBounds();
        const config = await this.storageManager.loadConfig();
        
        config.window = {
          x: bounds.x,
          y: bounds.y,
          width: bounds.width,
          height: bounds.height
        };
        
        await this.storageManager.saveConfig(config);
      } catch (error) {
        console.error('Error saving window position:', error);
      }
      this.savePositionTimeout = null;
    }, 300);
  }

  /**
   * Restore window position from saved config
   * If no saved position exists, center the window on screen
   */
  async restorePosition() {
    try {
      const config = await this.storageManager.loadConfig();
      
      if (config.window && config.window.x !== null && config.window.y !== null) {
        // Restore saved position
        this.window.setBounds({
          x: config.window.x,
          y: config.window.y,
          width: config.window.width,
          height: config.window.height
        });
      } else {
        // No saved position - center the window
        this.window.center();
      }
    } catch (error) {
      console.error('Error restoring window position:', error);
      this.window.center();
    }
  }

  /**
   * Toggle window visibility
   * If visible, hide it. If hidden, show and focus it.
   */
  toggle() {
    if (this.window.isVisible()) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * Show and focus the window
   */
  show() {
    this.window.show();
    this.window.focus();
  }

  /**
   * Hide the window
   */
  hide() {
    this.window.hide();
  }
}

module.exports = WindowManager;
