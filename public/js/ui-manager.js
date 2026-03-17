/**
 * UI Manager - Handles all UI updates and interactions
 */
class UIManager {
    constructor() {
        this.elements = {};
        this.videoElements = new Map(); // userId -> video element
        this.initializeElements();
    }

    /**
     * Initialize DOM element references
     */
    initializeElements() {
        // Header elements
        this.elements.roomIdDisplay = document.getElementById('roomIdDisplay');
        this.elements.connectionStatus = document.getElementById('connectionStatus');
        this.elements.statusText = document.getElementById('statusText');
        this.elements.leaveBtn = document.getElementById('leaveBtn');

        // Video grid elements
        this.elements.videoGrid = document.getElementById('videoGrid');
        this.elements.emptyState = document.getElementById('emptyState');
        this.elements.loadingState = document.getElementById('loadingState');
        this.elements.errorState = document.getElementById('errorState');
        this.elements.errorMessage = document.getElementById('errorMessage');
        this.elements.retryBtn = document.getElementById('retryBtn');
        this.elements.voiceModeBtn = document.getElementById('voiceModeBtn');

        // Control buttons
        this.elements.micBtn = document.getElementById('micBtn');
        this.elements.cameraBtn = document.getElementById('cameraBtn');
        this.elements.screenShareBtn = document.getElementById('screenShareBtn');
        this.elements.chatToggleBtn = document.getElementById('chatToggleBtn');
        this.elements.participantsBtn = document.getElementById('participantsBtn');
        this.elements.leaveControlBtn = document.getElementById('leaveControlBtn');

        // Chat elements
        this.elements.chatPanel = document.getElementById('chatPanel');
        this.elements.closeChatBtn = document.getElementById('closeChatBtn');
        this.elements.chatMessages = document.getElementById('chatMessages');
        this.elements.chatInput = document.getElementById('chatInput');
        this.elements.sendChatBtn = document.getElementById('sendChatBtn');
        this.elements.chatBadge = document.getElementById('chatBadge');

        // Participant elements
        this.elements.participantCount = document.getElementById('participantCount');
        this.elements.participantsModal = document.getElementById('participantsModal');
        this.elements.closeParticipantsModal = document.getElementById('closeParticipantsModal');
        this.elements.participantsList = document.getElementById('participantsList');
        this.elements.modalParticipantCount = document.getElementById('modalParticipantCount');

        // Toast container
        this.elements.toastContainer = document.getElementById('toastContainer');
    }

    /**
     * Update connection status
     */
    updateConnectionStatus(status, text) {
        this.elements.connectionStatus.className = `connection-status ${status}`;
        this.elements.statusText.textContent = text;

        // Update pulse animation based on status
        const indicator = this.elements.connectionStatus.querySelector('.status-indicator');
        if (status === 'connected') {
            indicator.style.animation = 'pulse 2s infinite';
        } else {
            indicator.style.animation = 'none';
        }
    }

    /**
     * Update room ID display
     */
    updateRoomId(roomId) {
        this.elements.roomIdDisplay.textContent = roomId;
        document.title = `${roomId} - DotV`;
    }

    /**
     * Show loading state
     */
    showLoading() {
        this.elements.loadingState.classList.remove('hidden');
        this.elements.videoGrid.classList.add('hidden');
        this.elements.emptyState.classList.add('hidden');
        this.elements.errorState.classList.add('hidden');
    }

    /**
     * Hide loading state
     */
    hideLoading() {
        this.elements.loadingState.classList.add('hidden');
    }

    /**
     * Show error state
     */
    showError(message) {
        this.elements.errorMessage.textContent = message;
        this.elements.errorState.classList.remove('hidden');
        this.elements.loadingState.classList.add('hidden');
        this.elements.videoGrid.classList.add('hidden');
        this.elements.emptyState.classList.add('hidden');
    }

    /**
     * Hide error state
     */
    hideError() {
        this.elements.errorState.classList.add('hidden');
    }

    /**
     * Show empty state
     */
    showEmptyState() {
        this.elements.emptyState.classList.remove('hidden');
        this.elements.videoGrid.classList.add('hidden');
    }

    /**
     * Hide empty state
     */
    hideEmptyState() {
        this.elements.emptyState.classList.add('hidden');
        this.elements.videoGrid.classList.remove('hidden');
    }

    /**
     * Add local video to grid
     */
    addLocalVideo(stream) {
        const videoItem = this.createVideoItem('local', stream, true);
        this.elements.videoGrid.appendChild(videoItem);
        this.videoElements.set('local', videoItem);

        this.updateVideoGridLayout();
    }

    /**
     * Add remote video to grid
     */
    addRemoteVideo(userId, stream, username) {
        const videoItem = this.createVideoItem(userId, stream, false, username);
        this.elements.videoGrid.appendChild(videoItem);
        this.videoElements.set(userId, videoItem);

        this.updateVideoGridLayout();
    }

    /**
     * Create video item element
     */
    createVideoItem(userId, stream, isLocal = false, username = '') {
        const videoItem = document.createElement('div');
        videoItem.className = 'video-item';
        if (isLocal) {
            videoItem.classList.add('local-video');
        }

        const video = document.createElement('video');
        video.autoplay = true;
        video.playsInline = true;
        video.muted = isLocal; // Mute local video to prevent feedback
        video.srcObject = stream;

        const label = document.createElement('div');
        label.className = 'video-label';

        const audioIndicator = document.createElement('div');
        audioIndicator.className = 'audio-indicator unmuted';
        audioIndicator.innerHTML = '🔊';
        audioIndicator.dataset.userId = userId;

        const nameSpan = document.createElement('span');
        nameSpan.textContent = isLocal ? 'You' : (username || 'Participant');

        label.appendChild(audioIndicator);
        label.appendChild(nameSpan);

        videoItem.appendChild(video);
        videoItem.appendChild(label);

        return videoItem;
    }

    /**
     * Remove video from grid
     */
    removeVideo(userId) {
        const videoItem = this.videoElements.get(userId);
        if (videoItem) {
            videoItem.remove();
            this.videoElements.delete(userId);
            this.updateVideoGridLayout();
        }
    }

    /**
     * Update video grid layout based on participant count
     */
    updateVideoGridLayout() {
        const count = this.videoElements.size;
        const grid = this.elements.videoGrid;

        // Remove existing grid classes
        grid.classList.remove('grid-1', 'grid-2', 'grid-3', 'grid-4', 'grid-5', 'grid-6');

        // Add appropriate grid class
        if (count <= 6) {
            grid.classList.add(`grid-${count}`);
        } else {
            grid.classList.add('grid-6');
        }

        // Show empty state if no videos
        if (count === 0) {
            this.showEmptyState();
        } else {
            this.hideEmptyState();
        }
    }

    /**
     * Update audio indicator for user
     */
    updateAudioIndicator(userId, enabled) {
        const indicator = document.querySelector(`.audio-indicator[data-user-id="${userId}"]`);
        if (indicator) {
            indicator.className = `audio-indicator ${enabled ? 'unmuted' : 'muted'}`;
            indicator.innerHTML = enabled ? '🔊' : '🔇';
        }
    }

    /**
     * Update microphone button state
     */
    updateMicButton(enabled) {
        if (enabled) {
            this.elements.micBtn.classList.remove('active');
            this.elements.micBtn.innerHTML = '🎤';
        } else {
            this.elements.micBtn.classList.add('active');
            this.elements.micBtn.innerHTML = '🔇';
        }
    }

    /**
     * Update camera button state
     */
    updateCameraButton(enabled) {
        if (enabled) {
            this.elements.cameraBtn.classList.remove('active');
            this.elements.cameraBtn.innerHTML = '📹';
        } else {
            this.elements.cameraBtn.classList.add('active');
            this.elements.cameraBtn.innerHTML = '📸';
        }
    }

    /**
     * Update screen share button state
     */
    updateScreenShareButton(sharing) {
        if (sharing) {
            this.elements.screenShareBtn.classList.add('active');
            this.elements.screenShareBtn.innerHTML = '⏹️';
        } else {
            this.elements.screenShareBtn.classList.remove('active');
            this.elements.screenShareBtn.innerHTML = '🖥️';
        }
    }

    /**
     * Toggle chat panel
     */
    toggleChat(show) {
        if (show) {
            this.elements.chatPanel.classList.remove('collapsed');
            this.elements.chatPanel.classList.add('open');
        } else {
            this.elements.chatPanel.classList.add('collapsed');
            this.elements.chatPanel.classList.remove('open');
        }
    }

    /**
     * Add chat message to UI
     */
    addChatMessage(message) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `chat-message ${message.isLocal ? 'sent' : 'received'} ${message.type === 'system' ? 'system' : ''}`;

        const bubble = document.createElement('div');
        bubble.className = 'message-bubble';
        bubble.textContent = message.message;

        const sender = document.createElement('div');
        sender.className = 'message-sender';
        sender.textContent = message.username || 'Unknown';

        const time = document.createElement('div');
        time.className = 'message-time';
        time.textContent = this.formatMessageTime(message.timestamp);

        messageDiv.appendChild(sender);
        messageDiv.appendChild(bubble);
        messageDiv.appendChild(time);

        this.elements.chatMessages.appendChild(messageDiv);

        // Scroll to bottom
        this.scrollToChatBottom();

        return messageDiv;
    }

    /**
     * Clear chat messages
     */
    clearChatMessages() {
        this.elements.chatMessages.innerHTML = '';
    }

    /**
     * Scroll chat to bottom
     */
    scrollToChatBottom() {
        this.elements.chatMessages.scrollTop = this.elements.chatMessages.scrollHeight;
    }

    /**
     * Format message time
     */
    formatMessageTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    /**
     * Update chat badge count
     */
    updateChatBadge(count) {
        if (count > 0) {
            this.elements.chatBadge.textContent = count > 99 ? '99+' : count;
            this.elements.chatBadge.classList.remove('hidden');
        } else {
            this.elements.chatBadge.classList.add('hidden');
        }
    }

    /**
     * Update participant count
     */
    updateParticipantCount(count) {
        this.elements.participantCount.textContent = count;
        this.elements.modalParticipantCount.textContent = count;
    }

    /**
     * Update participants list in modal
     */
    updateParticipantsList(participants, localUser) {
        const list = this.elements.participantsList;
        list.innerHTML = '';

        // Add local user
        const localItem = this.createParticipantItem({
            userId: localUser.userId,
            username: localUser.username || 'You',
            audioEnabled: localUser.audioEnabled,
            videoEnabled: localUser.videoEnabled,
            isLocal: true
        });
        list.appendChild(localItem);

        // Add remote participants
        participants.forEach(participant => {
            const item = this.createParticipantItem({
                ...participant,
                isLocal: false
            });
            list.appendChild(item);
        });
    }

    /**
     * Create participant item
     */
    createParticipantItem(participant) {
        const item = document.createElement('div');
        item.className = 'participant-item';

        const avatar = document.createElement('div');
        avatar.className = 'avatar avatar-md';
        avatar.textContent = participant.username.charAt(0).toUpperCase();

        const info = document.createElement('div');
        info.className = 'participant-info';

        const name = document.createElement('div');
        name.className = 'participant-name';
        name.textContent = participant.username + (participant.isLocal ? ' (You)' : '');

        const status = document.createElement('div');
        status.className = 'participant-status';
        status.textContent = this.getParticipantStatusText(participant);

        info.appendChild(name);
        info.appendChild(status);

        item.appendChild(avatar);
        item.appendChild(info);

        return item;
    }

    /**
     * Get participant status text
     */
    getParticipantStatusText(participant) {
        const statuses = [];
        if (participant.videoEnabled) statuses.push('Video');
        if (participant.audioEnabled) statuses.push('Audio');
        if (statuses.length === 0) return 'Muted';
        return statuses.join(' • ');
    }

    /**
     * Show participants modal
     */
    showParticipantsModal() {
        this.elements.participantsModal.classList.add('active');
    }

    /**
     * Hide participants modal
     */
    hideParticipantsModal() {
        this.elements.participantsModal.classList.remove('active');
    }

    /**
     * Show toast notification
     */
    showToast(type, title, message) {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = {
            success: '✓',
            error: '✕',
            warning: '⚠',
            info: 'ℹ'
        };

        toast.innerHTML = `
            <div class="toast-icon">${icons[type] || icons.info}</div>
            <div class="toast-content">
                <div class="toast-title">${title}</div>
                <div class="toast-message">${message}</div>
            </div>
            <button class="toast-close">×</button>
        `;

        // Add close functionality
        const closeBtn = toast.querySelector('.toast-close');
        closeBtn.addEventListener('click', () => toast.remove());

        this.elements.toastContainer.appendChild(toast);

        // Auto-remove after 5 seconds
        setTimeout(() => {
            toast.remove();
        }, 5000);

        return toast;
    }

    /**
     * Clear all video elements
     */
    clearAllVideos() {
        this.videoElements.forEach((element) => {
            element.remove();
        });
        this.videoElements.clear();
        this.elements.videoGrid.innerHTML = '';
    }

    /**
     * Get all elements
     */
    getElements() {
        return this.elements;
    }
}

// Create global UI manager instance
const uiManager = new UIManager();