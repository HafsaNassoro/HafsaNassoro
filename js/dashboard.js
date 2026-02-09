/**
 * Video Conferencing Dashboard JavaScript
 * 
 * This file handles the UI interactions for the dashboard:
 * - Start Meeting button click handler
 * - Join Meeting form submission and validation
 * - Meeting ID input formatting
 * - Future extensibility hooks for WebRTC integration
 */

// ============================================
// DOM Element References
// ============================================

const startMeetingBtn = document.getElementById('startMeetingBtn');
const joinMeetingBtn = document.getElementById('joinMeetingBtn');
const meetingIdInput = document.getElementById('meetingIdInput');

// ============================================
// Utility Functions
// ============================================

/**
 * Generates a random meeting ID
 * Format: 6-digit alphanumeric code (e.g., "A3B9K2")
 * @returns {string} Random meeting ID
 */
function generateMeetingId() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Excludes ambiguous chars
    let meetingId = '';
    for (let i = 0; i < 6; i++) {
        meetingId += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return meetingId;
}

/**
 * Validates meeting ID format
 * @param {string} meetingId - The meeting ID to validate
 * @returns {boolean} True if valid, false otherwise
 */
function isValidMeetingId(meetingId) {
    // Meeting ID should be 6 alphanumeric characters
    const meetingIdRegex = /^[A-Z0-9]{6}$/i;
    return meetingIdRegex.test(meetingId.trim());
}

/**
 * Formats meeting ID input (uppercase, remove spaces)
 * @param {string} value - Input value
 * @returns {string} Formatted meeting ID
 */
function formatMeetingId(value) {
    return value.toUpperCase().replace(/\s+/g, '').replace(/[^A-Z0-9]/g, '');
}

/**
 * Shows a visual feedback message to the user
 * @param {string} message - Message to display
 * @param {string} type - Type of message: 'success', 'error', or 'info'
 */
function showFeedback(message, type = 'info') {
    // Create feedback element
    const feedback = document.createElement('div');
    feedback.className = `feedback feedback-${type}`;
    feedback.textContent = message;
    
    // Style the feedback element
    feedback.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 1rem 1.5rem;
        background: ${type === 'error' ? '#e74c3c' : type === 'success' ? '#27ae60' : '#3498db'};
        color: white;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 1000;
        animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(feedback);
    
    // Remove after 3 seconds
    setTimeout(() => {
        feedback.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => feedback.remove(), 300);
    }, 3000);
}

// ============================================
// Event Handlers
// ============================================

/**
 * Handles Start Meeting button click
 * Generates a new meeting ID and navigates to the meeting room
 */
function handleStartMeeting() {
    // Disable button to prevent multiple clicks
    startMeetingBtn.disabled = true;
    startMeetingBtn.textContent = 'Creating...';
    
    // Generate a new meeting ID
    const meetingId = generateMeetingId();
    
    // Log for debugging (remove in production)
    console.log('Starting new meeting with ID:', meetingId);
    
    // Show feedback
    showFeedback('Creating meeting room...', 'info');
    
    // Navigate to meeting page with meeting ID
    showFeedback('Redirecting to meeting...', 'info');
    
    // Navigate to meeting page with meeting ID as query parameter
    setTimeout(() => {
        window.location.href = `meeting.html?id=${meetingId}`;
    }, 500);
}

/**
 * Handles Join Meeting button click
 * Validates meeting ID and navigates to the meeting room
 */
function handleJoinMeeting() {
    const meetingId = meetingIdInput.value.trim();
    
    // Validate meeting ID
    if (!meetingId) {
        showFeedback('Please enter a meeting ID', 'error');
        meetingIdInput.focus();
        return;
    }
    
    if (!isValidMeetingId(meetingId)) {
        showFeedback('Invalid meeting ID format. Please enter a 6-character code.', 'error');
        meetingIdInput.focus();
        return;
    }
    
    // Disable button during processing
    joinMeetingBtn.disabled = true;
    joinMeetingBtn.textContent = 'Joining...';
    
    // Log for debugging
    console.log('Joining meeting with ID:', meetingId);
    
    // Show feedback
    showFeedback('Joining meeting...', 'info');
    
    // Navigate to meeting page with meeting ID
    showFeedback('Redirecting to meeting...', 'info');
    
    // Navigate to meeting page with meeting ID as query parameter
    setTimeout(() => {
        window.location.href = `meeting.html?id=${meetingId}`;
    }, 500);
}

/**
 * Handles meeting ID input changes
 * Formats the input in real-time
 */
function handleMeetingIdInput() {
    const formatted = formatMeetingId(meetingIdInput.value);
    meetingIdInput.value = formatted;
    
    // Visual feedback for valid/invalid input
    if (formatted.length === 6 && isValidMeetingId(formatted)) {
        meetingIdInput.style.borderColor = 'var(--secondary-color)';
    } else if (formatted.length > 0) {
        meetingIdInput.style.borderColor = '#e74c3c';
    } else {
        meetingIdInput.style.borderColor = 'var(--border-color)';
    }
}

/**
 * Handles Enter key press in meeting ID input
 * Submits the form when Enter is pressed
 */
function handleMeetingIdKeyPress(event) {
    if (event.key === 'Enter') {
        event.preventDefault();
        handleJoinMeeting();
    }
}

// ============================================
// Event Listeners
// ============================================

// Start Meeting button click
startMeetingBtn.addEventListener('click', handleStartMeeting);

// Join Meeting button click
joinMeetingBtn.addEventListener('click', handleJoinMeeting);

// Meeting ID input formatting (on input change)
meetingIdInput.addEventListener('input', handleMeetingIdInput);

// Meeting ID input Enter key press
meetingIdInput.addEventListener('keypress', handleMeetingIdKeyPress);

// ============================================
// Initialization
// ============================================

/**
 * Initialize dashboard when DOM is loaded
 */
function initDashboard() {
    // Focus on meeting ID input for better UX
    // (Can be removed if not desired)
    
    // Log initialization
    console.log('Dashboard initialized');
    
    // TODO: Add any initialization logic here
    // Example: Check for existing session, load user preferences, etc.
}

// Run initialization when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDashboard);
} else {
    initDashboard();
}

// ============================================
// Future Extension Points
// ============================================

/**
 * PLACEHOLDER: Function to load recorded videos
 * This will be implemented when backend is ready
 */
function loadRecordedVideos() {
    // TODO: Fetch recorded videos from backend API
    // Example:
    // fetch('/api/recordings')
    //     .then(response => response.json())
    //     .then(data => renderRecordings(data))
    //     .catch(error => console.error('Error loading recordings:', error));
}

/**
 * PLACEHOLDER: Function to render recorded videos
 * This will be implemented when backend is ready
 */
function renderRecordings(recordings) {
    // TODO: Render recordings list in the recordings section
    // This will replace the placeholder content
}
