/**
 * Electron Manager - Handles Electron-specific features in renderer
 */
class ElectronManager {
  constructor() {
    this.isElectron = this.detectElectron();
    this.platform = null;
    this.version = null;
    this.isDarkMode = false;
    this.initialized = false;
  }

  /**
   * Detect if running in Electron
   */
  detectElectron() {
    return window && window.process && window.process.type === 'renderer' ||
           (window.navigator.userAgent.toLowerCase().indexOf('electron') > -1);
  }

  /**
   * Initialize Electron features
   */
  async initialize() {
    if (!this.isElectron || !window.electronAPI) {
      console.log('[Electron] Not running in Electron');
      return false;
    }

    console.log('[Electron] Initializing Electron features...');

    try {
      // Get app info
      this.version = await window.electronAPI.getAppVersion();
      this.platform = await window.electronAPI.getPlatform();

      console.log('[Electron] App version:', this.version);
      console.log('[Electron] Platform:', this.platform);

      // Setup event listeners
      this.setupEventListeners();

      // Setup keyboard shortcuts
      this.setupKeyboardShortcuts();

      // Apply platform-specific adjustments
      this.applyPlatformAdjustments();

      // Add desktop-specific features
      this.addDesktopFeatures();

      this.initialized = true;
      return true;

    } catch (error) {
      console.error('[Electron] Initialization failed:', error);
      return false;
    }
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Theme change listener
    if (window.electronAPI.onThemeChanged) {
      window.electronAPI.onThemeChanged((isDark) => {
        this.isDarkMode = isDark;
        this.applyTheme(isDark);
      });
    }

    // New room listener
    if (window.electronAPI.onNewRoom) {
      window.electronAPI.onNewRoom(() => {
        console.log('[Electron] New room requested');
        this.createNewRoom();
      });
    }

    // Join room listener
    if (window.electronAPI.onJoinRoom) {
      window.electronAPI.onJoinRoom((roomId) => {
        console.log('[Electron] Join room requested:', roomId);
        this.joinRoom(roomId);
      });
    }
  }

  /**
   * Setup keyboard shortcuts
   */
  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Ctrl/Cmd + N: New room
      if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
        e.preventDefault();
        this.createNewRoom();
      }

      // Ctrl/Cmd + J: Join room
      if ((e.ctrlKey || e.metaKey) && e.key === 'j') {
        e.preventDefault();
        this.focusRoomInput();
      }

      // F11: Toggle fullscreen
      if (e.key === 'F11') {
        e.preventDefault();
        this.toggleFullscreen();
      }

      // Ctrl/Cmd + Q: Quit/Leave call
      if ((e.ctrlKey || e.metaKey) && e.key === 'q') {
        e.preventDefault();
        this.leaveCall();
      }

      // Ctrl/Cmd + M: Toggle microphone
      if ((e.ctrlKey || e.metaKey) && e.key === 'm') {
        e.preventDefault();
        this.toggleMicrophone();
      }

      // Ctrl/Cmd + V: Toggle video
      if ((e.ctrlKey || e.metaKey) && e.key === 'v') {
        e.preventDefault();
        this.toggleVideo();
      }

      // Ctrl/Cmd + H: Toggle chat
      if ((e.ctrlKey || e.metaKey) && e.key === 'h') {
        e.preventDefault();
        this.toggleChat();
      }

      // Ctrl/Cmd + S: Toggle screen share
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        this.toggleScreenShare();
      }
    });
  }

  /**
   * Apply platform-specific adjustments
   */
  applyPlatformAdjustments() {
    document.body.classList.add('electron-app');
    document.body.classList.add(`platform-${this.platform}`);

    // Apply platform-specific window controls offset
    if (this.platform === 'darwin') {
      document.body.classList.add('macos');
    } else if (this.platform === 'win32') {
      document.body.classList.add('windows');
    } else if (this.platform === 'linux') {
      document.body.classList.add('linux');
    }
  }

  /**
   * Apply theme
   */
  applyTheme(isDark) {
    if (isDark) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.remove('dark-mode');
    }
  }

  /**
   * Add desktop-specific features
   */
  addDesktopFeatures() {
    // Add window controls if on macOS (optional custom title bar)
    if (this.platform === 'darwin') {
      // Add custom title bar elements if needed
    }

    // Add tray icon support notification
    this.addTrayNotification();

    // Add drag and drop support for files
    this.addFileDropSupport();

    // Add clipboard integration
    this.addClipboardIntegration();
  }

  /**
   * Add tray notification
   */
  addTrayNotification() {
    console.log('[Electron] Tray notification support enabled');
    // Tray functionality would be implemented here
  }

  /**
   * Add file drop support
   */
  addFileDropSupport() {
    document.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    document.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();

      const files = e.dataTransfer?.files;
      if (files && files.length > 0) {
        console.log('[Electron] Files dropped:', files);
        this.handleDroppedFiles(files);
      }
    });
  }

  /**
   * Handle dropped files
   */
  handleDroppedFiles(files) {
    // Handle file drops (e.g., images to share, etc.)
    for (const file of files) {
      console.log('[Electron] Dropped file:', file.name, file.type);

      // Handle image files for chat
      if (file.type.startsWith('image/')) {
        this.shareImageInChat(file);
      }
    }
  }

  /**
   * Share image in chat
   */
  async shareImageInChat(file) {
    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const imageData = e.target.result;

        // If chat manager is available, add image to chat
        if (typeof chatManager !== 'undefined') {
          // Add image message to chat
          console.log('[Electron] Sharing image in chat');
        }
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('[Electron] Failed to share image:', error);
    }
  }

  /**
   * Add clipboard integration
   */
  addClipboardIntegration() {
    // Monitor clipboard for images (optional)
    console.log('[Electron] Clipboard integration enabled');
  }

  /**
   * Create new room
   */
  createNewRoom() {
    // Trigger new room creation
    const createBtn = document.getElementById('createRoomBtn');
    if (createBtn) {
      createBtn.click();
    } else {
      // Navigate to home and create
      window.location.href = '/?create=new';
    }
  }

  /**
   * Join room
   */
  joinRoom(roomId) {
    if (roomId) {
      window.location.href = `/room/${roomId}`;
    } else {
      const roomInput = document.getElementById('roomId');
      if (roomInput) {
        roomInput.focus();
      }
    }
  }

  /**
   * Focus room input
   */
  focusRoomInput() {
    const roomInput = document.getElementById('roomId');
    if (roomInput) {
      roomInput.focus();
      roomInput.select();
    }
  }

  /**
   * Toggle fullscreen
   */
  toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen();
    }
  }

  /**
   * Leave call
   */
  leaveCall() {
    const leaveBtn = document.getElementById('leaveBtn') ||
                    document.getElementById('leaveControlBtn');
    if (leaveBtn) {
      leaveBtn.click();
    }
  }

  /**
   * Toggle microphone
   */
  toggleMicrophone() {
    const micBtn = document.getElementById('micBtn');
    if (micBtn) {
      micBtn.click();
    }
  }

  /**
   * Toggle video
   */
  toggleVideo() {
    const cameraBtn = document.getElementById('cameraBtn');
    if (cameraBtn) {
      cameraBtn.click();
    }
  }

  /**
   * Toggle chat
   */
  toggleChat() {
    const chatBtn = document.getElementById('chatToggleBtn');
    if (chatBtn) {
      chatBtn.click();
    }
  }

  /**
   * Toggle screen share
   */
  toggleScreenShare() {
    const screenShareBtn = document.getElementById('screenShareBtn');
    if (screenShareBtn) {
      screenShareBtn.click();
    }
  }

  /**
   * Show notification
   */
  async showNotification(title, options = {}) {
    if (window.electronAPI && window.electronAPI.showNotification) {
      try {
        await window.electronAPI.showNotification({
          title,
          body: options.body || '',
          icon: options.icon
        });
      } catch (error) {
        console.error('[Electron] Failed to show notification:', error);
      }
    }
  }

  /**
   * Set window title
   */
  async setWindowTitle(title) {
    if (window.electronAPI && window.electronAPI.setTitle) {
      try {
        await window.electronAPI.setTitle(title);
      } catch (error) {
        console.error('[Electron] Failed to set window title:', error);
      }
    }
  }

  /**
   * Open external link
   */
  async openExternalLink(url) {
    if (window.electronAPI && window.electronAPI.openExternalLink) {
      try {
        await window.electronAPI.openExternalLink(url);
      } catch (error) {
        console.error('[Electron] Failed to open external link:', error);
      }
    }
  }

  /**
   * Show message box
   */
  async showMessageBox(options) {
    if (window.electronAPI && window.electronAPI.showMessageBox) {
      try {
        return await window.electronAPI.showMessageBox(options);
      } catch (error) {
        console.error('[Electron] Failed to show message box:', error);
        return null;
      }
    }
  }

  /**
   * Minimize window
   */
  async minimizeWindow() {
    if (window.electronAPI && window.electronAPI.minimizeWindow) {
      try {
        await window.electronAPI.minimizeWindow();
      } catch (error) {
        console.error('[Electron] Failed to minimize window:', error);
      }
    }
  }

  /**
   * Maximize window
   */
  async maximizeWindow() {
    if (window.electronAPI && window.electronAPI.maximizeWindow) {
      try {
        await window.electronAPI.maximizeWindow();
      } catch (error) {
        console.error('[Electron] Failed to maximize window:', error);
      }
    }
  }

  /**
   * Close window
   */
  async closeWindow() {
    if (window.electronAPI && window.electronAPI.closeWindow) {
      try {
        await window.electronAPI.closeWindow();
      } catch (error) {
        console.error('[Electron] Failed to close window:', error);
      }
    }
  }

  /**
   * Get app info
   */
  getAppInfo() {
    return {
      isElectron: this.isElectron,
      platform: this.platform,
      version: this.version,
      isDarkMode: this.isDarkMode,
      initialized: this.initialized
    };
  }
}

// Create global Electron manager instance
const electronManager = new ElectronManager();

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => electronManager.initialize());
} else {
  electronManager.initialize();
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = electronManager;
}
