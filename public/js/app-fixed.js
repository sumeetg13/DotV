/**
 * DotV Application - Main Entry Point (Fixed Permission Flow)
 * Coordinates all managers and handles application lifecycle
 */

class DotVApplication {
    constructor() {
        this.roomId = null;
        this.isInitialized = false;
        this.permissionRequested = false;
    }

    /**
     * Initialize the application
     */
    async initialize() {
        try {
            console.log('[App] Initializing DotV application...');

            // Check WebRTC support first
            if (!this.checkWebRTCSupport()) {
                this.showWebRTCNotSupportedError();
                return;
            }

            // Get room ID from URL
            this.roomId = this.getRoomIdFromUrl();
            if (!this.roomId) {
                this.showError('Invalid room URL');
                return;
            }

            console.log('[App] Room ID:', this.roomId);

            // Update UI with room ID
            uiManager.updateRoomId(this.roomId);

            // Show loading state
            uiManager.showLoading();

            // Load user data
            this.loadUserData();

            // Show permission request immediately (before connecting to server)
            await this.showPermissionRequest();

            console.log('[App] Permissions obtained, proceeding with initialization...');

            // Connect to socket server
            await this.connectToServer();

            // Setup event handlers
            this.setupEventHandlers();

            // Setup WebRTC callbacks
            this.setupWebRTCCallbacks();

            // Initialize media with permissions
            await this.initializeMedia();

            // Join room
            await this.joinRoom();

            this.isInitialized = true;
            console.log('[App] Initialization complete!');

        } catch (error) {
            console.error('[App] Initialization error:', error);
            this.handleInitializationError(error);
        }
    }

    /**
     * Check WebRTC support
     */
    checkWebRTCSupport() {
        const checks = {
            mediaDevices: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
            getUserMedia: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
            RTCPeerConnection: !!(window.RTCPeerConnection || window.webkitRTCPeerConnection)
        };

        console.log('[App] WebRTC support check:', checks);

        const allSupported = Object.values(checks).every(Boolean);

        if (!allSupported) {
            const missing = Object.keys(checks).filter(key => !checks[key]).join(', ');
            console.warn('[App] Missing WebRTC APIs:', missing);
        }

        return allSupported;
    }

    /**
     * Show WebRTC not supported error
     */
    showWebRTCNotSupportedError() {
        const browserInfo = this.getBrowserInfo();
        let message = 'Your browser does not support WebRTC. Please use a modern browser like Chrome, Firefox, or Safari.';

        if (browserInfo.name && browserInfo.name !== 'Unknown') {
            message += `\n\nDetected browser: ${browserInfo.name} ${browserInfo.version || ''}`;
            message += '\n\nRecommended browsers:';
            message += '\n• Chrome (latest version)';
            message += '\n• Firefox (latest version)';
            message += '\n• Safari 14+ (macOS/iOS)';
        }

        this.showError(message);
    }

    /**
     * Get browser info
     */
    getBrowserInfo() {
        const ua = navigator.userAgent;
        let name = 'Unknown';
        let version = '';

        if (ua.includes('Chrome') && !ua.includes('Edg')) {
            name = 'Chrome';
            const match = ua.match(/Chrome\/(\d+\.\d+\.\d+\.\d+)/);
            if (match) version = match[1];
        } else if (ua.includes('Firefox')) {
            name = 'Firefox';
            const match = ua.match(/Firefox\/(\d+\.\d+)/);
            if (match) version = match[1];
        } else if (ua.includes('Safari') && !ua.includes('Chrome')) {
            name = 'Safari';
            const match = ua.match(/Version\/(\d+\.\d+)/);
            if (match) version = match[1];
        } else if (ua.includes('Edg')) {
            name = 'Edge';
            const match = ua.match(/Edg\/(\d+\.\d+\.\d+)/);
            if (match) version = match[1];
        }

        return { name, version };
    }

    /**
     * Show permission request
     */
    async showPermissionRequest() {
        try {
            // Hide loading temporarily for permission request
            uiManager.hideLoading();

            console.log('[App] Requesting permissions...');

            // Determine what permissions we need
            const needsVideo = state.callMode === 'video';

            // Try to get permissions directly first
            const constraints = {
                audio: true,
                video: needsVideo
            };

            let stream;
            try {
                // Try getting media directly (might trigger browser prompt)
                stream = await navigator.mediaDevices.getUserMedia(constraints);
                console.log('[App] Permissions granted directly');

                // Store stream temporarily
                this.tempStream = stream;

            } catch (directError) {
                console.log('[App] Direct permission request failed:', directError.message);

                // If direct request failed, show our custom modal
                const result = await this.showCustomPermissionModal(needsVideo);

                if (!result.success) {
                    throw new Error('Camera and microphone permissions are required to join a call');
                }

                // Now try again with permissions granted
                stream = await navigator.mediaDevices.getUserMedia(constraints);
                this.tempStream = stream;
            }

            return stream;

        } catch (error) {
            console.error('[App] Permission request failed:', error);
            throw error;
        }
    }

    /**
     * Show custom permission modal
     */
    showCustomPermissionModal(needsVideo) {
        return new Promise((resolve) => {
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
                modal.classList.add('granting');

                try {
                    // Request permissions
                    const constraints = {
                        audio: true,
                        video: needsVideo
                    };

                    await navigator.mediaDevices.getUserMedia(constraints);

                    // Clean up temporary stream
                    const tempTracks = this.tempStream?.getTracks() || [];
                    tempTracks.forEach(track => track.stop());

                    modal.remove();
                    resolve({ success: true });

                } catch (error) {
                    modal.classList.remove('granting');
                    this.showPermissionError(error);
                }
            });

            denyBtn.addEventListener('click', () => {
                modal.remove();
                resolve({ success: false });
            });

            // Auto-remove after 30 seconds
            setTimeout(() => {
                if (modal.parentElement) {
                    modal.remove();
                    resolve({ success: false });
                }
            }, 30000);
        });
    }

    /**
     * Show permission error
     */
    showPermissionError(error) {
        let message = 'Permission denied. ';

        if (typeof pwaManager !== 'undefined' && pwaManager.isStandalone()) {
            message += '\n\nSince this is an installed app:\n';
            message += '1. Go to Settings\n';
            message += '2. Find DotV\n';
            message += '3. Enable Camera/Microphone\n';
            message += '4. Refresh this page';
        } else if (typeof mobileManager !== 'undefined' && mobileManager.isMobile) {
            message += '\n\nTo enable permissions:\n';
            message += '1. Tap the lock/info icon in your address bar\n';
            message += '2. Allow camera and microphone access';
        } else {
            message += '\n\nTo enable permissions:\n';
            message += 'Click the lock icon in your address bar and allow access.';
        }

        alert(message); // Use alert for simplicity, could be improved
    }

    /**
     * Get room ID from URL
     */
    getRoomIdFromUrl() {
        const pathParts = window.location.pathname.split('/');
        const roomId = pathParts[pathParts.length - 1];
        return roomId;
    }

    /**
     * Load user data
     */
    loadUserData() {
        // Load username from localStorage
        const savedUsername = localStorage.getItem('dotv_username');
        if (savedUsername) {
            state.username = savedUsername;
        }

        // Load call mode from localStorage
        const savedCallMode = localStorage.getItem('dotv_call_mode');
        if (savedCallMode) {
            state.callMode = savedCallMode;
        }
    }

    /**
     * Connect to socket server
     */
    async connectToServer() {
        try {
            uiManager.updateConnectionStatus('connecting', 'Connecting...');
            await socketManager.connect();
            uiManager.updateConnectionStatus('connected', 'Connected');
        } catch (error) {
            uiManager.updateConnectionStatus('disconnected', 'Connection Failed');
            throw new Error('Failed to connect to server');
        }
    }

    /**
     * Setup event handlers
     */
    setupEventHandlers() {
        // Socket event handlers
        socketManager.on('user-joined', this.handleUserJoined.bind(this));
        socketManager.on('user-left', this.handleUserLeft.bind(this));
        socketManager.on('offer', this.handleOffer.bind(this));
        socketManager.on('answer', this.handleAnswer.bind(this));
        socketManager.on('ice-candidate', this.handleIceCandidate.bind(this));
        socketManager.on('chat-message', this.handleChatMessage.bind(this));
        socketManager.on('participants-list', this.handleParticipantsList.bind(this));
        socketManager.on('media-state', this.handleMediaState.bind(this));
        socketManager.on('screen-share-started', this.handleScreenShareStarted.bind(this));
        socketManager.on('screen-share-stopped', this.handleScreenShareStopped.bind(this));

        // UI event handlers
        this.setupUIHandlers();
    }

    /**
     * Setup UI event handlers
     */
    setupUIHandlers() {
        const elements = uiManager.getElements();

        // Microphone toggle
        elements.micBtn.addEventListener('click', () => {
            const enabled = mediaManager.toggleAudio();
            state.updateMediaState('audio', enabled);
            uiManager.updateMicButton(enabled);
            this.broadcastMediaState();
        });

        // Camera toggle
        elements.cameraBtn.addEventListener('click', () => {
            const enabled = mediaManager.toggleVideo();
            state.updateMediaState('video', enabled);
            uiManager.updateCameraButton(enabled);
            this.broadcastMediaState();
        });

        // Screen share toggle
        elements.screenShareBtn.addEventListener('click', async () => {
            if (mediaManager.isScreenSharing()) {
                this.stopScreenShare();
            } else {
                await this.startScreenShare();
            }
        });

        // Chat toggle
        elements.chatToggleBtn.addEventListener('click', () => {
            const isOpen = state.toggleChat();
            uiManager.toggleChat(isOpen);
            if (isOpen) {
                uiManager.updateChatBadge(0);
                elements.chatInput.focus();
            }
        });

        // Close chat
        elements.closeChatBtn.addEventListener('click', () => {
            state.toggleChat();
            uiManager.toggleChat(false);
        });

        // Send chat message
        elements.sendChatBtn.addEventListener('click', () => this.sendChatMessage());
        elements.chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendChatMessage();
            }
        });

        // Participants list
        elements.participantsBtn.addEventListener('click', () => {
            this.updateParticipantsList();
            uiManager.showParticipantsModal();
        });

        elements.closeParticipantsModal.addEventListener('click', () => {
            uiManager.hideParticipantsModal();
        });

        // Leave call - handled by emergency system in room.html
        // The emergency system shows the custom modal, then calls leaveRoom() when confirmed

        // Retry button (in error state)
        elements.retryBtn.addEventListener('click', () => {
            console.log('[App] Retry clicked, reinitializing...');
            location.reload();
        });

        // Voice mode button (in error state)
        elements.voiceModeBtn.addEventListener('click', () => {
            state.callMode = 'voice';
            localStorage.setItem('dotv_call_mode', 'voice');
            console.log('[App] Switched to voice mode, reinitializing...');
            location.reload();
        });

        // Close modals on overlay click
        elements.participantsModal.addEventListener('click', (e) => {
            if (e.target === elements.participantsModal) {
                uiManager.hideParticipantsModal();
            }
        });
    }

    /**
     * Setup WebRTC callbacks
     */
    setupWebRTCCallbacks() {
        window.webrtcCallbacks = {
            onIceCandidate: (userId, candidate) => {
                socketManager.sendIceCandidate(userId, candidate);
            },
            onTrack: (userId, stream) => {
                const participant = state.participants.get(userId);
                const username = participant ? participant.username : 'Unknown';
                uiManager.addRemoteVideo(userId, stream, username);
            },
            onConnectionStateChange: (userId, connectionState) => {
                console.log(`[App] Connection state for ${userId}: ${connectionState}`);
            },
            onIceConnectionStateChange: (userId, iceConnectionState) => {
                console.log(`[App] ICE connection state for ${userId}: ${iceConnectionState}`);
            },
            onPeerRemoved: (userId) => {
                uiManager.removeVideo(userId);
            }
        };
    }

    /**
     * Initialize media devices
     */
    async initializeMedia() {
        try {
            console.log('[App] Initializing media...');

            // Use the temporary stream we got during permission request
            let stream = this.tempStream;

            if (!stream) {
                // If no temp stream, get it now
                const constraints = {
                    audio: true,
                    video: state.callMode === 'video'
                };

                stream = await navigator.mediaDevices.getUserMedia(constraints);
            }

            // Store stream in media manager
            mediaManager.localStream = stream;
            mediaManager.audioEnabled = true;
            mediaManager.videoEnabled = state.callMode === 'video';

            // Clear temp stream reference
            this.tempStream = null;

            // Add local video to grid
            uiManager.addLocalVideo(stream);

            // Update media button states
            uiManager.updateMicButton(mediaManager.isAudioEnabled());
            uiManager.updateCameraButton(mediaManager.isVideoEnabled());

            uiManager.hideLoading();

            console.log('[App] Media initialized successfully');

        } catch (error) {
            console.error('[App] Media initialization failed:', error);
            uiManager.hideLoading();
            uiManager.showError(error.message);
            throw error;
        }
    }

    /**
     * Join room
     */
    async joinRoom() {
        try {
            console.log('[App] Joining room:', this.roomId);

            const userInfo = state.getUserInfo();
            const response = await socketManager.joinRoom(this.roomId, userInfo);

            console.log('[App] Joined room successfully:', response);

            // Add system message
            chatManager.createSystemMessage(`You joined the room`);
            uiManager.addChatMessage(chatManager.getRecentMessages(1)[0]);

            state.updateConnectionState('connected');

        } catch (error) {
            console.error('[App] Error joining room:', error);
            throw error;
        }
    }

    /**
     * Handle user joined event
     */
    async handleUserJoined(data) {
        console.log('[App] User joined:', data);

        // Add to state
        state.addParticipant(data.userId, data);

        // Create peer connection
        const localStream = mediaManager.getLocalStream();
        await webrtcManager.createPeerConnection(data.userId, localStream);

        // Create and send offer
        const offer = await webrtcManager.createOffer(data.userId);
        socketManager.sendOffer(data.userId, offer);

        // Add system message
        chatManager.createSystemMessage(`${data.username} joined the call`);
        uiManager.addChatMessage(chatManager.getRecentMessages(1)[0]);

        // Update participant count
        uiManager.updateParticipantCount(state.getParticipantCount());

        uiManager.showToast('info', 'User Joined', `${data.username} has joined the call`);
    }

    /**
     * Handle user left event
     */
    handleUserLeft(data) {
        console.log('[App] User left:', data);

        // Remove from state
        state.removeParticipant(data.userId);

        // Close peer connection
        webrtcManager.closePeerConnection(data.userId);

        // Add system message
        chatManager.createSystemMessage(`${data.username} left the call`);
        uiManager.addChatMessage(chatManager.getRecentMessages(1)[0]);

        // Update participant count
        uiManager.updateParticipantCount(state.getParticipantCount());

        uiManager.showToast('info', 'User Left', `${data.username} has left the call`);
    }

    /**
     * Handle WebRTC offer
     */
    async handleOffer(data) {
        console.log('[App] Received offer from:', data.userId);

        try {
            // Create peer connection
            const localStream = mediaManager.getLocalStream();
            await webrtcManager.createPeerConnection(data.userId, localStream);

            // Create answer
            const answer = await webrtcManager.createAnswer(data.userId, data.offer);

            // Send answer
            socketManager.sendAnswer(data.userId, answer);

        } catch (error) {
            console.error('[App] Error handling offer:', error);
        }
    }

    /**
     * Handle WebRTC answer
     */
    async handleAnswer(data) {
        console.log('[App] Received answer from:', data.userId);

        try {
            await webrtcManager.setRemoteDescription(data.userId, data.answer);
        } catch (error) {
            console.error('[App] Error handling answer:', error);
        }
    }

    /**
     * Handle ICE candidate
     */
    async handleIceCandidate(data) {
        console.log('[App] Received ICE candidate from:', data.userId);

        try {
            await webrtcManager.addIceCandidate(data.userId, data.candidate);
        } catch (error) {
            console.error('[App] Error handling ICE candidate:', error);
        }
    }

    /**
     * Handle chat message
     */
    handleChatMessage(data) {
        console.log('[App] Received chat message:', data);

        const message = chatManager.addMessage({
            type: 'user',
            userId: data.userId,
            username: data.username,
            message: data.message,
            timestamp: data.timestamp,
            isLocal: false
        });

        uiManager.addChatMessage(message);

        // Update unread count if chat is closed
        if (!state.chatOpen) {
            state.incrementUnreadMessages();
            uiManager.updateChatBadge(state.getUnreadMessageCount());
        }
    }

    /**
     * Handle participants list
     */
    handleParticipantsList(data) {
        console.log('[App] Received participants list:', data);

        // Update state with existing participants
        data.participants.forEach(participant => {
            if (participant.userId !== state.userId) {
                state.addParticipant(participant.userId, participant);
            }
        });

        // Update participant count
        uiManager.updateParticipantCount(state.getParticipantCount());
    }

    /**
     * Handle media state change
     */
    handleMediaState(data) {
        console.log('[App] Received media state update:', data);

        // Update participant state
        state.updateParticipant(data.userId, {
            audioEnabled: data.audioEnabled,
            videoEnabled: data.videoEnabled
        });

        // Update UI indicator
        uiManager.updateAudioIndicator(data.userId, data.audioEnabled);
    }

    /**
     * Handle screen share started
     */
    handleScreenShareStarted(data) {
        console.log('[App] Screen share started by:', data.userId);
        uiManager.showToast('info', 'Screen Share', `${data.username} started sharing their screen`);
    }

    /**
     * Handle screen share stopped
     */
    handleScreenShareStopped(data) {
        console.log('[App] Screen share stopped by:', data.userId);
        uiManager.showToast('info', 'Screen Share', `${data.username} stopped sharing their screen`);
    }

    /**
     * Start screen sharing
     */
    async startScreenShare() {
        try {
            const screenStream = await mediaManager.startScreenShare();

            // Replace video track for all peers
            const screenTrack = screenStream.getVideoTracks()[0];
            await webrtcManager.replaceVideoTrackForAllPeers(screenTrack);

            // Notify others
            socketManager.sendScreenShareStarted(this.roomId);

            // Update UI
            uiManager.updateScreenShareButton(true);
            uiManager.showToast('success', 'Screen Share', 'You are now sharing your screen');

            // Handle screen share stopped by user
            screenTrack.onended = () => {
                this.stopScreenShare();
            };

        } catch (error) {
            console.error('[App] Error starting screen share:', error);
            uiManager.showToast('error', 'Screen Share Failed', error.message);
        }
    }

    /**
     * Stop screen sharing
     */
    stopScreenShare() {
        // Get original video track
        const localStream = mediaManager.getLocalStream();
        const videoTrack = localStream.getVideoTracks()[0];

        if (videoTrack) {
            // Replace with original video track
            webrtcManager.replaceVideoTrackForAllPeers(videoTrack);
        }

        mediaManager.stopScreenShare();

        // Notify others
        socketManager.sendScreenShareStopped(this.roomId);

        // Update UI
        uiManager.updateScreenShareButton(false);
        uiManager.showToast('info', 'Screen Share', 'You stopped sharing your screen');
    }

    /**
     * Send chat message
     */
    sendChatMessage() {
        const input = uiManager.getElements().chatInput;
        const message = input.value.trim();

        if (!message) return;

        // Add to local chat
        const messageObj = chatManager.addMessage({
            type: 'user',
            userId: state.userId,
            username: state.username,
            message: message,
            timestamp: Date.now(),
            isLocal: true
        });

        uiManager.addChatMessage(messageObj);

        // Send to server
        socketManager.sendChatMessage(this.roomId, message);

        // Clear input
        input.value = '';
    }

    /**
     * Broadcast media state
     */
    broadcastMediaState() {
        socketManager.sendMediaState(this.roomId, {
            audioEnabled: mediaManager.isAudioEnabled(),
            videoEnabled: mediaManager.isVideoEnabled()
        });
    }

    /**
     * Update participants list
     */
    updateParticipantsList() {
        const participants = state.getAllParticipants();
        uiManager.updateParticipantsList(participants, state.getUserInfo());
    }

    /**
     * Leave room (EMERGENCY VERSION - always works)
     * Note: Confirmation is handled by the UI modal, this function does the actual leaving
     */
    leaveRoom() {
        console.log('[App] Leaving room...');

        // No confirmation dialog here - it's handled by the UI modal
        // This function is called after user confirms

        try {
            // Close all peer connections
            if (typeof webrtcManager !== 'undefined' && webrtcManager.closeAllPeerConnections) {
                webrtcManager.closeAllPeerConnections();
            }
        } catch (e) {
            console.error('[App] Error closing peer connections:', e);
        }

        try {
            // Stop media
            if (typeof mediaManager !== 'undefined' && mediaManager.stopMedia) {
                mediaManager.stopMedia();
            }
        } catch (e) {
            console.error('[App] Error stopping media:', e);
        }

        try {
            // Leave room
            if (typeof socketManager !== 'undefined' && socketManager.leaveRoom) {
                socketManager.leaveRoom();
            }
        } catch (e) {
            console.error('[App] Error leaving room:', e);
        }

        try {
            // Disconnect socket
            if (typeof socketManager !== 'undefined' && socketManager.disconnect) {
                socketManager.disconnect();
            }
        } catch (e) {
            console.error('[App] Error disconnecting socket:', e);
        }

        try {
            // Clear UI
            if (typeof uiManager !== 'undefined') {
                if (uiManager.clearAllVideos) uiManager.clearAllVideos();
                if (uiManager.clearChatMessages) uiManager.clearChatMessages();
            }
        } catch (e) {
            console.error('[App] Error clearing UI:', e);
        }

        try {
            // Reset state
            if (typeof state !== 'undefined' && state.reset) {
                state.reset();
            }
        } catch (e) {
            console.error('[App] Error resetting state:', e);
        }

        // Always navigate to home, no matter what
        console.log('[App] Redirecting to home...');
        window.location.href = '/';
    }

    /**
     * Handle initialization error
     */
    handleInitializationError(error) {
        console.error('[App] Handling initialization error:', error);

        // Show user-friendly error
        let message = error.message || 'Failed to initialize the application';

        // Add helpful hints
        if (message.includes('permission') || message.includes('Permission')) {
            message += '\n\nPlease allow camera and microphone access when prompted.';
            message += '\n\nIf you previously denied permissions, you may need to enable them in your browser settings.';
        }

        if (message.includes('getUserMedia') || message.includes('media devices')) {
            message += '\n\nPlease ensure your camera and microphone are connected and not in use by another application.';
        }

        this.showError(message);
    }

    /**
     * Show error
     */
    showError(message) {
        if (typeof uiManager !== 'undefined' && uiManager.showError) {
            uiManager.showError(message);
        } else {
            alert(message);
        }
    }
}

// Initialize application when DOM is ready
let app;

window.addEventListener('DOMContentLoaded', async () => {
    console.log('[App] DOM loaded, initializing DotV application...');

    // Create application instance
    app = new DotVApplication();

    // Make app globally accessible for emergency functions
    window.app = app;

    try {
        // Initialize application
        console.log('[App] Starting app initialization...');
        await app.initialize();
        app.isInitialized = true;
        console.log('[App] App initialization complete!');
    } catch (error) {
        console.error('[App] App initialization failed:', error);
        console.log('[App] Buttons will still work in limited mode');

        // App failed to initialize, but buttons should still work
        if (typeof uiManager !== 'undefined') {
            uiManager.hideLoading();
            uiManager.showToast('warning', 'Limited Mode', 'Some features may not work properly. You can still leave the call.');
        }
    }
});

// Handle page unload
window.addEventListener('beforeunload', () => {
    if (app) {
        app.leaveRoom();
    }
});

// Handle visibility change (pause/resume video when tab is not visible)
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        // Tab is hidden, could pause video to save resources
        console.log('[App] Tab hidden');
    } else {
        // Tab is visible again
        console.log('[App] Tab visible');
    }
});
