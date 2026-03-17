/**
 * Media Manager - Handles local media devices and controls
 * Enhanced with PWA permission handling
 */
class MediaManager {
    constructor() {
        this.localStream = null;
        this.screenStream = null;
        this.audioEnabled = true;
        this.videoEnabled = true;
        this.callMode = 'video';

        // Media constraints
        this.videoConstraints = {
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 },
            frameRate: { ideal: 30, max: 60 },
            facingMode: 'user'
        };

        this.audioConstraints = {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
        };

        // Mobile-specific constraints
        this.mobileVideoConstraints = {
            width: { ideal: 720, max: 1280 },
            height: { ideal: 1280, max: 1920 },
            frameRate: { ideal: 24, max: 30 },
            facingMode: 'user'
        };

        // PWA-specific constraints
        this.pwaVideoConstraints = {
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 },
            frameRate: { ideal: 30, max: 60 },
            facingMode: 'user'
        };
    }

    /**
     * Initialize local media stream with permission handling
     */
    async initializeMedia(callMode = 'video', requestPermission = true) {
        this.callMode = callMode;

        try {
            // Check permissions first if permission manager is available
            if (typeof permissionManager !== 'undefined') {
                const hasPermissions = permissionManager.hasRequiredPermissions(callMode);

                if (!hasPermissions && requestPermission) {
                    console.log('[Media] Requesting permissions...');

                    // Show permission request UI
                    const result = await permissionManager.showPermissionRequestUI(callMode);

                    if (callMode === 'voice' && !result.microphone) {
                        throw new Error('Microphone permission is required for voice calls');
                    }

                    if (callMode === 'video' && (!result.camera || !result.microphone)) {
                        throw new Error('Camera and microphone permissions are required for video calls');
                    }
                }
            }

            // Get appropriate constraints for the platform
            const constraints = this.getConstraintsForPlatform(callMode);

            console.log('[Media] Requesting media with constraints:', constraints);

            // Request media stream
            this.localStream = await navigator.mediaDevices.getUserMedia(constraints);

            console.log('[Media] Media stream obtained successfully');
            console.log('[Media] Audio tracks:', this.localStream.getAudioTracks().length);
            console.log('[Media] Video tracks:', this.localStream.getVideoTracks().length);

            // Update state
            this.audioEnabled = true;
            this.videoEnabled = callMode === 'video';

            // Notify permission manager of successful permission grant
            if (typeof permissionManager !== 'undefined') {
                if (callMode === 'video') {
                    permissionManager.permissions.camera = 'granted';
                    permissionManager.permissions.microphone = 'granted';
                } else {
                    permissionManager.permissions.microphone = 'granted';
                }
            }

            return this.localStream;

        } catch (error) {
            console.error('[Media] Error accessing media devices:', error);
            console.error('[Media] Error name:', error.name);
            console.error('[Media] Error message:', error.message);

            // Handle specific error types
            let errorMessage = 'Failed to access camera and/or microphone.';

            switch (error.name) {
                case 'NotAllowedError':
                case 'PermissionDeniedError':
                    errorMessage = this.getPermissionDeniedMessage(callMode);
                    break;
                case 'NotFoundError':
                case 'DevicesNotFoundError':
                    errorMessage = 'No camera or microphone found. Please connect a device and try again.';
                    break;
                case 'NotReadableError':
                case 'TrackStartError':
                    errorMessage = 'Camera or microphone is already in use by another application.';
                    break;
                case 'OverconstrainedError':
                case 'ConstraintNotSatisfiedError':
                    errorMessage = 'Camera does not support the requested settings. Trying with default settings...';
                    // Try with basic constraints
                    return this.initializeMediaWithBasicConstraints(callMode);
                case 'TypeError':
                    errorMessage = 'Invalid media constraints. Please check your device settings.';
                    break;
                case 'NotSupportedError':
                    errorMessage = 'Your browser does not support the requested media features.';
                    break;
                default:
                    errorMessage += ` ${error.message}`;
            }

            throw new Error(errorMessage);
        }
    }

    /**
     * Get constraints optimized for current platform
     */
    getConstraintsForPlatform(callMode) {
        const isMobile = typeof mobileManager !== 'undefined' && mobileManager.isMobile;
        const isPWA = typeof pwaManager !== 'undefined' && pwaManager.isStandalone();

        let videoConstraints = this.videoConstraints;
        let audioConstraints = this.audioConstraints;

        // Use mobile constraints on mobile devices
        if (isMobile) {
            videoConstraints = { ...this.mobileVideoConstraints };
        }

        // Use PWA constraints when running as installed PWA
        if (isPWA) {
            videoConstraints = { ...this.pwaVideoConstraints };
        }

        // Add specific mobile optimizations
        if (isMobile) {
            // Lower resolution for better performance
            if (window.innerWidth < 768) {
                videoConstraints.width = { ideal: 480, max: 720 };
                videoConstraints.height = { ideal: 640, max: 1280 };
            }
        }

        return {
            audio: callMode !== 'voice-only' ? audioConstraints : audioConstraints,
            video: callMode === 'video' ? videoConstraints : false
        };
    }

    /**
     * Initialize media with basic constraints (fallback)
     */
    async initializeMediaWithBasicConstraints(callMode) {
        console.log('[Media] Retrying with basic constraints...');

        try {
            const constraints = {
                audio: true,
                video: callMode === 'video'
            };

            this.localStream = await navigator.mediaDevices.getUserMedia(constraints);

            // Update state
            this.audioEnabled = true;
            this.videoEnabled = callMode === 'video';

            console.log('[Media] Media stream obtained with basic constraints');
            return this.localStream;

        } catch (error) {
            console.error('[Media] Basic constraints also failed:', error);
            throw error;
        }
    }

    /**
     * Get permission denied message based on platform
     */
    getPermissionDeniedMessage(callMode) {
        const isPWA = typeof pwaManager !== 'undefined' && pwaManager.isStandalone();
        const isMobile = typeof mobileManager !== 'undefined' && mobileManager.isMobile;
        const isIOS = typeof mobileManager !== 'undefined' && mobileManager.isIOS;
        const isAndroid = typeof mobileManager !== 'undefined' && mobileManager.isAndroid;

        let message = 'Camera and microphone access is required.';

        if (isPWA) {
            message = 'Camera and microphone access are required. ';
            message += 'Please enable them in:\n\n';
            message += isIOS
                ? 'Settings > DotV > Camera/Microphone\n'
                : isAndroid
                ? 'Settings > Apps > DotV > Permissions\n'
                : 'Your browser settings\n';
            message += '\nThen refresh the page.';
        } else if (isMobile) {
            message = 'Camera and microphone access are required. ';
            message += isIOS
                ? 'Tap the "AA" or lock icon in your address bar, then tap "Request Mobile Website" and allow access.'
                : 'Tap the lock icon in your address bar and allow camera and microphone access.';
        } else {
            message = 'Camera and microphone access are required. ';
            message += 'Click the lock icon in your address bar and allow access.';
        }

        return message;
    }

    /**
     * Toggle audio track
     */
    toggleAudio() {
        if (!this.localStream) return false;

        this.audioEnabled = !this.audioEnabled;

        this.localStream.getAudioTracks().forEach(track => {
            track.enabled = this.audioEnabled;
        });

        // Provide haptic feedback on mobile
        if (typeof mobileManager !== 'undefined') {
            mobileManager.hapticPattern('light');
        }

        return this.audioEnabled;
    }

    /**
     * Toggle video track
     */
    toggleVideo() {
        if (!this.localStream) return false;

        this.videoEnabled = !this.videoEnabled;

        this.localStream.getVideoTracks().forEach(track => {
            track.enabled = this.videoEnabled;
        });

        // Provide haptic feedback on mobile
        if (typeof mobileManager !== 'undefined') {
            mobileManager.hapticPattern('light');
        }

        return this.videoEnabled;
    }

    /**
     * Start screen sharing
     */
    async startScreenShare() {
        try {
            const screenConstraints = {
                video: {
                    cursor: "always"
                },
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    sampleRate: 44100
                }
            };

            // Check if we're on mobile (screen share not typically supported)
            const isMobile = typeof mobileManager !== 'undefined' && mobileManager.isMobile;

            if (isMobile) {
                throw new Error('Screen sharing is not supported on mobile devices.');
            }

            this.screenStream = await navigator.mediaDevices.getDisplayMedia(screenConstraints);

            // Handle screen share stopped by user
            this.screenStream.getVideoTracks()[0].onended = () => {
                this.stopScreenShare();
            };

            console.log('[Media] Screen sharing started');
            return this.screenStream;
        } catch (error) {
            console.error('[Media] Error starting screen share:', error);

            if (error.name === 'NotAllowedError') {
                throw new Error('Screen sharing was cancelled or permission was denied.');
            } else if (error.name === 'NotSupportedError') {
                throw new Error('Screen sharing is not supported in this browser.');
            } else {
                throw error;
            }
        }
    }

    /**
     * Stop screen sharing
     */
    stopScreenShare() {
        if (this.screenStream) {
            console.log('[Media] Stopping screen sharing');
            this.screenStream.getTracks().forEach(track => track.stop());
            this.screenStream = null;
        }
    }

    /**
     * Get local stream
     */
    getLocalStream() {
        return this.localStream;
    }

    /**
     * Get screen share stream
     */
    getScreenStream() {
        return this.screenStream;
    }

    /**
     * Get audio tracks
     */
    getAudioTracks() {
        return this.localStream ? this.localStream.getAudioTracks() : [];
    }

    /**
     * Get video tracks
     */
    getVideoTracks() {
        return this.localStream ? this.localStream.getVideoTracks() : [];
    }

    /**
     * Check if audio is enabled
     */
    isAudioEnabled() {
        return this.audioEnabled;
    }

    /**
     * Check if video is enabled
     */
    isVideoEnabled() {
        return this.videoEnabled;
    }

    /**
     * Check if screen sharing
     */
    isScreenSharing() {
        return this.screenStream !== null;
    }

    /**
     * Get available devices
     */
    async getDevices() {
        try {
            // First, ensure we have permission by getting a stream
            if (!this.localStream) {
                const tempStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
                tempStream.getTracks().forEach(track => track.stop());
            }

            const devices = await navigator.mediaDevices.enumerateDevices();
            return {
                audioInput: devices.filter(device => device.kind === 'audioinput'),
                audioOutput: devices.filter(device => device.kind === 'audiooutput'),
                videoInput: devices.filter(device => device.kind === 'videoinput')
            };
        } catch (error) {
            console.error('[Media] Error enumerating devices:', error);
            return {
                audioInput: [],
                audioOutput: [],
                videoInput: []
            };
        }
    }

    /**
     * Stop all media tracks
     */
    stopMedia() {
        console.log('[Media] Stopping all media tracks');

        if (this.localStream) {
            this.localStream.getTracks().forEach(track => {
                console.log('[Media] Stopping track:', track.kind, track.label);
                track.stop();
            });
            this.localStream = null;
        }

        this.stopScreenShare();
    }

    /**
     * Replace video track (for switching cameras on mobile)
     */
    async replaceVideoTrack(deviceId, facingMode = null) {
        if (!this.localStream) return null;

        try {
            const videoConstraints = {
                ...this.videoConstraints,
                deviceId: deviceId ? { exact: deviceId } : undefined,
                facingMode: facingMode || 'user'
            };

            const newStream = await navigator.mediaDevices.getUserMedia({
                video: videoConstraints
            });

            const newVideoTrack = newStream.getVideoTracks()[0];
            const currentVideoTrack = this.localStream.getVideoTracks()[0];

            if (currentVideoTrack) {
                this.localStream.removeTrack(currentVideoTrack);
                currentVideoTrack.stop();
            }

            this.localStream.addTrack(newVideoTrack);

            console.log('[Media] Video track replaced:', newVideoTrack.label);
            return newVideoTrack;
        } catch (error) {
            console.error('[Media] Error replacing video track:', error);
            throw error;
        }
    }

    /**
     * Switch camera (front/back on mobile)
     */
    async switchCamera() {
        const isMobile = typeof mobileManager !== 'undefined' && mobileManager.isMobile;

        if (!isMobile) {
            console.log('[Media] Camera switch only available on mobile');
            return null;
        }

        const currentTrack = this.getVideoTracks()[0];
        if (!currentTrack) return null;

        const currentSettings = currentTrack.getSettings();
        const currentFacingMode = currentSettings.facingMode;

        // Toggle between front and back camera
        const newFacingMode = currentFacingMode === 'user' ? 'environment' : 'user';

        try {
            return await this.replaceVideoTrack(null, newFacingMode);
        } catch (error) {
            console.error('[Media] Error switching camera:', error);
            throw error;
        }
    }

    /**
     * Get media stats
     */
    getMediaStats() {
        return {
            hasAudio: this.localStream && this.localStream.getAudioTracks().length > 0,
            hasVideo: this.localStream && this.localStream.getVideoTracks().length > 0,
            audioEnabled: this.audioEnabled,
            videoEnabled: this.videoEnabled,
            isScreenSharing: this.isScreenSharing(),
            tracks: this.localStream ? this.localStream.getTracks().length : 0,
            callMode: this.callMode
        };
    }

    /**
     * Get stream info for debugging
     */
    getStreamInfo() {
        if (!this.localStream) return null;

        const audioTracks = this.localStream.getAudioTracks();
        const videoTracks = this.localStream.getVideoTracks();

        return {
            audioTracks: audioTracks.map(track => ({
                id: track.id,
                label: track.label,
                enabled: track.enabled,
                muted: track.muted,
                settings: track.getSettings ? track.getSettings() : {}
            })),
            videoTracks: videoTracks.map(track => ({
                id: track.id,
                label: track.label,
                enabled: track.enabled,
                muted: track.muted,
                settings: track.getSettings ? track.getSettings() : {}
            }))
        };
    }
}

// Create global media manager instance
const mediaManager = new MediaManager();
