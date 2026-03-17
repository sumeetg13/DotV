/**
 * Permission Manager - Handles camera, microphone, and other permissions
 * Optimized for PWA and mobile platforms
 */
class PermissionManager {
    constructor() {
        this.permissions = {
            camera: null,
            microphone: null,
            notifications: null
        };
        this.isPWA = this.detectPWA();
        this.isMobile = this.detectMobile();
    }

    /**
     * Detect if running as PWA
     */
    detectPWA() {
        return window.matchMedia('(display-mode: standalone)').matches ||
               window.navigator.standalone === true;
    }

    /**
     * Detect if mobile device
     */
    detectMobile() {
        return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
               window.innerWidth <= 768;
    }

    /**
     * Initialize permission manager
     */
    async initialize() {
        console.log('[Permission] Initializing permissions...');

        // Check initial permission states
        await this.checkAllPermissions();

        // Listen for permission changes
        this.setupPermissionListeners();

        // Auto-request permissions for PWA
        if (this.isPWA) {
            console.log('[Permission] PWA detected, will request media permissions on first use');
        }

        return this.permissions;
    }

    /**
     * Check all permissions
     */
    async checkAllPermissions() {
        // Check camera permission
        this.permissions.camera = await this.checkPermission('camera');

        // Check microphone permission
        this.permissions.microphone = await this.checkPermission('microphone');

        // Check notification permission
        this.permissions.notifications = await this.checkPermission('notifications');

        console.log('[Permission] Current permissions:', this.permissions);
        return this.permissions;
    }

    /**
     * Check a specific permission
     */
    async checkPermission(permissionName) {
        if (!navigator.permissions) {
            return 'unknown';
        }

        try {
            // Map permission names to Permission API names
            const permissionMap = {
                'camera': 'camera',
                'microphone': 'microphone',
                'notifications': 'notifications'
            };

            const apiName = permissionMap[permissionName];
            if (!apiName) return 'unknown';

            const result = await navigator.permissions.query({ name: apiName });
            return result.state;
        } catch (error) {
            console.warn(`[Permission] Cannot check ${permissionName}:`, error);
            return 'unknown';
        }
    }

    /**
     * Setup permission change listeners
     */
    setupPermissionListeners() {
        if (!navigator.permissions) return;

        // Listen for camera permission changes
        this.listenForPermissionChanges('camera', (state) => {
            console.log('[Permission] Camera permission changed to:', state);
            this.permissions.camera = state;
            this.onPermissionChanged('camera', state);
        });

        // Listen for microphone permission changes
        this.listenForPermissionChanges('microphone', (state) => {
            console.log('[Permission] Microphone permission changed to:', state);
            this.permissions.microphone = state;
            this.onPermissionChanged('microphone', state);
        });

        // Listen for notification permission changes
        this.listenForPermissionChanges('notifications', (state) => {
            console.log('[Permission] Notification permission changed to:', state);
            this.permissions.notifications = state;
            this.onPermissionChanged('notifications', state);
        });
    }

    /**
     * Listen for permission changes
     */
    listenForPermissionChanges(permissionName, callback) {
        try {
            navigator.permissions.query({ name: permissionName })
                .then(permissionStatus => {
                    permissionStatus.onchange = () => {
                        callback(permissionStatus.state);
                    };
                })
                .catch(() => {
                    // Permission not supported or query failed
                });
        } catch (error) {
            console.warn(`[Permission] Cannot listen to ${permissionName} changes:`, error);
        }
    }

    /**
     * Request camera permission
     */
    async requestCamera(showUI = true) {
        console.log('[Permission] Requesting camera permission...');

        try {
            // Try to get camera access
            const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            });

            // Stop the test stream immediately
            stream.getTracks().forEach(track => track.stop());

            this.permissions.camera = 'granted';
            console.log('[Permission] Camera permission granted');

            if (showUI) {
                this.showPermissionSuccess('Camera');
            }

            return true;
        } catch (error) {
            console.error('[Permission] Camera permission denied:', error);
            this.permissions.camera = 'denied';

            if (showUI) {
                this.showPermissionError('camera', error);
            }

            return false;
        }
    }

    /**
     * Request microphone permission
     */
    async requestMicrophone(showUI = true) {
        console.log('[Permission] Requesting microphone permission...');

        try {
            // Try to get microphone access
            const stream = await navigator.mediaDevices.getUserMedia({
                video: false,
                audio: true
            });

            // Stop the test stream immediately
            stream.getTracks().forEach(track => track.stop());

            this.permissions.microphone = 'granted';
            console.log('[Permission] Microphone permission granted');

            if (showUI) {
                this.showPermissionSuccess('Microphone');
            }

            return true;
        } catch (error) {
            console.error('[Permission] Microphone permission denied:', error);
            this.permissions.microphone = 'denied';

            if (showUI) {
                this.showPermissionError('microphone', error);
            }

            return false;
        }
    }

    /**
     * Request both camera and microphone permissions
     */
    async requestMediaPermissions(callMode = 'video', showUI = true) {
        console.log('[Permission] Requesting media permissions...');

        if (callMode === 'voice') {
            // Only need microphone for voice mode
            const micGranted = await this.requestMicrophone(showUI);
            return {
                camera: false,
                microphone: micGranted
            };
        }

        // Need both for video mode
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: true
            });

            // Stop the test stream
            stream.getTracks().forEach(track => track.stop());

            this.permissions.camera = 'granted';
            this.permissions.microphone = 'granted';

            console.log('[Permission] All media permissions granted');

            if (showUI) {
                this.showPermissionSuccess('Camera and Microphone');
            }

            return {
                camera: true,
                microphone: true
            };
        } catch (error) {
            console.error('[Permission] Media permissions request failed:', error);

            // Try requesting individually to see which one failed
            const cameraGranted = await this.requestCamera(false);
            const micGranted = await this.requestMicrophone(false);

            if (showUI && (!cameraGranted || !micGranted)) {
                this.showMediaPermissionError(cameraGranted, micGranted);
            }

            return {
                camera: cameraGranted,
                microphone: micGranted
            };
        }
    }

    /**
     * Request notification permission
     */
    async requestNotificationPermission() {
        if (!('Notification' in window)) {
            console.log('[Permission] Notifications not supported');
            return false;
        }

        if (Notification.permission === 'granted') {
            this.permissions.notifications = 'granted';
            return true;
        }

        if (Notification.permission === 'denied') {
            this.permissions.notifications = 'denied';
            return false;
        }

        try {
            const permission = await Notification.requestPermission();
            this.permissions.notifications = permission;

            if (permission === 'granted') {
                console.log('[Permission] Notification permission granted');
                return true;
            } else {
                console.log('[Permission] Notification permission denied');
                return false;
            }
        } catch (error) {
            console.error('[Permission] Notification permission request failed:', error);
            return false;
        }
    }

    /**
     * Check if all required permissions are granted
     */
    hasRequiredPermissions(callMode = 'video') {
        if (callMode === 'voice') {
            return this.permissions.microphone === 'granted';
        }
        return this.permissions.camera === 'granted' &&
               this.permissions.microphone === 'granted';
    }

    /**
     * Show permission success message
     */
    showPermissionSuccess(permissionName) {
        if (typeof uiManager !== 'undefined' && uiManager.showToast) {
            uiManager.showToast('success', 'Permission Granted', `${permissionName} access has been granted`);
        }
    }

    /**
     * Show permission error message
     */
    showPermissionError(permission, error) {
        const permissionNames = {
            'camera': 'Camera',
            'microphone': 'Microphone'
        };

        const name = permissionNames[permission] || permission;
        let message = `${name} access is required for this feature.`;

        // Add platform-specific instructions
        if (this.isPWA) {
            message += ' Please check your app settings.';
        } else if (this.isMobile) {
            message += ' Please tap the lock/info icon in your browser and allow access.';
        } else {
            message += ' Please click the lock/info icon in your address bar and allow access.';
        }

        if (typeof uiManager !== 'undefined' && uiManager.showError) {
            uiManager.showError(message);
        } else if (typeof uiManager !== 'undefined' && uiManager.showToast) {
            uiManager.showToast('error', 'Permission Required', message);
        }
    }

    /**
     * Show media permission error with detailed instructions
     */
    showMediaPermissionError(cameraGranted, micGranted) {
        let message = '';

        if (!cameraGranted && !micGranted) {
            message = 'Camera and microphone access are required for video calls.';
        } else if (!cameraGranted) {
            message = 'Camera access is required for video calls.';
        } else if (!micGranted) {
            message = 'Microphone access is required for calls.';
        }

        // Add instructions based on platform
        if (this.isPWA) {
            message += '\n\nSince this is an installed app, you may need to:\n';
            message += '1. Go to your device settings\n';
            message += '2. Find DotV in your apps\n';
            message += '3. Enable camera/microphone permissions';
        } else if (this.isMobile) {
            message += '\n\nTo enable permissions:\n';
            message += '1. Tap the lock or info icon in your browser\n';
            message += '2. Allow camera and microphone access\n';
            message += '3. Refresh this page';
        }

        if (typeof uiManager !== 'undefined' && uiManager.showError) {
            uiManager.showError(message);
        } else if (typeof uiManager !== 'undefined' && uiManager.showToast) {
            uiManager.showToast('error', 'Permissions Required', message);
        }
    }

    /**
     * Handle permission changed event
     */
    onPermissionChanged(permission, state) {
        console.log(`[Permission] ${permission} changed to ${state}`);

        // Notify other managers if needed
        if (typeof window.app !== 'undefined' && window.app.onPermissionChanged) {
            window.app.onPermissionChanged(permission, state);
        }
    }

    /**
     * Get permission status
     */
    getPermissionStatus(permission) {
        return this.permissions[permission] || 'unknown';
    }

    /**
     * Check if permission is granted
     */
    isGranted(permission) {
        return this.permissions[permission] === 'granted';
    }

    /**
     * Check if permission is denied
     */
    isDenied(permission) {
        return this.permissions[permission] === 'denied';
    }

    /**
     * Check if permission is prompt (not asked yet)
     */
    isPrompt(permission) {
        return this.permissions[permission] === 'prompt' ||
               this.permissions[permission] === null;
    }

    /**
     * Show permission request UI
     */
    showPermissionRequestUI(callMode) {
        const permissionModal = document.createElement('div');
        permissionModal.className = 'permission-modal-overlay';
        permissionModal.innerHTML = `
            <div class="permission-modal">
                <div class="permission-modal-icon">📹</div>
                <h2 class="permission-modal-title">Enable Camera & Microphone</h2>
                <p class="permission-modal-text">
                    DotV needs access to your camera and microphone to make ${callMode} calls.
                </p>
                <div class="permission-modal-features">
                    <div class="permission-feature">
                        <span class="permission-feature-icon">📹</span>
                        <span>HD Video Calls</span>
                    </div>
                    <div class="permission-feature">
                        <span class="permission-feature-icon">🎤</span>
                        <span>Crystal Clear Audio</span>
                    </div>
                    <div class="permission-feature">
                        <span class="permission-feature-icon">🔒</span>
                        <span>Secure & Private</span>
                    </div>
                </div>
                <button id="grantPermissionsBtn" class="btn btn-primary btn-large">
                    Grant Permissions
                </button>
                <button id="denyPermissionsBtn" class="btn btn-secondary">
                    Not Now
                </button>
            </div>
        `;

        document.body.appendChild(permissionModal);

        return new Promise((resolve) => {
            const grantBtn = document.getElementById('grantPermissionsBtn');
            const denyBtn = document.getElementById('denyPermissionsBtn');

            grantBtn.addEventListener('click', async () => {
                permissionModal.classList.add('granting');
                const result = await this.requestMediaPermissions(callMode, false);
                permissionModal.remove();
                resolve(result);
            });

            denyBtn.addEventListener('click', () => {
                permissionModal.remove();
                resolve({ camera: false, microphone: false });
            });

            // Auto-remove after 30 seconds
            setTimeout(() => {
                if (permissionModal.parentElement) {
                    permissionModal.remove();
                    resolve({ camera: false, microphone: false });
                }
            }, 30000);
        });
    }

    /**
     * Get permission info for debugging
     */
    getDebugInfo() {
        return {
            isPWA: this.isPWA,
            isMobile: this.isMobile,
            permissions: this.permissions,
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            permissionsAPI: !!navigator.permissions,
            getUserMedia: !!navigator.mediaDevices?.getUserMedia,
            notifications: 'Notification' in window
        };
    }
}

// Create global permission manager instance
const permissionManager = new PermissionManager();

// Initialize on DOM ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => permissionManager.initialize());
} else {
    permissionManager.initialize();
}
