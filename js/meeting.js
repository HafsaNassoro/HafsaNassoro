/**
 * Video Conferencing Meeting Page JavaScript
 * 
 * MULTI-USER WEBRTC ARCHITECTURE:
 * ===============================
 * 
 * This implementation supports multiple users in the same meeting using WebRTC peer-to-peer connections.
 * Each participant maintains a separate RTCPeerConnection with every other participant (mesh topology).
 * 
 * Connection Flow:
 * ----------------
 * 1. User joins meeting → Connects to signaling server via Socket.IO
 * 2. Server sends 'joined-meeting' event with list of existing participants
 * 3. New joiner creates peer connections for all existing participants
 * 4. New joiner initiates WebRTC offers to all existing participants
 * 5. Existing participants receive offers → create peer connections → respond with answers
 * 6. ICE candidates are exchanged to establish peer-to-peer connections
 * 7. Once connected, video/audio streams flow directly between peers
 * 
 * When a new user joins while you're already in the meeting:
 * ----------------------------------------------------------
 * 1. You receive 'user-joined' event from signaling server
 * 2. You create a peer connection for the new user (but DON'T initiate offer)
 * 3. New user creates peer connection for you and initiates offer
 * 4. You receive the offer → set remote description → create and send answer
 * 5. Connection established, video/audio streams flow
 * 
 * Key Design Decisions:
 * --------------------
 * - Only the NEW joiner initiates offers (prevents race conditions)
 * - Each peer connection is independent (mesh topology)
 * - Video grid dynamically adjusts layout based on participant count
 * - Proper cleanup when participants leave
 * 
 * This file handles:
 * - Meeting ID display and copying
 * - Leave meeting functionality
 * - Video container management for multiple participants
 * - UI state management
 * - WebRTC peer connection management
 * - Signaling server communication
 */

// ============================================
// DOM Element References
// ============================================

const meetingIdDisplay = document.getElementById('meetingIdDisplay');
const copyMeetingIdBtn = document.getElementById('copyMeetingIdBtn');
const leaveMeetingBtn = document.getElementById('leaveMeetingBtn');
const videoGrid = document.getElementById('videoGrid');
const localVideo = document.getElementById('localVideo');
const remoteVideo = document.getElementById('remoteVideo');
const enableMediaBtn = document.getElementById('enableMediaBtn');
const shareScreenBtn = document.getElementById('shareScreenBtn');
const stopShareBtn = document.getElementById('stopShareBtn');
const toggleMicBtn = document.getElementById('toggleMicBtn');
const toggleCameraBtn = document.getElementById('toggleCameraBtn');
const presenterLabel = document.getElementById('presenterLabel');
const presenterNameEl = document.getElementById('presenterName');

// ============================================
// State Management
// ============================================

/**
 * Meeting state object
 * Tracks current meeting information and UI state
 */
const meetingState = {
    meetingId: null,
    isLocalVideoActive: false,
    localStream: null, // MediaStream object for local camera/microphone
    remoteParticipants: [],
    isLeaving: false,
    mediaPermissionsGranted: false,
    // WebRTC and Signaling
    socket: null, // Socket.IO connection
    peerConnections: new Map(), // Map<socketId, RTCPeerConnection>
    isConnected: false, // Whether connected to signaling server

    // ICE / RTC config (fetched from server to support TURN via env vars)
    rtcConfiguration: null,

    // ICE candidate buffering (per peer) for candidates received before setRemoteDescription()
    pendingIceCandidates: new Map(), // Map<socketId, RTCIceCandidateInit[]>

    // Media permission UX
    mediaStartAttempted: false,
    waitingForUserGestureForMedia: false,

    // Screen sharing
    isScreenSharing: false,
    screenStream: null,
    cameraVideoTrack: null,

    // Presenter UI state (from room notifications)
    activePresenter: null, // { socketId, participantName } | null

    // Local media control state
    isMicMuted: false,
    isCameraOff: false
};

// ============================================
// Debug helpers (high-signal logs)
// ============================================

function rtcLog(prefix, ...args) {
    console.log(`[RTC] ${prefix}`, ...args);
}

function sigLog(prefix, ...args) {
    console.log(`[SIG] ${prefix}`, ...args);
}

function summarizeCandidate(c) {
    if (!c) return null;
    // Keep this compact; full candidate strings are noisy
    return {
        type: c.type,
        sdpMid: c.sdpMid,
        sdpMLineIndex: c.sdpMLineIndex,
        candidate: (c.candidate || '').slice(0, 120)
    };
}

function setPresenter(presenter) {
    meetingState.activePresenter = presenter;

    if (!presenterLabel || !presenterNameEl) return;

    if (!presenter) {
        presenterLabel.style.display = 'none';
        presenterNameEl.textContent = '—';
        return;
    }

    presenterLabel.style.display = 'block';
    presenterNameEl.textContent = presenter.participantName || 'Participant';
}

// ============================================
// Utility Functions
// ============================================

/**
 * Extracts meeting ID from URL or generates a placeholder
 * In production, this would come from URL params or route
 * @returns {string} Meeting ID
 */
function getMeetingIdFromURL() {
    // Try to get from URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const idFromQuery = urlParams.get('id');
    
    // Try to get from URL path (e.g., /meeting/ABC123)
    const pathParts = window.location.pathname.split('/');
    const idFromPath = pathParts[pathParts.length - 1];
    
    // Return the first valid ID found, or generate placeholder
    return idFromQuery || (idFromPath && idFromPath !== 'meeting.html' ? idFromPath : null);
}

/**
 * Formats meeting ID for display
 * @param {string} meetingId - Raw meeting ID
 * @returns {string} Formatted meeting ID
 */
function formatMeetingId(meetingId) {
    if (!meetingId) return '------';
    return meetingId.toUpperCase().trim();
}

/**
 * Shows a visual feedback message
 * @param {string} message - Message to display
 * @param {string} type - Type: 'success', 'error', or 'info'
 */
function showFeedback(message, type = 'info') {
    // Remove existing feedback if any
    const existingFeedback = document.querySelector('.meeting-feedback');
    if (existingFeedback) {
        existingFeedback.remove();
    }

    // Create feedback element
    const feedback = document.createElement('div');
    feedback.className = `meeting-feedback meeting-feedback-${type}`;
    feedback.textContent = message;
    
    // Style the feedback element
    feedback.style.cssText = `
        position: fixed;
        top: 80px;
        left: 50%;
        transform: translateX(-50%);
        padding: 0.75rem 1.5rem;
        background: ${type === 'error' ? '#e74c3c' : type === 'success' ? '#27ae60' : '#3498db'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
        z-index: 1000;
        animation: slideDown 0.3s ease;
        font-size: 0.9rem;
        font-weight: 500;
    `;
    
    document.body.appendChild(feedback);
    
    // Remove after 3 seconds
    setTimeout(() => {
        feedback.style.animation = 'slideUp 0.3s ease';
        setTimeout(() => feedback.remove(), 300);
    }, 3000);
}

// Add CSS animations for feedback
const style = document.createElement('style');
style.textContent = `
    @keyframes slideDown {
        from {
            transform: translateX(-50%) translateY(-20px);
            opacity: 0;
        }
        to {
            transform: translateX(-50%) translateY(0);
            opacity: 1;
        }
    }
    @keyframes slideUp {
        from {
            transform: translateX(-50%) translateY(0);
            opacity: 1;
        }
        to {
            transform: translateX(-50%) translateY(-20px);
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

// ============================================
// Meeting ID Management
// ============================================

/**
 * Initializes meeting ID display
 * Gets meeting ID from URL or uses placeholder
 */
function initializeMeetingId() {
    const meetingId = getMeetingIdFromURL();
    
    if (meetingId) {
        meetingState.meetingId = meetingId;
        meetingIdDisplay.textContent = formatMeetingId(meetingId);
    } else {
        // If no meeting ID in URL, show placeholder
        // In production, this would come from the dashboard navigation
        meetingIdDisplay.textContent = '------';
        console.warn('No meeting ID found in URL. Using placeholder.');
    }
}

/**
 * Copies meeting ID to clipboard
 */
async function copyMeetingId() {
    const meetingId = meetingState.meetingId || meetingIdDisplay.textContent.trim();
    
    if (!meetingId || meetingId === '------') {
        showFeedback('No meeting ID available', 'error');
        return;
    }

    try {
        // Use modern Clipboard API
        await navigator.clipboard.writeText(meetingId);
        showFeedback('Meeting ID copied to clipboard!', 'success');
        
        // Visual feedback on button
        copyMeetingIdBtn.textContent = '✓';
        setTimeout(() => {
            copyMeetingIdBtn.textContent = '📋';
        }, 2000);
    } catch (err) {
        // Fallback for older browsers
        const textArea = document.createElement('textarea');
        textArea.value = meetingId;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        
        try {
            document.execCommand('copy');
            showFeedback('Meeting ID copied to clipboard!', 'success');
        } catch (fallbackErr) {
            showFeedback('Failed to copy meeting ID', 'error');
            console.error('Copy failed:', fallbackErr);
        }
        
        document.body.removeChild(textArea);
    }
}

// ============================================
// Leave Meeting Functionality
// ============================================

/**
 * Handles leaving the meeting
 * Shows confirmation and navigates back to dashboard
 */
function handleLeaveMeeting() {
    // Prevent multiple clicks
    if (meetingState.isLeaving) {
        return;
    }

    // Show confirmation dialog
    const confirmed = confirm('Are you sure you want to leave the meeting?');
    
    if (!confirmed) {
        return;
    }

    meetingState.isLeaving = true;
    leaveMeetingBtn.disabled = true;
    leaveMeetingBtn.innerHTML = '<span class="btn-icon">⏳</span><span class="btn-text">Leaving...</span>';

    // Show feedback
    showFeedback('Leaving meeting...', 'info');

    // Clean up WebRTC connections
    closeAllPeerConnections();

    // Disconnect from signaling server
    disconnectSignaling();

    // Stop local media streams
    stopLocalMedia();

    // Navigate back to dashboard
    setTimeout(() => {
        window.location.href = 'index.html';
    }, 500);
}

// ============================================
// Video Container Management
// ============================================

/**
 * Creates a new video container for a remote participant
 * @param {string} participantId - Socket ID of the participant
 * @param {string} participantName - Display name for the participant
 * @returns {HTMLElement} The created video container element
 */
function createRemoteVideoContainer(participantId, participantName = 'Participant') {
    const container = document.createElement('div');
    container.className = 'video-container remote-video';
    container.dataset.participantId = participantId;

    container.innerHTML = `
        <div class="video-placeholder">
            <div class="video-placeholder-content">
                <div class="video-icon">👤</div>
                <p class="video-label">${participantName}</p>
                <p class="video-placeholder-text">Connecting...</p>
            </div>
        </div>
        <video autoplay playsinline class="video-element" data-participant-id="${participantId}"></video>
        <div class="video-label-overlay">
            <span class="video-name">${participantName}</span>
            <span class="video-status">●</span>
        </div>
    `;

    return container;
}

/**
 * Adds a remote participant video container to the grid
 * @param {string} participantId - Unique identifier
 * @param {string} participantName - Display name
 */
function addRemoteParticipant(participantId, participantName) {
    // Check if participant already exists
    const existing = videoGrid.querySelector(`[data-participant-id="${participantId}"]`);
    if (existing) {
        console.warn(`Participant ${participantId} already exists`);
        return;
    }

    const container = createRemoteVideoContainer(participantId, participantName);
    videoGrid.appendChild(container);
    
    meetingState.remoteParticipants.push({
        id: participantId,
        name: participantName,
        element: container
    });

    console.log(`Added remote participant: ${participantName} (${participantId})`);
}

/**
 * Removes a remote participant video container
 * @param {string} participantId - Unique identifier
 */
function removeRemoteParticipant(participantId) {
    const container = videoGrid.querySelector(`[data-participant-id="${participantId}"]`);
    if (container) {
        container.remove();
        meetingState.remoteParticipants = meetingState.remoteParticipants.filter(
            p => p.id !== participantId
        );
        console.log(`Removed remote participant: ${participantId}`);
    }
}

/**
 * Attaches a video stream to a video element
 * Works for both local and remote streams
 * 
 * MULTI-USER HANDLING:
 * - Each remote participant gets their own video element
 * - Streams are managed independently per participant
 * - The video grid automatically adjusts layout based on number of participants
 * 
 * @param {MediaStream} stream - Media stream from WebRTC or getUserMedia
 * @param {string} participantId - Socket ID of the participant (null for local video)
 */
function attachVideoStream(stream, participantId = null) {
    let videoElement;
    
    if (participantId === null) {
        // Local video - always use the local video element
        videoElement = localVideo;
        meetingState.isLocalVideoActive = true;
    } else {
        // Remote video - find the video element for this specific participant
        // Each remote participant has their own video container and element
        videoElement = videoGrid.querySelector(`video[data-participant-id="${participantId}"]`);
        if (!videoElement) {
            // Video element might not exist yet if participant was just added
            // Try to find the container and get the video element
            const container = videoGrid.querySelector(`[data-participant-id="${participantId}"]`);
            if (container) {
                videoElement = container.querySelector('video');
            }
            
            if (!videoElement) {
                console.error(`Video element not found for participant: ${participantId}`);
                console.error('Available participants:', Array.from(meetingState.peerConnections.keys()));
                return;
            }
        }
    }

    // Attach stream to video element
    // If a stream is already attached, this will replace it
    videoElement.srcObject = stream;
    videoElement.classList.add('active');
    
    // Hide placeholder to show the actual video
    const placeholder = videoElement.parentElement.querySelector('.video-placeholder');
    if (placeholder) {
        placeholder.style.display = 'none';
    }

    console.log(`Video stream attached for ${participantId || 'local'} video`);
    console.log(`Stream has ${stream.getVideoTracks().length} video track(s) and ${stream.getAudioTracks().length} audio track(s)`);
    
    // Play the video (some browsers need explicit play() call)
    videoElement.play().catch(error => {
        console.warn('Error playing video:', error);
        // Don't show error to user for autoplay issues - browser will handle it
    });
}

/**
 * Detaches video stream from a video element
 * @param {string} participantId - ID of the participant (null for local video)
 */
function detachVideoStream(participantId = null) {
    let videoElement;
    
    if (participantId === null) {
        videoElement = localVideo;
        meetingState.isLocalVideoActive = false;
    } else {
        videoElement = videoGrid.querySelector(`video[data-participant-id="${participantId}"]`);
    }

    if (videoElement) {
        videoElement.srcObject = null;
        videoElement.classList.remove('active');
        
        // Show placeholder
        const placeholder = videoElement.parentElement.querySelector('.video-placeholder');
        if (placeholder) {
            placeholder.style.display = 'flex';
        }
    }
}

// ============================================
// Media Access (Camera & Microphone)
// ============================================

/**
 * Checks if the browser supports getUserMedia API
 * @returns {boolean} True if supported, false otherwise
 */
function isMediaSupported() {
    // Check if navigator.mediaDevices exists (modern API)
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        return true;
    }
    
    // Check for legacy API (deprecated but still used in some browsers)
    if (navigator.getUserMedia || navigator.webkitGetUserMedia || navigator.mozGetUserMedia) {
        return true;
    }
    
    return false;
}

/**
 * Requests access to user's camera and microphone
 * Uses the MediaDevices.getUserMedia API to capture local media streams
 * 
 * @param {Object} constraints - Media constraints object
 * @param {boolean} constraints.video - Request video (camera)
 * @param {boolean} constraints.audio - Request audio (microphone)
 * @returns {Promise<MediaStream>} Promise that resolves to a MediaStream object
 */
async function requestMediaAccess(constraints = { video: true, audio: true }) {
    // Check if browser supports media access
    if (!isMediaSupported()) {
        throw new Error('Your browser does not support camera and microphone access. Please use a modern browser like Chrome, Firefox, or Edge.');
    }

    try {
        // Request media access using the modern MediaDevices API
        // This will prompt the user for permission to access camera and microphone
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        
        console.log('Media access granted');
        console.log('Video tracks:', stream.getVideoTracks().length);
        console.log('Audio tracks:', stream.getAudioTracks().length);
        
        return stream;
    } catch (error) {
        // Handle different types of errors
        handleMediaError(error);
        throw error;
    }
}

/**
 * Handles errors that occur when requesting media access
 * Provides user-friendly error messages based on error type
 * @param {Error} error - Error object from getUserMedia
 */
function handleMediaError(error) {
    let errorMessage = 'Unable to access camera or microphone. ';
    
    // Different error types and their meanings
    switch (error.name) {
        case 'NotAllowedError':
        case 'PermissionDeniedError':
            errorMessage += 'Permission was denied. Please allow camera and microphone access in your browser settings.';
            showFeedback('Camera/microphone permission denied. Please check your browser settings.', 'error');
            break;
            
        case 'NotFoundError':
        case 'DevicesNotFoundError':
            errorMessage += 'No camera or microphone found. Please connect a device and try again.';
            showFeedback('No camera or microphone detected.', 'error');
            break;
            
        case 'NotReadableError':
        case 'TrackStartError':
            errorMessage += 'Camera or microphone is already in use by another application.';
            showFeedback('Camera/microphone is being used by another app.', 'error');
            break;
            
        case 'OverconstrainedError':
        case 'ConstraintNotSatisfiedError':
            errorMessage += 'Camera or microphone does not support the requested settings.';
            showFeedback('Camera/microphone settings not supported.', 'error');
            break;
            
        case 'SecurityError':
            errorMessage += 'Camera or microphone access is blocked due to security restrictions.';
            showFeedback('Security error: Media access blocked.', 'error');
            break;
            
        case 'AbortError':
            errorMessage += 'Camera or microphone access was interrupted.';
            showFeedback('Media access interrupted.', 'error');
            break;
            
        default:
            errorMessage += `An unexpected error occurred: ${error.message}`;
            showFeedback('Failed to access camera/microphone.', 'error');
    }
    
    console.error('Media access error:', error.name, error.message);
    console.error('Full error:', error);
}

/**
 * Starts the local video and audio stream
 * Requests permission, captures media, and displays it in the local video element
 */
async function startLocalMedia() {
    // Check if we already have a stream
    if (meetingState.localStream) {
        console.log('Local media stream already active');
        return meetingState.localStream;
    }

    meetingState.mediaStartAttempted = true;

    try {
        showFeedback('Requesting camera and microphone access...', 'info');
        
        // Request access to both video and audio
        // Constraints specify what we want: video (camera) and audio (microphone)
        const constraints = {
            video: {
                width: { ideal: 1280 },
                height: { ideal: 720 },
                facingMode: 'user' // Use front-facing camera
            },
            audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
            }
        };
        
        // Request media access
        const stream = await requestMediaAccess(constraints);
        
        // Store the stream in state
        meetingState.localStream = stream;
        meetingState.mediaPermissionsGranted = true;

        // Keep a reference to the camera video track so we can restore it after screen sharing.
        // (If user changes camera later, this will be refreshed on next startLocalMedia call.)
        meetingState.cameraVideoTrack = stream.getVideoTracks()[0] || null;
        
        // Attach the stream to the local video element
        attachVideoStream(stream, null);
        
        // If we already have peer connections (joined meeting before getting media),
        // add local tracks to all existing peer connections
        if (meetingState.peerConnections.size > 0) {
            addLocalStreamToAllPeers();
        }
        
        // Show success feedback
        showFeedback('Camera and microphone activated!', 'success');
        
        // Log stream information
        logStreamInfo(stream);
        
        return stream;
    } catch (error) {
        // Error handling is done in handleMediaError
        meetingState.mediaPermissionsGranted = false;

        // Some browsers (notably iOS Safari) require a user gesture for getUserMedia.
        // If we fail due to NotAllowedError, show a button that triggers getUserMedia in a click handler.
        if ((error && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError')) && enableMediaBtn) {
            meetingState.waitingForUserGestureForMedia = true;
            enableMediaBtn.style.display = 'inline-flex';
            enableMediaBtn.disabled = false;
            enableMediaBtn.textContent = 'Enable camera & mic';
            showFeedback('Click "Enable camera & mic" to grant permissions', 'info');
        }
        throw error;
    }
}

/**
 * Stops the local video and audio stream
 * Releases camera and microphone resources
 */
function stopLocalMedia() {
    if (meetingState.localStream) {
        // Get all tracks from the stream (video and audio tracks)
        const tracks = meetingState.localStream.getTracks();
        
        // Stop each track to release the camera/microphone
        tracks.forEach(track => {
            track.stop();
            console.log('Stopped track:', track.kind, track.label);
        });
        
        // Detach stream from video element
        detachVideoStream(null);
        
        // Clear the stream from state
        meetingState.localStream = null;
        meetingState.mediaPermissionsGranted = false;
        meetingState.isLocalVideoActive = false;
        
        console.log('Local media stream stopped');
    }
}

/**
 * Logs information about the media stream
 * Useful for debugging and understanding available capabilities
 * @param {MediaStream} stream - The media stream to log
 */
function logStreamInfo(stream) {
    console.log('=== Media Stream Information ===');
    console.log('Stream ID:', stream.id);
    
    // Video tracks
    const videoTracks = stream.getVideoTracks();
    console.log('Video tracks:', videoTracks.length);
    videoTracks.forEach((track, index) => {
        console.log(`  Video Track ${index + 1}:`, {
            id: track.id,
            label: track.label,
            enabled: track.enabled,
            muted: track.muted,
            readyState: track.readyState,
            settings: track.getSettings()
        });
    });
    
    // Audio tracks
    const audioTracks = stream.getAudioTracks();
    console.log('Audio tracks:', audioTracks.length);
    audioTracks.forEach((track, index) => {
        console.log(`  Audio Track ${index + 1}:`, {
            id: track.id,
            label: track.label,
            enabled: track.enabled,
            muted: track.muted,
            readyState: track.readyState,
            settings: track.getSettings()
        });
    });
}

/**
 * Toggles the local video track on/off
 * Useful for muting video without stopping the entire stream
 * @param {boolean} enabled - True to enable, false to disable
 */
function toggleLocalVideo(enabled) {
    if (meetingState.localStream) {
        const videoTracks = meetingState.localStream.getVideoTracks();
        videoTracks.forEach(track => {
            track.enabled = enabled;
        });
        console.log('Local video', enabled ? 'enabled' : 'disabled');
    }
}

/**
 * Toggles the local audio track on/off
 * Useful for muting microphone without stopping the entire stream
 * @param {boolean} enabled - True to enable, false to disable
 */
function toggleLocalAudio(enabled) {
    if (meetingState.localStream) {
        const audioTracks = meetingState.localStream.getAudioTracks();
        audioTracks.forEach(track => {
            track.enabled = enabled;
        });
        console.log('Local audio', enabled ? 'enabled' : 'disabled');
    }
}

/**
 * Updates the mic/camera control button labels and styles
 * so the UI always reflects the current local media state.
 */
function updateMediaControlButtons() {
    if (toggleMicBtn) {
        const isMuted = meetingState.isMicMuted;
        toggleMicBtn.classList.toggle('control-btn--toggled', isMuted);
        const textEl = toggleMicBtn.querySelector('.btn-text');
        const iconEl = toggleMicBtn.querySelector('.btn-icon');
        if (textEl) textEl.textContent = isMuted ? 'Unmute' : 'Mute';
        if (iconEl) iconEl.textContent = isMuted ? '🔇' : '🎙️';
    }

    if (toggleCameraBtn) {
        const isOff = meetingState.isCameraOff;
        toggleCameraBtn.classList.toggle('control-btn--toggled', isOff);
        const textEl = toggleCameraBtn.querySelector('.btn-text');
        const iconEl = toggleCameraBtn.querySelector('.btn-icon');
        if (textEl) textEl.textContent = isOff ? 'Start Video' : 'Stop Video';
        if (iconEl) iconEl.textContent = isOff ? '📷' : '🎥';
    }
}

// ============================================
// WebRTC Peer Connection & Signaling
// ============================================

/**
 * Signaling server URL
 * Automatically detects the server URL based on the current page location
 * Works for both local development and production deployment
 * 
 * Logic:
 * - If running on localhost: uses http://localhost:3000 (development)
 * - If running on production: uses the same origin as the page (HTTPS)
 */
function getSignalingServerUrl() {
    // Get the current page URL
    const currentUrl = window.location;
    
    // If running on localhost, use the development server
    if (currentUrl.hostname === 'localhost' || currentUrl.hostname === '127.0.0.1') {
        return 'http://localhost:3000';
    }
    
    // In production, use the same origin (same domain and protocol)
    // This works when frontend and backend are served from the same server
    // The server.js already serves static files, so this will work
    return `${currentUrl.protocol}//${currentUrl.host}`;
}

const SIGNALING_SERVER_URL = getSignalingServerUrl();

/**
 * WebRTC Configuration
 * STUN servers help establish peer-to-peer connections through NATs/firewalls
 */
// Default (safe) ICE config in case server config fetch fails.
// NOTE: STUN-only often works on same LAN but fails across NATs. TURN is frequently required.
const DEFAULT_RTC_CONFIGURATION = {
    iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
    ],
    iceCandidatePoolSize: 4
};

async function loadRtcConfiguration() {
    if (meetingState.rtcConfiguration) return meetingState.rtcConfiguration;

    try {
        const res = await fetch('/rtc-config', { cache: 'no-store' });
        if (!res.ok) throw new Error(`rtc-config http ${res.status}`);
        const cfg = await res.json();
        if (!cfg || !Array.isArray(cfg.iceServers) || cfg.iceServers.length === 0) {
            throw new Error('rtc-config missing iceServers');
        }
        meetingState.rtcConfiguration = cfg;
        rtcLog('Loaded RTC config from server', cfg);
        return cfg;
    } catch (e) {
        meetingState.rtcConfiguration = DEFAULT_RTC_CONFIGURATION;
        rtcLog('Failed to load /rtc-config; using DEFAULT_RTC_CONFIGURATION', String(e));
        return meetingState.rtcConfiguration;
    }
}

/**
 * Initializes Socket.IO connection to signaling server
 * Sets up event listeners for WebRTC signaling messages
 */
function initializeSignaling() {
    // Check if Socket.IO is available
    if (typeof io === 'undefined') {
        console.error('Socket.IO library not loaded. Please include Socket.IO script in HTML.');
        showFeedback('Signaling server connection failed. Please refresh the page.', 'error');
        return;
    }

    // Connect to signaling server
    meetingState.socket = io(SIGNALING_SERVER_URL, {
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000
    });

    // Connection successful
    meetingState.socket.on('connect', () => {
        sigLog('Connected', { id: meetingState.socket.id, url: SIGNALING_SERVER_URL });
        meetingState.isConnected = true;
        showFeedback('Connected to meeting server', 'success');

        // Join the meeting room
        if (meetingState.meetingId) {
            joinMeetingRoom();
        }
    });

    // Connection lost
    meetingState.socket.on('disconnect', () => {
        sigLog('Disconnected');
        meetingState.isConnected = false;
        showFeedback('Connection lost. Reconnecting...', 'error');
    });

    // Connection error
    meetingState.socket.on('connect_error', (error) => {
        sigLog('connect_error', error?.message || error);
        showFeedback('Cannot connect to server. Make sure the server is running.', 'error');
    });

    // Server error messages
    meetingState.socket.on('error', (data) => {
        sigLog('server_error', data);
        showFeedback(`Server error: ${data.message}`, 'error');
    });

    // ============================================
    // Signaling Event Handlers
    // ============================================

    /**
     * Event: 'joined-meeting'
     * Received when successfully joined a meeting room
     * Contains list of other participants already in the room
     */
    meetingState.socket.on('joined-meeting', (data) => {
        sigLog('joined-meeting', data);
        console.log(`Found ${data.otherParticipants.length} existing participant(s) in the room`);

        // If someone is already presenting, show the presenter label immediately.
        if (data.activeScreenSharer) {
            setPresenter(data.activeScreenSharer);
        } else {
            setPresenter(null);
        }

        // Create peer connections for ALL existing participants
        // Since we're the new joiner, WE will initiate offers to all existing participants
        // Each connection will get its own offer/answer exchange
        if (data.otherParticipants.length > 0) {
            showFeedback(`Connecting to ${data.otherParticipants.length} participant(s)...`, 'info');
            
            data.otherParticipants.forEach((participant, index) => {
                // Small delay between connections to avoid overwhelming the system
                setTimeout(() => {
                    // We're the new joiner, so we initiate offers (shouldInitiateOffer = true)
                    createPeerConnection(participant.socketId, participant.participantName, true);
                }, index * 100); // 100ms delay between each connection
            });
        } else {
            console.log('You are the first participant in this meeting');
            showFeedback('Waiting for others to join...', 'info');
        }
        
        // Update participant count
        updateParticipantCount();
    });

    /**
     * Event: 'user-joined'
     * Received when another user joins the meeting
     * 
     * IMPORTANT: When a new user joins, they will create peer connections for all existing
     * participants and initiate offers. As an existing participant, we should NOT initiate
     * an offer - we should wait for the new joiner's offer and respond with an answer.
     * 
     * Flow:
     * 1. New user joins → receives 'joined-meeting' with existing participants
     * 2. New user creates peer connections for all existing participants → initiates offers
     * 3. Existing participants receive 'user-joined' → create peer connections (but don't initiate offers)
     * 4. Existing participants receive offers from new user → respond with answers
     */
    meetingState.socket.on('user-joined', (data) => {
        sigLog('user-joined', data);
        console.log(`Total participants now: ${data.participantCount}`);
        showFeedback(`${data.participantName} joined the meeting`, 'info');

        // Create peer connection for the new participant
        // IMPORTANT: Set shouldInitiateOffer to false because the new joiner will send us an offer
        // We'll wait for their offer and respond with an answer
        createPeerConnection(data.socketId, data.participantName, false);
        
        // Update participant count
        updateParticipantCount();
    });

    /**
     * Event: 'user-left'
     * Received when a user leaves the meeting
     * We need to clean up the peer connection and update UI
     */
    meetingState.socket.on('user-left', (data) => {
        sigLog('user-left', data);
        console.log(`Remaining participants: ${data.participantCount}`);
        showFeedback(`${data.participantName} left the meeting`, 'info');

        // Clean up peer connection
        closePeerConnection(data.socketId);
        
        // Update participant count
        updateParticipantCount();
    });

    // Screen share presence notifications
    meetingState.socket.on('screen-share-started', (data) => {
        sigLog('screen-share-started', data);
        setPresenter({ socketId: data.socketId, participantName: data.participantName });
        showFeedback(`${data.participantName} is presenting`, 'info');
    });

    meetingState.socket.on('screen-share-stopped', (data) => {
        sigLog('screen-share-stopped', data);
        // Clear presenter label only if the presenter stopped (or if we don't know who it was).
        if (!meetingState.activePresenter || meetingState.activePresenter.socketId === data.socketId) {
            setPresenter(null);
        }
    });

    /**
     * Event: 'offer'
     * Received when another peer sends us a WebRTC offer
     * We need to set it as remote description and create an answer
     * 
     * This can happen in two scenarios:
     * 1. We're an existing participant and a new user joined (they send us an offer)
     * 2. We just joined and an existing participant sent us an offer (shouldn't happen with our logic, but handle it)
     */
    meetingState.socket.on('offer', async (data) => {
        const { offer, senderSocketId } = data;
        sigLog('offer:in', { senderSocketId, type: offer?.type });

        try {
            // Get or create peer connection
            let peerConnection = meetingState.peerConnections.get(senderSocketId);
            if (!peerConnection) {
                // This can happen if we receive an offer before the 'user-joined' event
                // Create the connection but don't initiate an offer (we already received theirs)
                console.warn('Received offer from unknown participant, creating connection');
                peerConnection = createPeerConnection(senderSocketId, 'Participant', false);
            }

            // Set the remote description (the offer)
            await peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
            await drainBufferedIceCandidates(senderSocketId, peerConnection);

            // Create and send answer
            const answer = await peerConnection.createAnswer();
            await peerConnection.setLocalDescription(answer);

            // Send answer back to the sender
            meetingState.socket.emit('answer', {
                targetSocketId: senderSocketId,
                answer: answer
            });

            sigLog('answer:out', { targetSocketId: senderSocketId, type: answer?.type });
        } catch (error) {
            console.error('Error handling offer:', error);
            showFeedback('Error establishing connection', 'error');
        }
    });

    /**
     * Event: 'answer'
     * Received when another peer responds to our offer with an answer
     * We need to set it as remote description
     */
    meetingState.socket.on('answer', async (data) => {
        const { answer, senderSocketId } = data;
        sigLog('answer:in', { senderSocketId, type: answer?.type });

        try {
            const peerConnection = meetingState.peerConnections.get(senderSocketId);
            if (!peerConnection) {
                console.error('Received answer from unknown participant');
                return;
            }

            // Set the remote description (the answer)
            await peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
            await drainBufferedIceCandidates(senderSocketId, peerConnection);
            console.log('Remote description set for:', senderSocketId);
        } catch (error) {
            console.error('Error handling answer:', error);
            showFeedback('Error establishing connection', 'error');
        }
    });

    /**
     * Event: 'ice-candidate'
     * Received when another peer sends us an ICE candidate
     * ICE candidates are used to establish the peer-to-peer connection
     */
    meetingState.socket.on('ice-candidate', async (data) => {
        const { candidate, senderSocketId } = data;
        sigLog('ice-candidate:in', { senderSocketId, c: summarizeCandidate(candidate) });

        try {
            const peerConnection = meetingState.peerConnections.get(senderSocketId);
            if (!peerConnection) {
                console.error('Received ICE candidate from unknown participant');
                return;
            }

            // Buffer ICE candidates until remote description is set.
            if (!candidate) return;

            if (!peerConnection.remoteDescription) {
                bufferIceCandidate(senderSocketId, candidate);
                return;
            }

            await peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
            rtcLog('ICE candidate added', { from: senderSocketId, c: summarizeCandidate(candidate) });
        } catch (error) {
            console.error('Error handling ICE candidate:', error);
        }
    });
}

function bufferIceCandidate(socketId, candidate) {
    const list = meetingState.pendingIceCandidates.get(socketId) || [];
    list.push(candidate);
    meetingState.pendingIceCandidates.set(socketId, list);
    rtcLog('Buffered ICE candidate (remoteDescription not set yet)', { from: socketId, buffered: list.length });
}

async function drainBufferedIceCandidates(socketId, peerConnection) {
    const list = meetingState.pendingIceCandidates.get(socketId);
    if (!list || list.length === 0) return;

    meetingState.pendingIceCandidates.delete(socketId);
    rtcLog('Draining buffered ICE candidates', { from: socketId, count: list.length });

    for (const c of list) {
        try {
            await peerConnection.addIceCandidate(new RTCIceCandidate(c));
        } catch (e) {
            rtcLog('Failed to add buffered ICE candidate', { from: socketId, err: String(e) });
        }
    }
}

/**
 * Joins the meeting room via signaling server
 */
function joinMeetingRoom() {
    if (!meetingState.socket || !meetingState.isConnected) {
        console.warn('Cannot join meeting: not connected to signaling server');
        return;
    }

    if (!meetingState.meetingId) {
        console.warn('Cannot join meeting: no meeting ID');
        return;
    }

    console.log('Joining meeting room:', meetingState.meetingId);
    meetingState.socket.emit('join-meeting', {
        meetingId: meetingState.meetingId,
        participantName: 'User' // You can customize this
    });
}

/**
 * Creates a new RTCPeerConnection for a remote participant
 * Sets up event handlers and optionally initiates offer/answer exchange
 * 
 * MULTI-USER CONNECTION STRATEGY:
 * - When you join a meeting with existing participants: YOU initiate offers (you're the new joiner)
 * - When a new participant joins while you're already in: THEY initiate offers (they're the new joiner)
 * - This prevents race conditions where both sides try to create offers simultaneously
 * 
 * @param {string} socketId - Socket ID of the remote participant
 * @param {string} participantName - Display name of the participant
 * @param {boolean} shouldInitiateOffer - Whether to initiate the offer (true for new joiners, false when waiting for offer)
 * @returns {RTCPeerConnection} The created peer connection
 */
function createPeerConnection(socketId, participantName, shouldInitiateOffer = true) {
    // Check if peer connection already exists
    if (meetingState.peerConnections.has(socketId)) {
        console.warn('Peer connection already exists for:', socketId);
        return meetingState.peerConnections.get(socketId);
    }

    console.log('Creating peer connection for:', socketId, participantName);
    console.log('Will initiate offer:', shouldInitiateOffer);

    // Create RTCPeerConnection with configuration (supports TURN via server config)
    if (!meetingState.rtcConfiguration) {
        meetingState.rtcConfiguration = DEFAULT_RTC_CONFIGURATION;
    }
    const peerConnection = new RTCPeerConnection(meetingState.rtcConfiguration);

    // ============================================
    // Peer Connection Event Handlers
    // ============================================

    /**
     * Event: 'icecandidate'
     * Fired when an ICE candidate is found
     * We need to send it to the remote peer via signaling server
     */
    peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
            // Send ICE candidate to remote peer
            meetingState.socket.emit('ice-candidate', {
                targetSocketId: socketId,
                candidate: event.candidate
            });
            sigLog('ice-candidate:out', { targetSocketId: socketId, c: summarizeCandidate(event.candidate) });
        } else {
            // null candidate means ICE gathering is complete
            rtcLog('ICE gathering complete', { peer: socketId });
        }
    };

    peerConnection.onicegatheringstatechange = () => {
        rtcLog('iceGatheringState', { peer: socketId, state: peerConnection.iceGatheringState });
    };

    peerConnection.onsignalingstatechange = () => {
        rtcLog('signalingState', { peer: socketId, state: peerConnection.signalingState });
    };

    /**
     * Event: 'track'
     * Fired when a remote stream track is received
     * This is how we receive the remote video/audio stream
     * 
     * MULTI-USER NOTE: This event can fire multiple times for the same peer connection
     * if the remote user has multiple tracks (e.g., video and audio are separate tracks).
     * We handle this by checking if we already have a stream attached.
     */
    peerConnection.ontrack = (event) => {
        console.log('Received remote track from:', socketId);
        console.log('Track kind:', event.track.kind);
        console.log('Track ID:', event.track.id);

        // Get the remote stream
        // event.streams[0] contains the MediaStream with all tracks from this peer
        const remoteStream = event.streams[0];
        
        if (remoteStream) {
            // Attach the remote stream to the video element
            // This will display the remote participant's video/audio
            attachVideoStream(remoteStream, socketId);
            
            // Only show success message once per connection (not for each track)
            const videoElement = videoGrid.querySelector(`video[data-participant-id="${socketId}"]`);
            if (videoElement && !videoElement.classList.contains('active')) {
                showFeedback(`Connected to ${participantName}`, 'success');
            }
        } else {
            console.warn('Received track event but no stream available');
        }
    };

    /**
     * Event: 'connectionstatechange'
     * Fired when the connection state changes
     * Useful for debugging connection issues and handling failures
     * 
     * Connection states:
     * - 'new': Connection is being established
     * - 'connecting': Connection is in progress
     * - 'connected': Connection is established
     * - 'disconnected': Connection lost but may recover
     * - 'failed': Connection failed permanently
     * - 'closed': Connection is closed
     */
    peerConnection.onconnectionstatechange = () => {
        const state = peerConnection.connectionState;
        rtcLog('connectionState', { peer: socketId, name: participantName, state });

        if (state === 'connected') {
            console.log(`Successfully connected to ${participantName}`);
            // Update UI to show connection is active
            const container = videoGrid.querySelector(`[data-participant-id="${socketId}"]`);
            if (container) {
                const statusIndicator = container.querySelector('.video-status');
                if (statusIndicator) {
                    statusIndicator.style.color = '#27ae60'; // Green for connected
                }
            }
        } else if (state === 'failed') {
            console.error(`Connection failed for ${participantName} (${socketId})`);
            showFeedback(`Connection failed with ${participantName}`, 'error');
            // Try to restart ICE connection (requires renegotiation by the offerer in most cases).
            try {
                peerConnection.restartIce();
                rtcLog('restartIce() called', { peer: socketId });
                // If we were the offerer for this peer, trigger an ICE-restart offer.
                if (shouldInitiateOffer && peerConnection.signalingState === 'stable') {
                    rtcLog('Attempting ICE-restart renegotiation (offerer)', { peer: socketId });
                    initiateOffer(socketId, peerConnection, { iceRestart: true });
                }
            } catch (error) {
                console.error('Error restarting ICE:', error);
                // If restart fails, close the connection
                closePeerConnection(socketId);
            }
        } else if (state === 'disconnected') {
            console.warn(`Connection disconnected for ${participantName} (${socketId})`);
            // Update UI to show connection is lost
            const container = videoGrid.querySelector(`[data-participant-id="${socketId}"]`);
            if (container) {
                const statusIndicator = container.querySelector('.video-status');
                if (statusIndicator) {
                    statusIndicator.style.color = '#f39c12'; // Orange for disconnected
                }
            }
        } else if (state === 'closed') {
            console.log(`Connection closed for ${participantName} (${socketId})`);
            // Connection is already closed, just clean up UI
            closePeerConnection(socketId);
        }
    };

    /**
     * Event: 'iceconnectionstatechange'
     * Fired when ICE connection state changes
     * 
     * ICE states:
     * - 'new': ICE agent is gathering candidates
     * - 'checking': ICE agent is checking candidates
     * - 'connected': ICE connection established
     * - 'completed': ICE connection completed (all candidates checked)
     * - 'failed': ICE connection failed
     * - 'disconnected': ICE connection lost
     * - 'closed': ICE connection closed
     */
    peerConnection.oniceconnectionstatechange = () => {
        const state = peerConnection.iceConnectionState;
        rtcLog('iceConnectionState', { peer: socketId, name: participantName, state });

        if (state === 'failed') {
            console.error('ICE connection failed for:', socketId);
            showFeedback(`Connection issue with ${participantName}. Attempting to reconnect...`, 'error');
            // Try to restart ICE connection
            try {
                peerConnection.restartIce();
                console.log('ICE restart initiated for:', socketId);
            } catch (error) {
                console.error('Error restarting ICE:', error);
            }
        } else if (state === 'connected' || state === 'completed') {
            console.log(`ICE connection established with ${participantName}`);
        } else if (state === 'disconnected') {
            console.warn(`ICE connection disconnected for ${participantName}`);
        }
    };

    // Add local stream tracks to peer connection
    // This sends our video/audio to the remote peer
    if (meetingState.localStream) {
        meetingState.localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, meetingState.localStream);
            console.log('Added local track to peer connection:', track.kind);
        });
    } else {
        console.warn('No local stream available when creating peer connection');
        // If local stream becomes available later, we'll add tracks via addLocalStreamToAllPeers()
    }

    // If we're currently screen sharing, immediately swap the video sender to the screen track
    // for THIS newly-created peer connection. This is the key to "join-in-progress during active share"
    // without renegotiation.
    if (meetingState.isScreenSharing && meetingState.screenStream) {
        const screenTrack = meetingState.screenStream.getVideoTracks()[0];
        if (screenTrack) {
            // Run async, but don't block creating the connection.
            setTimeout(() => {
                try {
                    const sender = peerConnection.getSenders().find(s => s.track && s.track.kind === 'video');
                    if (sender) {
                        sender.replaceTrack(screenTrack)
                            .then(() => rtcLog('Applied screen track to new peer connection', { peer: socketId }))
                            .catch(err => rtcLog('Failed to apply screen track to new peer connection', { peer: socketId, err: String(err) }));
                    } else {
                        rtcLog('New peer connection has no video sender to replace for screen share', { peer: socketId });
                    }
                } catch (e) {
                    rtcLog('Error applying screen track to new peer connection', { peer: socketId, err: String(e) });
                }
            }, 0);
        }
    }

    // Store the peer connection
    meetingState.peerConnections.set(socketId, peerConnection);

    // Add participant to UI (creates video container)
    addRemoteParticipant(socketId, participantName);

    // Update participant count display
    updateParticipantCount();

    // Only initiate offer if we're the one joining (new joiner)
    // If we're an existing participant and someone new joined, we wait for their offer
    if (shouldInitiateOffer) {
        initiateOffer(socketId, peerConnection);
    } else {
        console.log('Waiting for offer from:', socketId);
    }

    return peerConnection;
}

/**
 * Initiates WebRTC offer/answer exchange
 * Creates an offer and sends it to the remote peer
 * 
 * @param {string} socketId - Socket ID of the remote participant
 * @param {RTCPeerConnection} peerConnection - The peer connection object
 */
async function initiateOffer(socketId, peerConnection, options = {}) {
    try {
        rtcLog('Creating offer', { peer: socketId, options });

        // Create offer
        const offer = await peerConnection.createOffer({
            offerToReceiveAudio: true,
            offerToReceiveVideo: true,
            ...(options.iceRestart ? { iceRestart: true } : {})
        });

        // Set local description (the offer)
        await peerConnection.setLocalDescription(offer);

        // Send offer to remote peer via signaling server
        meetingState.socket.emit('offer', {
            targetSocketId: socketId,
            offer: offer
        });

        sigLog('offer:out', { targetSocketId: socketId, type: offer?.type, iceRestart: !!options.iceRestart });
    } catch (error) {
        console.error('Error creating offer:', error);
        showFeedback('Error initiating connection', 'error');
    }
}

/**
 * Closes and removes a peer connection
 * Cleans up resources when a participant leaves
 * 
 * MULTI-USER CLEANUP:
 * - Properly closes WebRTC connection to free resources
 * - Removes video element from UI
 * - Updates participant count
 * - Video grid automatically adjusts layout
 * 
 * @param {string} socketId - Socket ID of the participant
 */
function closePeerConnection(socketId) {
    const peerConnection = meetingState.peerConnections.get(socketId);
    
    if (peerConnection) {
        // Stop all tracks in the remote stream before closing
        // This ensures proper cleanup
        const remoteStream = peerConnection.getReceivers()
            .map(receiver => receiver.track)
            .filter(track => track !== null);
        
        remoteStream.forEach(track => {
            track.stop();
            console.log('Stopped remote track:', track.kind, track.id);
        });
        
        // Close the peer connection
        peerConnection.close();
        console.log('Closed peer connection for:', socketId);
        
        // Remove from map
        meetingState.peerConnections.delete(socketId);
    } else {
        console.warn('Attempted to close non-existent peer connection:', socketId);
    }

    // Remove participant from UI
    // This will remove the video container and update the grid layout
    removeRemoteParticipant(socketId);
    
    // Update participant count display
    updateParticipantCount();
}

/**
 * Closes all peer connections
 * Called when leaving the meeting
 */
function closeAllPeerConnections() {
    console.log('Closing all peer connections');
    const participantCount = meetingState.peerConnections.size;
    
    meetingState.peerConnections.forEach((peerConnection, socketId) => {
        peerConnection.close();
        removeRemoteParticipant(socketId);
    });
    meetingState.peerConnections.clear();
    
    console.log(`Closed ${participantCount} peer connection(s)`);
    updateParticipantCount();
}

/**
 * Adds local stream tracks to all existing peer connections
 * Useful when local stream becomes available after peer connections are created
 */
function addLocalStreamToAllPeers() {
    if (!meetingState.localStream) {
        console.warn('Cannot add local stream: no local stream available');
        return;
    }

    console.log('Adding local stream to all peer connections');
    meetingState.peerConnections.forEach((peerConnection, socketId) => {
        // Check if tracks are already added
        const existingTracks = peerConnection.getSenders().map(sender => sender.track);
        const localTracks = meetingState.localStream.getTracks();
        
        localTracks.forEach(track => {
            // Only add if not already added
            if (!existingTracks.includes(track)) {
                peerConnection.addTrack(track, meetingState.localStream);
                console.log(`Added local ${track.kind} track to peer: ${socketId}`);
            }
        });
    });
}

/**
 * Updates the participant count display
 * Shows how many participants are currently in the meeting
 * 
 * MULTI-USER UI UPDATE:
 * - Updates the status text in the header
 * - The video grid CSS automatically adjusts layout based on number of containers
 * - Each participant (including local) gets their own video container
 */
function updateParticipantCount() {
    const totalParticipants = meetingState.peerConnections.size + 1; // +1 for local user
    const remoteCount = meetingState.peerConnections.size;
    
    console.log(`Total participants in meeting: ${totalParticipants} (${remoteCount} remote)`);
    console.log(`Active peer connections: ${meetingState.peerConnections.size}`);
    
    // Update status text in header
    const statusText = document.querySelector('.status-text');
    if (statusText) {
        if (totalParticipants === 1) {
            statusText.textContent = 'In Meeting (Just you)';
        } else if (totalParticipants === 2) {
            statusText.textContent = 'In Meeting (2 participants)';
        } else {
            statusText.textContent = `In Meeting (${totalParticipants} participants)`;
        }
    }
    
    // Log current participants for debugging
    if (remoteCount > 0) {
        const participantIds = Array.from(meetingState.peerConnections.keys());
        console.log('Remote participants:', participantIds);
    }
}

/**
 * Disconnects from signaling server
 */
function disconnectSignaling() {
    if (meetingState.socket) {
        // Notify server that we're leaving
        meetingState.socket.emit('leave-meeting');
        
        // Disconnect socket
        meetingState.socket.disconnect();
        meetingState.socket = null;
        meetingState.isConnected = false;
        console.log('Disconnected from signaling server');
    }
}

// ============================================
// Screen Sharing (getDisplayMedia + replaceTrack)
// ============================================

/**
 * Replace the outgoing video track on ALL existing peer connections without renegotiation.
 * This keeps the call alive and just swaps the sender track.
 *
 * @param {MediaStreamTrack|null} newVideoTrack - The new video track to send (screen or camera)
 */
async function replaceOutgoingVideoTrackForAllPeers(newVideoTrack) {
    const tasks = [];

    meetingState.peerConnections.forEach((pc, socketId) => {
        const sender = pc.getSenders().find(s => s.track && s.track.kind === 'video');
        if (!sender) {
            // In this app, we normally already have a video sender (camera). If not, we'd need renegotiation.
            rtcLog('No video RTCRtpSender found (cannot replaceTrack without renegotiation)', { peer: socketId });
            return;
        }

        tasks.push(
            sender.replaceTrack(newVideoTrack)
                .then(() => rtcLog('Replaced outgoing video track', { peer: socketId, trackLabel: newVideoTrack?.label || null }))
                .catch(err => rtcLog('replaceTrack failed', { peer: socketId, err: String(err) }))
        );
    });

    await Promise.all(tasks);
}

/**
 * Starts screen sharing:
 * - Calls getDisplayMedia()
 * - Swaps outgoing video track using replaceTrack()
 * - Updates local preview to show the shared screen
 */
async function startScreenShare() {
    if (meetingState.isScreenSharing) return;

    // Ensure we have camera/mic first (also ensures a video sender exists to replace).
    if (!meetingState.localStream) {
        try {
            await startLocalMedia();
        } catch (e) {
            // If user hasn't granted permissions yet, startLocalMedia will show the Enable button.
            showFeedback('Enable camera & mic first, then try screen sharing', 'error');
            return;
        }
    }

    // Store the current camera track so we can restore it later.
    meetingState.cameraVideoTrack = meetingState.localStream?.getVideoTracks?.()[0] || meetingState.cameraVideoTrack;

    let screenStream;
    try {
        // System audio is browser/OS dependent; we request it, but it may be ignored.
        screenStream = await navigator.mediaDevices.getDisplayMedia({
            video: true,
            audio: true
        });
    } catch (err) {
        // User cancelled the picker or browser blocked it.
        rtcLog('getDisplayMedia failed/cancelled', err?.name || err, err?.message || err);
        showFeedback('Screen share cancelled', 'info');
        return;
    }

    const screenVideoTrack = screenStream.getVideoTracks()[0];
    if (!screenVideoTrack) {
        showFeedback('No screen video track available', 'error');
        // Cleanup
        screenStream.getTracks().forEach(t => t.stop());
        return;
    }

    meetingState.isScreenSharing = true;
    meetingState.screenStream = screenStream;

    // If user clicks "Stop sharing" in the browser UI, the track ends.
    screenVideoTrack.onended = () => {
        rtcLog('Screen track ended (browser stop sharing)', { label: screenVideoTrack.label });
        stopScreenShare();
    };

    // Swap outgoing video track for every peer.
    await replaceOutgoingVideoTrackForAllPeers(screenVideoTrack);

    // Show the shared screen locally (preview).
    attachVideoStream(screenStream, null);

    // Button state
    if (shareScreenBtn) shareScreenBtn.style.display = 'none';
    if (stopShareBtn) stopShareBtn.style.display = 'inline-flex';

    // Notify the room that we are presenting (for "Presenter: <name>" UI)
    if (meetingState.socket && meetingState.isConnected) {
        meetingState.socket.emit('screen-share-start');
        sigLog('screen-share-start:out');
    }

    showFeedback('Screen sharing started', 'success');
}

/**
 * Stops screen sharing and restores the camera video track:
 * - Stops screen tracks
 * - replaceTrack() back to the camera track
 * - Restores local preview to camera
 */
async function stopScreenShare() {
    if (!meetingState.isScreenSharing) return;

    const screenStream = meetingState.screenStream;
    meetingState.isScreenSharing = false;
    meetingState.screenStream = null;

    // Stop the screen capture tracks (releases "sharing" indicator)
    if (screenStream) {
        screenStream.getTracks().forEach(t => t.stop());
    }

    // Ensure we have a camera track to restore.
    if (!meetingState.localStream) {
        try {
            await startLocalMedia();
        } catch (e) {
            showFeedback('Stopped sharing. Camera is not available (permissions?)', 'error');
            if (shareScreenBtn) shareScreenBtn.style.display = 'inline-flex';
            if (stopShareBtn) stopShareBtn.style.display = 'none';
            return;
        }
    }

    const cameraTrack = meetingState.localStream.getVideoTracks()[0] || meetingState.cameraVideoTrack;
    if (!cameraTrack) {
        showFeedback('Stopped sharing. No camera video track to restore.', 'error');
        if (shareScreenBtn) shareScreenBtn.style.display = 'inline-flex';
        if (stopShareBtn) stopShareBtn.style.display = 'none';
        return;
    }

    await replaceOutgoingVideoTrackForAllPeers(cameraTrack);

    // Restore local preview to camera stream
    attachVideoStream(meetingState.localStream, null);

    // Button state
    if (shareScreenBtn) shareScreenBtn.style.display = 'inline-flex';
    if (stopShareBtn) stopShareBtn.style.display = 'none';

    // Notify the room that we stopped presenting
    if (meetingState.socket && meetingState.isConnected) {
        meetingState.socket.emit('screen-share-stop');
        sigLog('screen-share-stop:out');
    }

    showFeedback('Screen sharing stopped', 'info');
}

// ============================================
// Event Listeners
// ============================================

// Copy Meeting ID button
copyMeetingIdBtn.addEventListener('click', copyMeetingId);

// Leave Meeting button
leaveMeetingBtn.addEventListener('click', handleLeaveMeeting);

// User gesture fallback for media permissions
if (enableMediaBtn) {
    enableMediaBtn.addEventListener('click', async () => {
        enableMediaBtn.disabled = true;
        enableMediaBtn.textContent = 'Enabling...';
        try {
            await startLocalMedia();
            enableMediaBtn.style.display = 'none';
            meetingState.waitingForUserGestureForMedia = false;
        } catch (e) {
            enableMediaBtn.disabled = false;
            enableMediaBtn.textContent = 'Enable camera & mic';
        }
    });
}

// Screen sharing buttons
if (shareScreenBtn) {
    shareScreenBtn.addEventListener('click', () => {
        startScreenShare();
    });
}

if (stopShareBtn) {
    stopShareBtn.addEventListener('click', () => {
        stopScreenShare();
    });
}

// Mic / Camera control buttons
if (toggleMicBtn) {
    toggleMicBtn.addEventListener('click', () => {
        meetingState.isMicMuted = !meetingState.isMicMuted;
        // When muted we disable the audio track
        toggleLocalAudio(!meetingState.isMicMuted);
        updateMediaControlButtons();
    });
}

if (toggleCameraBtn) {
    toggleCameraBtn.addEventListener('click', () => {
        meetingState.isCameraOff = !meetingState.isCameraOff;
        // When camera is "off" we disable the video track
        toggleLocalVideo(!meetingState.isCameraOff);
        updateMediaControlButtons();
    });
}

// ============================================
// Initialization
// ============================================

/**
 * Initializes the meeting page
 * Sets up UI state, requests camera/microphone access, and connects to signaling server
 */
async function initializeMeeting() {
    // Initialize meeting ID display
    initializeMeetingId();

    // Log initialization
    console.log('Meeting page initialized');
    console.log('Meeting ID:', meetingState.meetingId || 'Not set');

    // Ensure RTC config is loaded early (TURN support via env vars on Railway)
    await loadRtcConfiguration();

    // Initialize signaling server connection
    initializeSignaling();

    // Request camera and microphone access
    // We try on load, but if the browser requires a user gesture, we fall back to the button.
    try {
        await startLocalMedia();
    } catch (error) {
        // Error is already handled in handleMediaError
        // User can still use the meeting page, just without local video/audio
        console.warn('Could not start local media:', error);
    }

    // Note: Joining the meeting room happens automatically when socket connects
    // See the 'connect' event handler in initializeSignaling()
}

// Run initialization when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeMeeting);
} else {
    initializeMeeting();
}

// ============================================
// WebRTC Integration Complete
// ============================================

// All WebRTC functionality is now implemented above.
// The system supports:
// - Peer-to-peer video/audio connections
// - Signaling via Socket.IO
// - Multiple participants
// - Automatic connection management
