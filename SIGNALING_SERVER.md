# WebRTC Signaling Server Documentation

## Overview

The signaling server is a Node.js application that uses Socket.IO to facilitate WebRTC peer-to-peer connections between clients. It acts as a message relay service, forwarding WebRTC signaling messages (offers, answers, ICE candidates) between participants in the same meeting room.

## How the Signaling Server Works

### Architecture

```
Client A                    Signaling Server                    Client B
   |                              |                                 |
   |--- join-meeting ------------>|                                 |
   |<-- joined-meeting -----------|                                 |
   |                              |                                 |
   |                              |<--- join-meeting --------------|
   |                              |---> joined-meeting ----------->|
   |                              |---> user-joined -------------->|
   |<-- user-joined --------------|                                 |
   |                              |                                 |
   |--- offer ------------------->|                                 |
   |                              |---> offer -------------------->|
   |                              |                                 |
   |                              |<--- answer --------------------|
   |<-- answer -------------------|                                 |
   |                              |                                 |
   |--- ice-candidate ----------->|                                 |
   |                              |---> ice-candidate ------------->|
   |                              |                                 |
   |                              |<--- ice-candidate --------------|
   |<-- ice-candidate ------------|                                 |
```

### Key Concepts

1. **Rooms**: Each meeting ID represents a room. Participants join rooms to communicate.
2. **Signaling**: The server forwards WebRTC signaling messages but doesn't process them.
3. **Peer-to-Peer**: Actual media (video/audio) flows directly between clients, not through the server.
4. **State Management**: Server tracks which participants are in which rooms.

## Message Flow Example

### Scenario: Two users joining a meeting

#### Step 1: User A joins meeting "ABC123"

```
Client A → Server: join-meeting { meetingId: "ABC123", participantName: "Alice" }
Server → Client A: joined-meeting { meetingId: "ABC123", otherParticipants: [], participantCount: 1 }
```

#### Step 2: User B joins the same meeting

```
Client B → Server: join-meeting { meetingId: "ABC123", participantName: "Bob" }
Server → Client B: joined-meeting { meetingId: "ABC123", otherParticipants: [{socketId: "...", participantName: "Alice"}], participantCount: 2 }
Server → Client A: user-joined { socketId: "...", participantName: "Bob", participantCount: 2 }
```

#### Step 3: User A initiates WebRTC connection

```
Client A → Server: offer { targetSocketId: "Bob's socketId", offer: {...} }
Server → Client B: offer { offer: {...}, senderSocketId: "Alice's socketId" }
```

#### Step 4: User B responds with answer

```
Client B → Server: answer { targetSocketId: "Alice's socketId", answer: {...} }
Server → Client A: answer { answer: {...}, senderSocketId: "Bob's socketId" }
```

#### Step 5: Exchange ICE candidates

```
Client A → Server: ice-candidate { targetSocketId: "Bob's socketId", candidate: {...} }
Server → Client B: ice-candidate { candidate: {...}, senderSocketId: "Alice's socketId" }

Client B → Server: ice-candidate { targetSocketId: "Alice's socketId", candidate: {...} }
Server → Client A: ice-candidate { candidate: {...}, senderSocketId: "Bob's socketId" }
```

#### Step 6: User A leaves

```
Client A → Server: leave-meeting
Server → Client B: user-left { socketId: "...", participantName: "Alice", participantCount: 1 }
```

## Socket.IO Events

### Client → Server Events

| Event | Data | Description |
|-------|------|-------------|
| `join-meeting` | `{ meetingId: string, participantName?: string }` | Join a meeting room |
| `offer` | `{ targetSocketId: string, offer: RTCSessionDescriptionInit }` | Send WebRTC offer |
| `answer` | `{ targetSocketId: string, answer: RTCSessionDescriptionInit }` | Send WebRTC answer |
| `ice-candidate` | `{ targetSocketId: string, candidate: RTCIceCandidateInit }` | Send ICE candidate |
| `leave-meeting` | (none) | Leave the current meeting |
| `get-room-info` | `{ meetingId: string }` | Get information about a room |

### Server → Client Events

| Event | Data | Description |
|-------|------|-------------|
| `joined-meeting` | `{ meetingId, participantName, otherParticipants, participantCount }` | Confirmation of joining |
| `user-joined` | `{ socketId, participantName, participantCount }` | Another user joined |
| `user-left` | `{ socketId, participantName, participantCount }` | A user left |
| `offer` | `{ offer, senderSocketId }` | Received WebRTC offer |
| `answer` | `{ answer, senderSocketId }` | Received WebRTC answer |
| `ice-candidate` | `{ candidate, senderSocketId }` | Received ICE candidate |
| `room-info` | `{ meetingId, participantCount, exists, participants }` | Room information |
| `error` | `{ message: string }` | Error occurred |

## Room Management

- **Room Creation**: Rooms are created automatically when the first participant joins
- **Room Cleanup**: Empty rooms are automatically deleted when the last participant leaves
- **Room Storage**: Rooms are stored in memory (Map data structure)
- **Participant Tracking**: Each room maintains a map of socket IDs to participant info

## Installation & Setup

### Prerequisites

- Node.js (v14 or higher)
- npm (comes with Node.js)

### Installation Steps

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the server:**
   ```bash
   npm start
   ```
   
   Or for development with auto-reload:
   ```bash
   npm run dev
   ```

3. **Server will start on:** `http://localhost:3000`

### Environment Variables

- `PORT` - Server port (default: 3000)

Example:
```bash
PORT=8080 npm start
```

## Integration with Frontend

### 1. Add Socket.IO Client Library

Add this to your HTML files (`index.html` and `meeting.html`):

```html
<script src="https://cdn.socket.io/4.6.1/socket.io.min.js"></script>
```

### 2. Connect to Server in meeting.js

```javascript
// Connect to signaling server
const socket = io('http://localhost:3000');

// Join meeting when page loads
socket.emit('join-meeting', {
    meetingId: meetingState.meetingId,
    participantName: 'Your Name'
});

// Listen for other participants joining
socket.on('user-joined', (data) => {
    console.log('User joined:', data.participantName);
    // Start WebRTC connection with new participant
});

// Listen for WebRTC signaling messages
socket.on('offer', (data) => {
    // Handle received offer
});

socket.on('answer', (data) => {
    // Handle received answer
});

socket.on('ice-candidate', (data) => {
    // Handle received ICE candidate
});
```

## Security Considerations

### Current Implementation (Development)

- CORS is set to allow all origins (`*`)
- No authentication required
- Rooms are stored in memory (lost on server restart)

### Production Recommendations

1. **CORS**: Restrict to your frontend domain
   ```javascript
   cors: {
       origin: "https://yourdomain.com"
   }
   ```

2. **Authentication**: Add user authentication (JWT tokens, session management)

3. **Rate Limiting**: Implement rate limiting to prevent abuse

4. **Room Validation**: Add additional validation for meeting IDs

5. **Persistence**: Use Redis or database for room storage if needed

6. **HTTPS**: Always use HTTPS in production

## Troubleshooting

### Common Issues

1. **"Cannot connect to server"**
   - Check if server is running
   - Verify port is not in use
   - Check firewall settings

2. **"Invalid meeting ID"**
   - Meeting ID must be exactly 6 alphanumeric characters
   - Check frontend validation matches server validation

3. **"Room not found"**
   - Room is created when first participant joins
   - Room is deleted when last participant leaves
   - Check if meeting ID is correct

### Debug Mode

Enable detailed logging by checking console output. The server logs:
- Client connections/disconnections
- Room creation/deletion
- Message forwarding
- Errors

## Testing

### Manual Testing

1. Start the server: `npm start`
2. Open two browser windows
3. Navigate both to `http://localhost:3000/meeting.html?id=TEST01`
4. Check browser console for Socket.IO connection logs
5. Verify messages are being forwarded between clients

### Testing Multiple Rooms

1. Open browser windows with different meeting IDs:
   - Window 1: `?id=ROOM01`
   - Window 2: `?id=ROOM01` (same room)
   - Window 3: `?id=ROOM02` (different room)
2. Verify participants in ROOM01 don't receive messages from ROOM02

## Next Steps

After setting up the signaling server:

1. **Frontend Integration**: Connect the meeting page to the signaling server
2. **WebRTC Implementation**: Implement RTCPeerConnection in the frontend
3. **Error Handling**: Add robust error handling for network issues
4. **UI Updates**: Show connection status, participant list, etc.

## API Reference

See `server.js` for complete implementation with detailed comments explaining each event handler and function.
