/**
 * DotV Application - Main Entry Point
 * Coordinates all managers and handles application lifecycle
 */

class DotVApplication {
    constructor() {
        this.roomId = null;
        this.isInitialized = false;
    }

    /**
     * Initialize the application
     */
    async initialize() {
        try {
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

            // Update UI with room ID
            uiManager.updateRoomId(this.roomId);
            uiManager.showLoading();

            // Connect to socket server first
            await this.connectToServer();

            // Setup event handlers
            this.setupEventHandlers();

            // Setup WebRTC callbacks
            this.setupWebRTCCallbacks();

            // Request permissions and initialize media
            await this.requestPermissionsAndInitializeMedia();

            // Join room
            await this.joinRoom();

            this.isInitialized = true;

        } catch (error) {
            console.error('Initialization error:', error);
            this.handleError(error);
        }
    }

    /**
     * Check WebRTC support
     */
    checkWebRTCSupport() {
        const requiredAPIs = [
            'mediaDevices',
            'getUserMedia',
            'RTCPeerConnection'
        ];

        for (const api of requiredAPIs) {
            if (!this.hasAPI(api)) {
                console.warn(`Missing API: ${api}`);
                return false;
            }
        }

        return true;
    }

    /**
     * Check if browser has specific API
     */
    hasAPI(api) {
        if (api === 'getUserMedia') {
            return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
        }
        if (api === 'mediaDevices') {
            return !!navigator.mediaDevices;
        }
        if (api === 'RTCPeerConnection') {
            return !!(window.RTCPeerConnection || window.webkitRTCPeerConnection);
        }
        return false;
    }

    /**
     * Show WebRTC not supported error
     */
    showWebRTCNotSupportedError() {
        const browserInfo = this.getBrowserInfo();
        let message = 'Your browser does not support WebRTC. Please use a modern browser like Chrome, Firefox, or Safari.';

        if (browserInfo.name) {
            message += `\n\nDetected browser: ${browserInfo.name} ${browserInfo.version || ''}`;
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

        if (ua.includes('Chrome')) {
            name = 'Chrome';
            const match = ua.match(/Chrome\/(\d+\.\d+\.\d+\.\d+)/);
            if (match) version = match[1];
        } else if (ua.includes('Firefox')) {
            name = 'Firefox';
            const match = ua.match(/Firefox\/(\d+\.\d+)/);
            if (match) version = match[1];
        } else if (ua.includes('Safari')) {
            name = 'Safari';
            const match = ua.match(/Version\/(\d+\.\d+)/);
            if (match) version = match[1];
        } else if (ua.includes('Edge')) {
            name = 'Edge';
            const match = ua.match(/Edge\/(\d+\.\d+\.\d+)/);
            if (match) version = match[1];
        }

        return { name, version };
    }

    /**
     * Request permissions and initialize media
     */
    async requestPermissionsAndInitializeMedia() {
        try {
            // Check if permission manager is available
            if (typeof permissionManager !== 'undefined') {
                // Check current permission status
                const hasPermissions = permissionManager.hasRequiredPermissions(state.callMode);

                if (!hasPermissions) {
                    console.log('[App] Requesting permissions...');

                    // Hide loading temporarily
                    uiManager.hideLoading();

                    // Show permission request modal
                    const permissionResult = await permissionManager.showPermissionRequestUI(state.callMode);

                    // Show loading again
                    uiManager.showLoading();

                    if (state.callMode === 'voice' && !permissionResult.microphone) {
                        throw new Error('Microphone permission is required for voice calls');
                    }

                    if (state.callMode === 'video' && (!permissionResult.camera || !permissionResult.microphone)) {
                        throw new Error('Camera and microphone permissions are required for video calls');
                    }
                }
            }

            // Initialize media with permissions
            const stream = await mediaManager.initializeMedia(state.callMode);

            // Add local video to grid
            uiManager.addLocalVideo(stream);

            // Update media button states
            uiManager.updateMicButton(mediaManager.isAudioEnabled());
            uiManager.updateCameraButton(mediaManager.isVideoEnabled());

            uiManager.hideLoading();

        } catch (error) {
            console.error('[App] Media initialization error:', error);

            // Hide loading state
            uiManager.hideLoading();

            // Show user-friendly error
            this.handleMediaError(error);
            throw error;
        }
    }

    /**
     * Handle media errors with user-friendly messages
     */
    handleMediaError(error) {
        console.error('[App] Handling media error:', error);

        let userMessage = error.message || 'Failed to access camera/microphone';

        // Add helpful hints based on error
        if (error.message.includes('permission') || error.message.includes('Permission')) {
            const isPWA = typeof pwaManager !== 'undefined' && pwaManager.isStandalone();
            const isMobile = typeof mobileManager !== 'undefined' && mobileManager.isMobile;

            if (isPWA) {
                userMessage += '\n\nSince this is an installed app, please enable permissions in:\n';
                userMessage += '• iOS: Settings > DotV > Camera/Microphone\n';
                userMessage += '• Android: Settings > Apps > DotV > Permissions\n';
                userMessage += 'Then refresh the page.';
            } else if (isMobile) {
                userMessage += '\n\nPlease tap the lock/info icon in your browser and allow access.';
            } else {
                userMessage += '\n\nPlease click the lock icon in your address bar and allow access.';
            }
        } else if (error.message.includes('not found') || error.message.includes('NotFound')) {
            userMessage += '\n\nPlease ensure your camera and microphone are connected and not in use by another application.';
        }

        // Show error UI
        if (typeof uiManager !== 'undefined' && uiManager.showError) {
            uiManager.showError(userMessage);
        } else {
            alert(userMessage);
        }
    }

    /**
     * Get room ID from URL
     */
    getRoomIdFromUrl() {
        const pathParts = window.location.pathname.split('/');
        return pathParts[pathParts.length - 1];
    }

    /**
     * Initialize media devices
     */
    async initializeMedia() {
        try {
            const stream = await mediaManager.initializeMedia(state.callMode);

            // Add local video to grid
            uiManager.addLocalVideo(stream);

            // Update media button states
            uiManager.updateMicButton(mediaManager.isAudioEnabled());
            uiManager.updateCameraButton(mediaManager.isVideoEnabled());

            uiManager.hideLoading();

        } catch (error) {
            uiManager.showError(error.message);
            throw error;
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
            throw new Error('Failed to connect to server. Please check your internet connection.');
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

        // Leave call - these will be handled by the emergency system in room.html
        // The emergency system shows the custom modal, then calls leaveRoom() when confirmed
        // We don't add listeners here to avoid duplicates

        // Retry button (in error state)
        elements.retryBtn.addEventListener('click', () => {
            uiManager.hideError();
            this.initialize();
        });

        // Voice mode button (in error state)
        elements.voiceModeBtn.addEventListener('click', () => {
            state.callMode = 'voice';
            uiManager.hideError();
            this.initialize();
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
                console.log(`Connection state for ${userId}: ${connectionState}`);
            },
            onIceConnectionStateChange: (userId, iceConnectionState) => {
                console.log(`ICE connection state for ${userId}: ${iceConnectionState}`);
            },
            onPeerRemoved: (userId) => {
                uiManager.removeVideo(userId);
            }
        };
    }

    /**
     * Join room
     */
    async joinRoom() {
        try {
            const userInfo = state.getUserInfo();

            const response = await socketManager.joinRoom(this.roomId, userInfo);

            console.log('Joined room:', response);

            // Add system message
            chatManager.createSystemMessage(`You joined the room`);
            uiManager.addChatMessage(chatManager.getRecentMessages(1)[0]);

            state.updateConnectionState('connected');

        } catch (error) {
            console.error('Error joining room:', error);
            throw error;
        }
    }

    /**
     * Handle user joined event
     */
    async handleUserJoined(data) {
        console.log('User joined:', data);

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
        console.log('User left:', data);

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
        console.log('Received offer from:', data.userId);

        try {
            // Create peer connection
            const localStream = mediaManager.getLocalStream();
            await webrtcManager.createPeerConnection(data.userId, localStream);

            // Create answer
            const answer = await webrtcManager.createAnswer(data.userId, data.offer);

            // Send answer
            socketManager.sendAnswer(data.userId, answer);

        } catch (error) {
            console.error('Error handling offer:', error);
        }
    }

    /**
     * Handle WebRTC answer
     */
    async handleAnswer(data) {
        console.log('Received answer from:', data.userId);

        try {
            await webrtcManager.setRemoteDescription(data.userId, data.answer);
        } catch (error) {
            console.error('Error handling answer:', error);
        }
    }

    /**
     * Handle ICE candidate
     */
    async handleIceCandidate(data) {
        console.log('Received ICE candidate from:', data.userId);

        try {
            await webrtcManager.addIceCandidate(data.userId, data.candidate);
        } catch (error) {
            console.error('Error handling ICE candidate:', error);
        }
    }

    /**
     * Handle chat message
     */
    handleChatMessage(data) {
        console.log('Received chat message:', data);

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
        console.log('Received participants list:', data);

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
        console.log('Received media state update:', data);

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
        console.log('Screen share started by:', data.userId);
        uiManager.showToast('info', 'Screen Share', `${data.username} started sharing their screen`);
    }

    /**
     * Handle screen share stopped
     */
    handleScreenShareStopped(data) {
        console.log('Screen share stopped by:', data.userId);
        uiManager.showToast('info', 'Screen Share Ended', `${data.username} stopped sharing their screen`);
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
            console.error('Error starting screen share:', error);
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
        console.log('Leaving room...');

        // No confirmation dialog here - it's handled by the UI modal
        // This function is called after user confirms

        try {
            // Close all peer connections
            if (typeof webrtcManager !== 'undefined' && webrtcManager.closeAllPeerConnections) {
                webrtcManager.closeAllPeerConnections();
            }
        } catch (e) {
            console.error('Error closing peer connections:', e);
        }

        try {
            // Stop media
            if (typeof mediaManager !== 'undefined' && mediaManager.stopMedia) {
                mediaManager.stopMedia();
            }
        } catch (e) {
            console.error('Error stopping media:', e);
        }

        try {
            // Leave room
            if (typeof socketManager !== 'undefined' && socketManager.leaveRoom) {
                socketManager.leaveRoom();
            }
        } catch (e) {
            console.error('Error leaving room:', e);
        }

        try {
            // Disconnect socket
            if (typeof socketManager !== 'undefined' && socketManager.disconnect) {
                socketManager.disconnect();
            }
        } catch (e) {
            console.error('Error disconnecting socket:', e);
        }

        try {
            // Clear UI
            if (typeof uiManager !== 'undefined') {
                if (uiManager.clearAllVideos) uiManager.clearAllVideos();
                if (uiManager.clearChatMessages) uiManager.clearChatMessages();
            }
        } catch (e) {
            console.error('Error clearing UI:', e);
        }

        try {
            // Reset state
            if (typeof state !== 'undefined' && state.reset) {
                state.reset();
            }
        } catch (e) {
            console.error('Error resetting state:', e);
        }

        // Always navigate to home, no matter what
        console.log('Redirecting to home...');
        window.location.href = '/';
    }

    /**
     * Handle error
     */
    handleError(error) {
        console.error('Application error:', error);
        uiManager.showToast('error', 'Error', error.message);
    }

    /**
     * Show error
     */
    showError(message) {
        uiManager.showError(message);
    }
}

// Initialize application when DOM is ready
let app;

window.addEventListener('DOMContentLoaded', async () => {
    console.log('DOM loaded, initializing DotV application...');

    // Check WebRTC support
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) {
        console.error('WebRTC not supported');
        if (typeof uiManager !== 'undefined') {
            uiManager.showError('Your browser does not support WebRTC. Please use a modern browser like Chrome, Firefox, or Safari.');
        }
        return;
    }

    // Create application instance
    app = new DotVApplication();

    // Make app globally accessible for emergency functions
    window.app = app;

    try {
        // Initialize application
        console.log('Starting app initialization...');
        await app.initialize();
        app.isInitialized = true;
        console.log('App initialization complete!');
    } catch (error) {
        console.error('App initialization failed:', error);
        console.log('Buttons will still work in limited mode');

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
        console.log('Tab hidden');
    } else {
        // Tab is visible again
        console.log('Tab visible');
    }
});