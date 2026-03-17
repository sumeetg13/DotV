/**
 * PWA Manager - Handles Progressive Web App functionality
 */
class PWAManager {
  constructor() {
    this.isInstallable = false;
    this.deferredPrompt = null;
    this.isOffline = !navigator.onLine;
    this.swRegistration = null;
  }

  /**
   * Initialize PWA functionality
   */
  async initialize() {
    // Register service worker
    await this.registerServiceWorker();

    // Setup online/offline listeners
    this.setupConnectivityListeners();

    // Setup install prompt listeners
    this.setupInstallPrompt();

    // Update online status
    this.updateOnlineStatus();
  }

  /**
   * Register service worker
   */
  async registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/'
        });

        this.swRegistration = registration;
        console.log('[PWA] Service Worker registered:', registration);

        // Listen for updates
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // New version available
              this.onUpdateAvailable();
            }
          });
        });

        // Request notification permission
        await this.requestNotificationPermission();

      } catch (error) {
        console.error('[PWA] Service Worker registration failed:', error);
      }
    } else {
      console.warn('[PWA] Service Workers not supported');
    }
  }

  /**
   * Request notification permission
   */
  async requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      try {
        const permission = await Notification.requestPermission();
        console.log('[PWA] Notification permission:', permission);
        return permission;
      } catch (error) {
        console.error('[PWA] Failed to request notification permission:', error);
      }
    }
    return Notification.permission;
  }

  /**
   * Setup connectivity listeners
   */
  setupConnectivityListeners() {
    window.addEventListener('online', () => {
      this.isOffline = false;
      this.updateOnlineStatus();
      this.onOnline();
    });

    window.addEventListener('offline', () => {
      this.isOffline = true;
      this.updateOnlineStatus();
      this.onOffline();
    });
  }

  /**
   * Setup install prompt listeners
   */
  setupInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (event) => {
      // Prevent default banner
      event.preventDefault();

      // Store event for later use
      this.deferredPrompt = event;
      this.isInstallable = true;

      console.log('[PWA] App is installable');

      // Show custom install UI if available
      this.onInstallable();
    });

    window.addEventListener('appinstalled', () => {
      // App was installed
      this.isInstallable = false;
      this.deferredPrompt = null;
      this.onInstalled();
    });
  }

  /**
   * Prompt user to install app
   */
  async promptInstall() {
    if (!this.deferredPrompt) {
      console.warn('[PWA] No install prompt available');
      return false;
    }

    try {
      // Show install prompt
      this.deferredPrompt.prompt();

      // Wait for user response
      const { outcome } = await this.deferredPrompt.userChoice;

      console.log('[PWA] Install prompt outcome:', outcome);

      // Clear deferred prompt
      this.deferredPrompt = null;

      return outcome === 'accepted';
    } catch (error) {
      console.error('[PWA] Install prompt failed:', error);
      return false;
    }
  }

  /**
   * Check if app is installable
   */
  canInstall() {
    return this.isInstallable;
  }

  /**
   * Check if running in standalone mode (installed PWA)
   */
  isStandalone() {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true
    );
  }

  /**
   * Check if currently offline
   */
  getIsOffline() {
    return this.isOffline;
  }

  /**
   * Update online status UI
   */
  updateOnlineStatus() {
    const connectionStatus = document.getElementById('connectionStatus');
    if (connectionStatus) {
      connectionStatus.classList.toggle('offline', this.isOffline);
    }
  }

  /**
   * Show notification
   */
  async showNotification(title, options = {}) {
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        if (this.swRegistration) {
          await this.swRegistration.showNotification(title, {
            icon: '/icons/icon-192x192.png',
            badge: '/icons/icon-72x72.png',
            vibrate: [200, 100, 200],
            ...options
          });
        } else {
          // Fallback to browser notification
          new Notification(title, options);
        }
      } catch (error) {
        console.error('[PWA] Failed to show notification:', error);
      }
    }
  }

  /**
   * Subscribe to push notifications
   */
  async subscribeToPush() {
    if (!this.swRegistration) {
      throw new Error('Service Worker not registered');
    }

    try {
      const subscription = await this.swRegistration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: this.urlBase64ToUint8Array(
          'YOUR_VAPID_PUBLIC_KEY_HERE'
        )
      });

      console.log('[PWA] Push subscription created:', subscription);
      return subscription;
    } catch (error) {
      console.error('[PWA] Push subscription failed:', error);
      throw error;
    }
  }

  /**
   * Convert URL base64 to Uint8Array
   */
  urlBase64ToUint8Array(base64String) {
    const padding '='.repeat((4 - base64String.length % 4) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }

    return outputArray;
  }

  /**
   * Send message to service worker
   */
  sendToSW(type, data) {
    if (this.swRegistration && this.swRegistration.active) {
      this.swRegistration.active.postMessage({ type, data });
    }
  }

  /**
   * Clear all caches
   */
  clearCache() {
    this.sendToSW('CLEAR_CACHE');
  }

  /**
   * Skip waiting for new service worker
   */
  skipWaiting() {
    this.sendToSW('SKIP_WAITING');
  }

  // Callbacks (can be overridden)
  onUpdateAvailable() {
    console.log('[PWA] Update available');
    // Show update notification to user
    this.showUpdateNotification();
  }

  onInstallable() {
    console.log('[PWA] App is installable');
    // Show install button if desired
  }

  onInstalled() {
    console.log('[PWA] App was installed');
    // Hide install button, show success message
  }

  onOnline() {
    console.log('[PWA] App is online');
    this.showNotification('Back Online', {
      body: 'Your connection has been restored',
      tag: 'online-status'
    });
  }

  onOffline() {
    console.log('[PWA] App is offline');
    this.showNotification('You\'re Offline', {
      body: 'Some features may be limited',
      tag: 'offline-status'
    });
  }

  showUpdateNotification() {
    // Create update notification UI
    const updateBanner = document.createElement('div');
    updateBanner.id = 'updateBanner';
    updateBanner.className = 'update-banner';
    updateBanner.innerHTML = `
      <div class="update-banner-content">
        <span>A new version is available!</span>
        <button id="updateBtn" class="btn btn-sm btn-primary">Update Now</button>
      </div>
    `;

    document.body.appendChild(updateBanner);

    document.getElementById('updateBtn').addEventListener('click', () => {
      this.skipWaiting();
      window.location.reload();
    });
  }
}

// Create global PWA manager instance
const pwaManager = new PWAManager();
