/**
 * Mobile Manager - Handles mobile-specific features and gestures
 */
class MobileManager {
  constructor() {
    this.isMobile = this.detectMobile();
    this.isIOS = this.detectIOS();
    this.isAndroid = this.detectAndroid();
    this.isStandalone = this.detectStandalone();
    this.touchStartX = 0;
    this.touchStartY = 0;
    this.swipeThreshold = 50;
    this.pullToRefreshThreshold = 80;
    this.isPulling = false;
    this.pullStartY = 0;
    this.keyboardOpen = false;
    this.originalViewportHeight = window.innerHeight;
  }

  /**
   * Detect if device is mobile
   */
  detectMobile() {
    return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
           window.innerWidth <= 768;
  }

  /**
   * Detect if device is iOS
   */
  detectIOS() {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
           (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  /**
   * Detect if device is Android
   */
  detectAndroid() {
    return /Android/.test(navigator.userAgent);
  }

  /**
   * Detect if running in standalone mode (PWA)
   */
  detectStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches ||
           window.navigator.standalone === true;
  }

  /**
   * Initialize mobile features
   */
  initialize() {
    if (!this.isMobile) return;

    console.log('[Mobile] Initializing mobile features...');

    // Setup touch gestures
    this.setupGestures();

    // Setup viewport handling
    this.setupViewport();

    // Setup keyboard handling
    this.setupKeyboardHandling();

    // Setup orientation handling
    this.setupOrientationHandling();

    // Setup safe areas
    this.setupSafeAreas();

    // Add mobile-specific classes
    document.body.classList.add('mobile');

    if (this.isIOS) {
      document.body.classList.add('ios');
    }

    if (this.isAndroid) {
      document.body.classList.add('android');
    }

    if (this.isStandalone) {
      document.body.classList.add('standalone');
    }

    // Prevent zoom on double tap
    this.preventZoom();

    // Setup haptic feedback
    this.setupHapticFeedback();
  }

  /**
   * Setup touch gestures
   */
  setupGestures() {
    // Swipe to close chat panel
    const chatPanel = document.getElementById('chatPanel');
    if (chatPanel) {
      this.setupSwipeToClose(chatPanel);
    }

    // Pull to refresh
    this.setupPullToRefresh();

    // Long press for context menu
    this.setupLongPress();
  }

  /**
   * Setup swipe to close
   */
  setupSwipeToClose(element) {
    let startX = 0;
    let currentX = 0;

    element.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      element.classList.add('swiping');
    }, { passive: true });

    element.addEventListener('touchmove', (e) => {
      currentX = e.touches[0].clientX;
      const diff = currentX - startX;

      if (diff > 0) {
        element.style.transform = `translateX(${diff}px)`;
      }
    }, { passive: true });

    element.addEventListener('touchend', () => {
      element.classList.remove('swiping');
      const diff = currentX - startX;

      if (diff > 100) {
        // Close the panel
        element.classList.add('collapsed');
        element.style.transform = '';
      } else {
        // Reset
        element.style.transform = '';
      }

      startX = 0;
      currentX = 0;
    }, { passive: true });
  }

  /**
   * Setup pull to refresh
   */
  setupPullToRefresh() {
    let startY = 0;
    let currentY = 0;
    let isPulling = false;

    document.addEventListener('touchstart', (e) => {
      if (window.scrollY === 0) {
        startY = e.touches[0].clientY;
        isPulling = true;
      }
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!isPulling) return;

      currentY = e.touches[0].clientY;
      const diff = currentY - startY;

      if (diff > 0 && diff < 150) {
        this.showPullIndicator(diff);
      }
    }, { passive: true });

    document.addEventListener('touchend', () => {
      if (isPulling) {
        const diff = currentY - startY;

        if (diff > 100) {
          this.triggerRefresh();
        }

        this.hidePullIndicator();
      }

      isPulling = false;
      startY = 0;
      currentY = 0;
    }, { passive: true });
  }

  /**
   * Show pull indicator
   */
  showPullIndicator(offset) {
    let indicator = document.querySelector('.pull-to-refresh');

    if (!indicator) {
      indicator = document.createElement('div');
      indicator.className = 'pull-to-refresh';
      indicator.innerHTML = '<span class="pull-to-refresh-icon">🔄</span>';
      document.body.appendChild(indicator);
    }

    const progress = Math.min(offset / 100, 1);
    indicator.style.top = `${-60 + (offset * 0.6)}px`;
    indicator.style.opacity = progress;
    indicator.style.transform = `scale(${0.5 + progress * 0.5})`;
  }

  /**
   * Hide pull indicator
   */
  hidePullIndicator() {
    const indicator = document.querySelector('.pull-to-refresh');
    if (indicator) {
      indicator.style.top = '-60px';
      indicator.style.opacity = '0';
    }
  }

  /**
   * Trigger refresh
   */
  triggerRefresh() {
    console.log('[Mobile] Refresh triggered');
    // Add refresh logic here
    if (typeof window.app !== 'undefined' && window.app.refresh) {
      window.app.refresh();
    }
  }

  /**
   * Setup long press
   */
  setupLongPress() {
    const longPressElements = document.querySelectorAll('.video-tile, .control-btn');

    longPressElements.forEach(element => {
      let pressTimer;
      let isLongPress = false;

      element.addEventListener('touchstart', () => {
        isLongPress = false;
        pressTimer = setTimeout(() => {
          isLongPress = true;
          this.onLongPress(element);
        }, 500);
      }, { passive: true });

      element.addEventListener('touchend', () => {
        clearTimeout(pressTimer);

        if (!isLongPress) {
          // Normal tap
        }
      });

      element.addEventListener('touchmove', () => {
        clearTimeout(pressTimer);
      }, { passive: true });
    });
  }

  /**
   * Handle long press
   */
  onLongPress(element) {
    // Trigger haptic feedback
    this.vibrate(50);

    // Add visual feedback
    element.classList.add('haptic-feedback');
    setTimeout(() => element.classList.remove('haptic-feedback'), 200);

    // Show context menu or perform action
    console.log('[Mobile] Long press on:', element);
  }

  /**
   * Setup viewport handling
   */
  setupViewport() {
    // Handle visual viewport API
    if ('visualViewport' in window) {
      window.visualViewport.addEventListener('resize', () => {
        this.handleViewportResize();
      });
    }
  }

  /**
   * Handle viewport resize (keyboard show/hide)
   */
  handleViewportResize() {
    const currentHeight = window.visualViewport ?
                         window.visualViewport.height :
                         window.innerHeight;

    if (currentHeight < this.originalViewportHeight * 0.8) {
      // Keyboard is open
      this.keyboardOpen = true;
      document.body.classList.add('keyboard-open');

      // Adjust chat panel if open
      const chatPanel = document.getElementById('chatPanel');
      if (chatPanel && !chatPanel.classList.contains('collapsed')) {
        chatPanel.style.height = `${currentHeight}px`;
      }
    } else {
      // Keyboard is closed
      this.keyboardOpen = false;
      document.body.classList.remove('keyboard-open');

      // Reset chat panel height
      const chatPanel = document.getElementById('chatPanel');
      if (chatPanel) {
        chatPanel.style.height = '';
      }
    }
  }

  /**
   * Setup keyboard handling
   */
  setupKeyboardHandling() {
    // Listen for input focus
    document.addEventListener('focusin', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        this.keyboardOpen = true;
        document.body.classList.add('keyboard-open');
      }
    });

    document.addEventListener('focusout', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
        this.keyboardOpen = false;
        document.body.classList.remove('keyboard-open');
      }
    });
  }

  /**
   * Setup orientation handling
   */
  setupOrientationHandling() {
    window.addEventListener('orientationchange', () => {
      console.log('[Mobile] Orientation changed');

      // Give browser time to adjust
      setTimeout(() => {
        this.adjustForOrientation();
      }, 100);
    });

    // Also listen for resize (desktop rotation)
    window.addEventListener('resize', () => {
      clearTimeout(this.orientationTimeout);
      this.orientationTimeout = setTimeout(() => {
        this.adjustForOrientation();
      }, 250);
    });
  }

  /**
   * Adjust for orientation
   */
  adjustForOrientation() {
    const isLandscape = window.innerWidth > window.innerHeight;
    const videoGrid = document.getElementById('videoGrid');

    if (videoGrid) {
      const participantCount = document.querySelectorAll('.video-tile').length;
      videoGrid.setAttribute('data-participants', participantCount);
    }

    // Update viewport height variable
    document.documentElement.style.setProperty('--viewport-height',
      `${window.innerHeight}px`);
  }

  /**
   * Setup safe areas
   */
  setupSafeAreas() {
    // Set CSS custom properties for safe areas
    const setSafeArea = () => {
      const safeAreaTop = this.getCSSVar('safe-area-inset-top', '0px');
      const safeAreaBottom = this.getCSSVar('safe-area-inset-bottom', '0px');
      const safeAreaLeft = this.getCSSVar('safe-area-inset-left', '0px');
      const safeAreaRight = this.getCSSVar('safe-area-inset-right', '0px');

      document.documentElement.style.setProperty('--safe-area-top', safeAreaTop);
      document.documentElement.style.setProperty('--safe-area-bottom', safeAreaBottom);
      document.documentElement.style.setProperty('--safe-area-left', safeAreaLeft);
      document.documentElement.style.setProperty('--safe-area-right', safeAreaRight);
    };

    // Set initially and on resize
    setSafeArea();
    window.addEventListener('resize', setSafeArea);
  }

  /**
   * Get CSS variable value
   */
  getCSSVar(name, fallback) {
    const value = getComputedStyle(document.documentElement)
      .getPropertyValue(name);

    return value || fallback;
  }

  /**
   * Prevent zoom on double tap
   */
  preventZoom() {
    let lastTouchEnd = 0;

    document.addEventListener('touchend', (e) => {
      const now = Date.now();

      if (now - lastTouchEnd <= 300) {
        e.preventDefault();
      }

      lastTouchEnd = now;
    }, { passive: false });
  }

  /**
   * Setup haptic feedback
   */
  setupHapticFeedback() {
    // Add haptic feedback to all buttons
    document.querySelectorAll('.btn, .control-btn').forEach(button => {
      button.addEventListener('click', () => {
        this.vibrate(10);
      });
    });
  }

  /**
   * Vibrate device
   */
  vibrate(duration) {
    if ('vibrate' in navigator) {
      navigator.vibrate(duration);
    }
  }

  /**
   * Trigger haptic feedback pattern
   */
  hapticPattern(pattern) {
    if ('vibrate' in navigator) {
      const patterns = {
        success: [10, 50, 10],
        error: [50, 50, 50],
        warning: [20],
        light: [5],
        medium: [15],
        heavy: [30]
      };

      navigator.vibrate(patterns[pattern] || [10]);
    }
  }

  /**
   * Check if device supports touch
   */
  supportsTouch() {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }

  /**
   * Get device pixel ratio
   */
  getPixelRatio() {
    return window.devicePixelRatio || 1;
  }

  /**
   * Check if device is high DPI
   */
  isHighDPI() {
    return this.getPixelRatio() >= 2;
  }

  /**
   * Get safe viewport height (accounts for mobile browsers)
   */
  getViewportHeight() {
    return window.visualViewport ?
           window.visualViewport.height :
           window.innerHeight;
  }

  /**
   * Scroll to element safely (handles mobile keyboards)
   */
  scrollToElement(element, options = {}) {
    const defaultOptions = {
      behavior: 'smooth',
      block: 'center',
      inline: 'nearest'
    };

    setTimeout(() => {
      element.scrollIntoView({ ...defaultOptions, ...options });
    }, 300); // Wait for keyboard to settle
  }

  /**
   * Copy text to clipboard (mobile-friendly)
   */
  async copyToClipboard(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        // Fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-9999px';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        try {
          document.execCommand('copy');
        } catch (err) {
          throw new Error('Copy failed');
        }

        document.body.removeChild(textArea);
      }

      this.vibrate(10);
      return true;
    } catch (error) {
      console.error('[Mobile] Copy failed:', error);
      return false;
    }
  }

  /**
   * Share content (mobile share sheet)
   */
  async shareContent(data) {
    if (navigator.share && this.isMobile) {
      try {
        await navigator.share({
          title: data.title || 'DotV',
          text: data.text || '',
          url: data.url || window.location.href
        });
        return true;
      } catch (error) {
        if (error.name !== 'AbortError') {
          console.error('[Mobile] Share failed:', error);
        }
        return false;
      }
    }
    return false;
  }

  /**
   * Get device info for debugging
   */
  getDeviceInfo() {
    return {
      isMobile: this.isMobile,
      isIOS: this.isIOS,
      isAndroid: this.isAndroid,
      isStandalone: this.isStandalone,
      supportsTouch: this.supportsTouch(),
      pixelRatio: this.getPixelRatio(),
      isHighDPI: this.isHighDPI(),
      viewport: {
        width: window.innerWidth,
        height: this.getViewportHeight()
      },
      userAgent: navigator.userAgent
    };
  }
}

// Create global mobile manager instance
const mobileManager = new MobileManager();

// Initialize on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => mobileManager.initialize());
} else {
  mobileManager.initialize();
}
