const fs = require('fs').promises;
const path = require('path');

/**
 * StorageManager handles persistence of clipboard history and application configuration
 * to JSON files in the user data directory.
 */
class StorageManager {
  /**
   * @param {string} dataPath - Path to the user data directory (e.g., app.getPath('userData'))
   */
  constructor(dataPath) {
    this.dataPath = dataPath;
    this.historyPath = path.join(dataPath, 'history.json');
    this.configPath = path.join(dataPath, 'config.json');
  }

  /**
   * Load clipboard history from disk
   * @returns {Promise<Array<HistoryItem>>} Array of history items
   * Requirements: 1.1, 1.3, 1.4
   */
  async loadHistory() {
    try {
      const data = await fs.readFile(this.historyPath, 'utf-8');
      const history = JSON.parse(data);
      
      // Validate that it's an array
      if (!Array.isArray(history)) {
        console.warn('History file contains invalid data (not an array), creating backup');
        await this.createBackup(this.historyPath);
        return [];
      }
      
      return history;
    } catch (error) {
      if (error.code === 'ENOENT') {
        // File doesn't exist - first run
        return [];
      }
      
      if (error instanceof SyntaxError) {
        // Corrupted JSON
        console.error('Corrupted history file detected, creating backup');
        await this.createBackup(this.historyPath);
        return [];
      }
      
      // Other errors (permissions, etc.)
      console.error('Error loading history:', error);
      return [];
    }
  }

  /**
   * Save clipboard history to disk
   * @param {Array<HistoryItem>} history - Array of history items to save
   * @returns {Promise<void>}
   * Requirements: 1.2
   */
  async saveHistory(history) {
    try {
      const data = JSON.stringify(history, null, 2);
      await fs.writeFile(this.historyPath, data, 'utf-8');
    } catch (error) {
      console.error('Error saving history:', error);
      // Don't throw - allow app to continue in read-only mode
    }
  }

  /**
   * Load application configuration from disk
   * @returns {Promise<Config>} Configuration object
   * Requirements: 4.1, 4.4, 4.5
   */
  async loadConfig() {
    const defaultConfig = {
      window: {
        x: null,
        y: null,
        width: 800,
        height: 600
      },
      shortcuts: {
        toggle: 'Control+CapsLock'
      },
      autoStart: false,
      maxHistorySize: 50,
      version: '1.0'
    };

    try {
      const data = await fs.readFile(this.configPath, 'utf-8');
      const config = JSON.parse(data);
      
      // Validate config structure
      if (!config.window || !config.shortcuts) {
        console.warn('Config file has invalid structure, creating backup');
        await this.createBackup(this.configPath);
        await this.saveConfig(defaultConfig);
        return defaultConfig;
      }
      
      // Merge with defaults to ensure all fields exist
      return {
        ...defaultConfig,
        ...config,
        window: { ...defaultConfig.window, ...config.window },
        shortcuts: { ...defaultConfig.shortcuts, ...config.shortcuts }
      };
    } catch (error) {
      if (error.code === 'ENOENT') {
        // File doesn't exist - first run, save default config
        await this.saveConfig(defaultConfig);
        return defaultConfig;
      }
      
      if (error instanceof SyntaxError) {
        // Corrupted JSON
        console.error('Corrupted config file detected, creating backup');
        await this.createBackup(this.configPath);
        await this.saveConfig(defaultConfig);
        return defaultConfig;
      }
      
      // Other errors
      console.error('Error loading config:', error);
      return defaultConfig;
    }
  }

  /**
   * Save application configuration to disk
   * @param {Config} config - Configuration object to save
   * @returns {Promise<void>}
   * Requirements: 4.2
   */
  async saveConfig(config) {
    try {
      const data = JSON.stringify(config, null, 2);
      await fs.writeFile(this.configPath, data, 'utf-8');
    } catch (error) {
      console.error('Error saving config:', error);
      // Don't throw - allow app to continue
    }
  }

  /**
   * Create a backup of a corrupted file
   * @param {string} filePath - Path to the file to backup
   * @returns {Promise<void>}
   * Requirements: 1.4, 4.5
   */
  async createBackup(filePath) {
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const backupPath = `${filePath}.backup-${timestamp}`;
      
      // Try to copy the corrupted file
      try {
        await fs.copyFile(filePath, backupPath);
        console.log(`Backup created: ${backupPath}`);
      } catch (copyError) {
        // If file doesn't exist or can't be copied, that's okay
        console.warn('Could not create backup:', copyError.message);
      }
      
      // Remove the corrupted file so a fresh one can be created
      try {
        await fs.unlink(filePath);
      } catch (unlinkError) {
        // If file doesn't exist, that's fine
        if (unlinkError.code !== 'ENOENT') {
          console.warn('Could not remove corrupted file:', unlinkError.message);
        }
      }
    } catch (error) {
      console.error('Error during backup process:', error);
      // Don't throw - this is a recovery operation
    }
  }
}

module.exports = StorageManager;
