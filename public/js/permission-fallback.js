/**
 * Simple Fallback Script for Permission Request
 * Runs immediately on page load to request permissions
 */
(function() {
    console.log('[Fallback] Setting up permission fallback...');

    // Check if we're on a room page
    const pathParts = window.location.pathname.split('/');
    const roomId = pathParts[pathParts.length - 1];

    // Skip if we're on the index/home page or room.html (without room ID)
    if (roomId === '' || roomId === 'index.html' || window.location.pathname === '/') {
        console.log('[Fallback] Not a room page, skipping permission request');
        return;
    }

    // We're on a room page (URL format: /room/{roomId} or /room.html)
    console.log('[Fallback] On a room page with ID:', roomId);

    // Check WebRTC support
    const hasWebRTC = !!(navigator.mediaDevices &&
                      navigator.mediaDevices.getUserMedia &&
                      (window.RTCPeerConnection || window.webkitRTCPeerConnection));

    if (!hasWebRTC) {
        console.error('[Fallback] WebRTC not supported');
        return;
    }

    console.log('[Fallback] WebRTC supported, setting up permission request...');

    // Get call mode from localStorage
    const callMode = localStorage.getItem('dotv_call_mode') || 'video';
    const needsVideo = callMode === 'video';

    // Function to show permission modal
    function showPermissionModal() {
        console.log('[Fallback] Showing permission modal...');

        // Check if modal already exists
        if (document.getElementById('permissionModal')) {
            console.log('[Fallback] Permission modal already exists');
            return;
        }

        // Create permission modal
        const modal = document.createElement('div');
        modal.className = 'permission-modal-overlay';
        modal.id = 'permissionModal';
        modal.innerHTML = `
            <div class="permission-modal">
                <div class="permission-modal-icon">📹</div>
                <h2 class="permission-modal-title">Enable Camera & Microphone</h2>
                <p class="permission-modal-text">
                    DotV needs access to your ${needsVideo ? 'camera and' : ''} microphone to make ${needsVideo ? 'video calls' : 'voice calls'}.
                </p>
                <div class="permission-modal-features">
                    <div class="permission-feature">
                        <span class="permission-feature-icon">📹</span>
                        <span>${needsVideo ? 'HD Video Calls' : 'Voice Calls'}</span>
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

        document.body.appendChild(modal);

        // Add event listeners
        const grantBtn = document.getElementById('grantPermissionsBtn');
        const denyBtn = document.getElementById('denyPermissionsBtn');

        grantBtn.addEventListener('click', async () => {
            console.log('[Fallback] Grant permissions clicked');
            modal.classList.add('granting');

            try {
                // Request permissions
                const constraints = {
                    audio: true,
                    video: needsVideo
                };

                console.log('[Fallback] Requesting media with constraints:', constraints);

                // Try to get media
                const stream = await navigator.mediaDevices.getUserMedia(constraints);
                console.log('[Fallback] Permissions granted! Stream obtained:', stream);

                // Store stream for the app to use
                window.tempMediaStream = stream;
                window.mediaPermissionsGranted = true;

                // Show success feedback
                grantBtn.textContent = '✓ Permissions Granted!';
                grantBtn.style.background = '#10B981';

                // Remove modal after a short delay
                setTimeout(() => {
                    modal.remove();
                    // Trigger app initialization
                    console.log('[Fallback] Triggering app initialization...');
                    if (window.app) {
                        window.app.initializeMedia = async function() {
                            console.log('[Fallback] Using pre-granted stream');
                            return stream;
                        };
                        window.app.initializeMedia().catch(err => {
                            console.error('[Fallback] Initialize media failed:', err);
                            // Clean up on error
                            stream.getTracks().forEach(track => track.stop());
                        });
                    } else {
                        console.log('[Fallback] No app instance, cleaning up stream');
                        stream.getTracks().forEach(track => track.stop());
                    }
                }, 1000);

            } catch (error) {
                console.error('[Fallback] Permission grant failed:', error);
                modal.classList.remove('granting');
                showPermissionError(error);
            }
        });

        denyBtn.addEventListener('click', () => {
            console.log('[Fallback] Permissions denied');
            modal.remove();
            showPermissionDeniedHelp();
        });

        // Auto-remove after 30 seconds
        setTimeout(() => {
            if (modal.parentElement) {
                modal.remove();
            }
        }, 30000);
    }

    function showPermissionError(error) {
        let message = 'Permission denied.\n\n';

        if (navigator.standalone) {
            message += 'Since this is an installed app:\n';
            message += '1. Go to Settings\n';
            message += '2. Find DotV\n';
            message += '3. Enable Camera/Microphone\n';
            message += '4. Refresh this page';
        } else if (/Android|iPhone|iPad/i.test(navigator.userAgent)) {
            message += 'To enable permissions:\n';
            message += '1. Tap the lock/info icon in your browser\n';
            message += '2. Allow camera and microphone access';
        } else {
            message += 'To enable permissions:\n';
            message += 'Click the lock icon in your address bar and allow access.';
        }

        alert(message);
    }

    function showPermissionDeniedHelp() {
        console.log('[Fallback] Showing permission denied help');
        alert('Camera and microphone access is required to make calls.\n\nIf you previously denied permissions, you need to enable them in your browser settings.\n\nRefresh the page to try again.');
    }

    // Show modal when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            console.log('[Fallback] DOM ready, showing permission modal...');
            setTimeout(() => showPermissionModal(), 500);
        });
    } else {
        console.log('[Fallback] DOM already loaded, showing permission modal...');
        setTimeout(() => showPermissionModal(), 500);
    }

    // Listen for successful permission grant (from the main app)
    window.addEventListener('message', (event) => {
        if (event.data.type === 'permissions-granted') {
            console.log('[Fallback] Permissions granted via postMessage');
            const modal = document.getElementById('permissionModal');
            if (modal) {
                modal.remove();
            }
        }
    });

    console.log('[Fallback] Permission fallback setup complete');
})();
