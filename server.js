/**
 * WebRTC Signaling Server
 * 
 * This server handles WebRTC signaling between clients using Socket.IO.
 * It manages rooms, forwards signaling messages (offer, answer, ICE candidates),
 * and notifies participants when someone joins or leaves.
 * 
 * How it works:
 * 1. Clients connect via Socket.IO
 * 2. Clients join a room using a meeting ID
 * 3. Server forwards WebRTC signaling messages between room participants
 * 4. Server notifies all participants when someone joins/leaves
 */

const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

// ============================================
// Server Setup
// ============================================

const app = express();
const server = http.createServer(app);

// Get environment variables
const PORT = process.env.PORT || 3000;
const FRONTEND_URL = process.env.FRONTEND_URL || '*';
const NODE_ENV = process.env.NODE_ENV || 'development';

// Configure CORS for Socket.IO
// In production, you can restrict to specific frontend URL
const io = new Server(server, {
    cors: {
        origin: FRONTEND_URL === '*' ? true : FRONTEND_URL.split(','),
        methods: ["GET", "POST"],
        credentials: true
    }
});

// Serve static files (HTML, CSS, JS) from the current directory
// This allows the server to serve both frontend and backend
app.use(express.static(__dirname));

// Health check endpoint for deployment platforms
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============================================
// Room Management
// ============================================

/**
 * Room data structure:
 * {
 *   meetingId: string,
 *   participants: Map<socketId, participantInfo>
 * }
 */
const rooms = new Map();

/**
 * Gets or creates a room for a meeting ID
 * @param {string} meetingId - The meeting ID
 * @returns {Object} Room object
 */
function getOrCreateRoom(meetingId) {
    if (!rooms.has(meetingId)) {
        rooms.set(meetingId, {
            meetingId: meetingId,
            participants: new Map(),
            createdAt: new Date()
        });
        console.log(`Created new room: ${meetingId}`);
    }
    return rooms.get(meetingId);
}

/**
 * Gets a room by meeting ID
 * @param {string} meetingId - The meeting ID
 * @returns {Object|null} Room object or null if not found
 */
function getRoom(meetingId) {
    return rooms.get(meetingId) || null;
}

/**
 * Removes a room if it's empty
 * @param {string} meetingId - The meeting ID
 */
function cleanupRoom(meetingId) {
    const room = rooms.get(meetingId);
    if (room && room.participants.size === 0) {
        rooms.delete(meetingId);
        console.log(`Removed empty room: ${meetingId}`);
    }
}

/**
 * Validates meeting ID format
 * @param {string} meetingId - The meeting ID to validate
 * @returns {boolean} True if valid
 */
function isValidMeetingId(meetingId) {
    // Meeting ID should be 6 alphanumeric characters (matching frontend validation)
    return /^[A-Z0-9]{6}$/i.test(meetingId);
}

// ============================================
// Socket.IO Connection Handling
// ============================================

io.on('connection', (socket) => {
    console.log(`Client connected: ${socket.id}`);

    // Store the meeting ID for this socket connection
    let currentMeetingId = null;

    // ============================================
    // Join Meeting Room
    // ============================================

    /**
     * Event: 'join-meeting'
     * Client sends: { meetingId: string, participantName?: string }
     * Server responds: 'joined-meeting' event to the client
     * Server broadcasts: 'user-joined' event to other participants
     */
    socket.on('join-meeting', (data) => {
        const { meetingId, participantName } = data;

        // Validate meeting ID
        if (!meetingId || !isValidMeetingId(meetingId)) {
            socket.emit('error', {
                message: 'Invalid meeting ID format. Meeting ID must be 6 alphanumeric characters.'
            });
            return;
        }

        // Get or create the room
        const room = getOrCreateRoom(meetingId);
        
        // Store participant info
        const participantInfo = {
            socketId: socket.id,
            meetingId: meetingId,
            participantName: participantName || `User-${socket.id.substring(0, 6)}`,
            joinedAt: new Date()
        };

        // Add participant to room
        room.participants.set(socket.id, participantInfo);
        currentMeetingId = meetingId;

        // Join the Socket.IO room (for efficient broadcasting)
        socket.join(meetingId);

        console.log(`Socket ${socket.id} joined meeting ${meetingId} as ${participantInfo.participantName}`);

        // Get list of other participants in the room
        const otherParticipants = Array.from(room.participants.values())
            .filter(p => p.socketId !== socket.id)
            .map(p => ({
                socketId: p.socketId,
                participantName: p.participantName
            }));

        // Notify the joining client
        socket.emit('joined-meeting', {
            meetingId: meetingId,
            participantName: participantInfo.participantName,
            otherParticipants: otherParticipants,
            participantCount: room.participants.size
        });

        // Notify other participants that someone joined
        socket.to(meetingId).emit('user-joined', {
            socketId: socket.id,
            participantName: participantInfo.participantName,
            participantCount: room.participants.size
        });
    });

    // ============================================
    // WebRTC Signaling: Offer
    // ============================================

    /**
     * Event: 'offer'
     * Client sends: { targetSocketId: string, offer: RTCSessionDescriptionInit }
     * Server forwards: 'offer' event to target client
     * 
     * This is sent by the initiator of a WebRTC connection
     */
    socket.on('offer', (data) => {
        const { targetSocketId, offer } = data;

        if (!targetSocketId || !offer) {
            socket.emit('error', {
                message: 'Invalid offer data. Missing targetSocketId or offer.'
            });
            return;
        }

        // Forward the offer to the target participant
        io.to(targetSocketId).emit('offer', {
            offer: offer,
            senderSocketId: socket.id
        });

        console.log(`Offer forwarded from ${socket.id} to ${targetSocketId}`);
    });

    // ============================================
    // WebRTC Signaling: Answer
    // ============================================

    /**
     * Event: 'answer'
     * Client sends: { targetSocketId: string, answer: RTCSessionDescriptionInit }
     * Server forwards: 'answer' event to target client
     * 
     * This is sent in response to an offer
     */
    socket.on('answer', (data) => {
        const { targetSocketId, answer } = data;

        if (!targetSocketId || !answer) {
            socket.emit('error', {
                message: 'Invalid answer data. Missing targetSocketId or answer.'
            });
            return;
        }

        // Forward the answer to the target participant
        io.to(targetSocketId).emit('answer', {
            answer: answer,
            senderSocketId: socket.id
        });

        console.log(`Answer forwarded from ${socket.id} to ${targetSocketId}`);
    });

    // ============================================
    // WebRTC Signaling: ICE Candidate
    // ============================================

    /**
     * Event: 'ice-candidate'
     * Client sends: { targetSocketId: string, candidate: RTCIceCandidateInit }
     * Server forwards: 'ice-candidate' event to target client
     * 
     * ICE candidates are exchanged to establish the peer-to-peer connection
     * This event may be called multiple times as candidates are discovered
     */
    socket.on('ice-candidate', (data) => {
        const { targetSocketId, candidate } = data;

        if (!targetSocketId || !candidate) {
            socket.emit('error', {
                message: 'Invalid ICE candidate data. Missing targetSocketId or candidate.'
            });
            return;
        }

        // Forward the ICE candidate to the target participant
        io.to(targetSocketId).emit('ice-candidate', {
            candidate: candidate,
            senderSocketId: socket.id
        });

        // Note: We don't log every ICE candidate as there can be many
    });

    // ============================================
    // Leave Meeting
    // ============================================

    /**
     * Event: 'leave-meeting'
     * Client sends: (no data required)
     * Server broadcasts: 'user-left' event to other participants
     */
    socket.on('leave-meeting', () => {
        if (!currentMeetingId) {
            return;
        }

        const room = getRoom(currentMeetingId);
        if (!room) {
            return;
        }

        const participantInfo = room.participants.get(socket.id);
        
        // Remove participant from room
        room.participants.delete(socket.id);
        
        // Leave the Socket.IO room
        socket.leave(currentMeetingId);

        console.log(`Socket ${socket.id} left meeting ${currentMeetingId}`);

        // Notify other participants
        socket.to(currentMeetingId).emit('user-left', {
            socketId: socket.id,
            participantName: participantInfo?.participantName || 'Unknown',
            participantCount: room.participants.size
        });

        // Clean up empty rooms
        cleanupRoom(currentMeetingId);
        
        currentMeetingId = null;
    });

    // ============================================
    // Disconnect Handling
    // ============================================

    /**
     * Event: 'disconnect'
     * Automatically called when a client disconnects
     * Cleans up the participant and notifies others
     */
    socket.on('disconnect', () => {
        console.log(`Client disconnected: ${socket.id}`);

        if (!currentMeetingId) {
            return;
        }

        const room = getRoom(currentMeetingId);
        if (!room) {
            return;
        }

        const participantInfo = room.participants.get(socket.id);
        
        // Remove participant from room
        room.participants.delete(socket.id);

        // Notify other participants
        socket.to(currentMeetingId).emit('user-left', {
            socketId: socket.id,
            participantName: participantInfo?.participantName || 'Unknown',
            participantCount: room.participants.size
        });

        // Clean up empty rooms
        cleanupRoom(currentMeetingId);
    });

    // ============================================
    // Utility Events
    // ============================================

    /**
     * Event: 'get-room-info'
     * Client requests: { meetingId: string }
     * Server responds: 'room-info' event with participant count
     */
    socket.on('get-room-info', (data) => {
        const { meetingId } = data;

        if (!meetingId || !isValidMeetingId(meetingId)) {
            socket.emit('error', {
                message: 'Invalid meeting ID'
            });
            return;
        }

        const room = getRoom(meetingId);
        if (!room) {
            socket.emit('room-info', {
                meetingId: meetingId,
                participantCount: 0,
                exists: false
            });
            return;
        }

        socket.emit('room-info', {
            meetingId: meetingId,
            participantCount: room.participants.size,
            exists: true,
            participants: Array.from(room.participants.values()).map(p => ({
                socketId: p.socketId,
                participantName: p.participantName
            }))
        });
    });
});

// ============================================
// Server Startup
// ============================================

server.listen(PORT, '0.0.0.0', () => {
    console.log('========================================');
    console.log('WebRTC Signaling Server');
    console.log('========================================');
    console.log(`Environment: ${NODE_ENV}`);
    console.log(`Server running on port ${PORT}`);
    console.log(`CORS enabled for: ${FRONTEND_URL}`);
    console.log(`Socket.IO server ready for connections`);
    console.log('========================================');
});

// ============================================
// Graceful Shutdown
// ============================================

process.on('SIGTERM', () => {
    console.log('SIGTERM received, shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.log('\nSIGINT received, shutting down gracefully...');
    server.close(() => {
        console.log('Server closed');
        process.exit(0);
    });
});
