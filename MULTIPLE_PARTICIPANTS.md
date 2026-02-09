# Multiple Participants Support

## Overview

The video conferencing system now fully supports multiple users (3+) joining the same meeting. Each participant establishes a peer-to-peer connection with every other participant, creating a mesh network topology.

## How Multiple Peer Connections Work

### Mesh Network Architecture

In a meeting with multiple participants, each user maintains a separate RTCPeerConnection with every other participant:

```
Meeting with 3 participants (A, B, C):

A ←→ B  (Peer Connection 1)
A ←→ C  (Peer Connection 2)
B ←→ C  (Peer Connection 3)

Total: 3 peer connections
```

For N participants, there are **N × (N-1) / 2** peer connections total.

### Connection Flow for Multiple Participants

#### Scenario: 3 Users Joining Sequentially

**Step 1: User A joins (First participant)**
- User A connects to signaling server
- Joins meeting room
- No other participants yet
- Status: Waiting for others

**Step 2: User B joins**
- User B connects and joins room
- Signaling server notifies User A: "User B joined"
- User A creates peer connection with User B
- User A initiates offer → User B responds with answer
- User B receives list: "User A is already here"
- User B creates peer connection with User A
- User B initiates offer → User A responds with answer
- **Result**: A ↔ B connected

**Step 3: User C joins**
- User C connects and joins room
- Signaling server notifies User A and User B: "User C joined"
- User A creates peer connection with User C → Offer/Answer exchange
- User B creates peer connection with User C → Offer/Answer exchange
- User C receives list: "User A and User B are already here"
- User C creates peer connections with both A and B → Offer/Answer exchanges
- **Result**: A ↔ B ↔ C all connected (mesh network)

### Code Flow

```javascript
// When joining a meeting with existing participants
socket.on('joined-meeting', (data) => {
    // data.otherParticipants = [{socketId: "...", participantName: "..."}, ...]
    
    // Create peer connection for EACH existing participant
    data.otherParticipants.forEach(participant => {
        createPeerConnection(participant.socketId, participant.participantName);
        // Each call creates a new RTCPeerConnection and initiates offer
    });
});

// When a new user joins
socket.on('user-joined', (data) => {
    // Create peer connection with the new participant
    createPeerConnection(data.socketId, data.participantName);
    // The new participant will also create connections with all existing participants
});
```

## Key Implementation Details

### 1. Multiple RTCPeerConnection Objects

Each participant maintains a Map of peer connections:

```javascript
meetingState.peerConnections = new Map();
// Key: socketId of remote participant
// Value: RTCPeerConnection object

// Example with 3 participants:
// peerConnections = {
//   "socket-id-B": RTCPeerConnection,
//   "socket-id-C": RTCPeerConnection
// }
```

### 2. Dynamic Video Container Creation

Each remote participant gets their own video container:

```javascript
function addRemoteParticipant(socketId, participantName) {
    // Creates a new video container element
    const container = createRemoteVideoContainer(socketId, participantName);
    videoGrid.appendChild(container);
    // Video grid CSS automatically adjusts layout
}
```

### 3. Stream Attachment

When a remote stream is received, it's attached to the corresponding video element:

```javascript
peerConnection.ontrack = (event) => {
    const remoteStream = event.streams[0];
    attachVideoStream(remoteStream, socketId);
    // Each stream goes to its own video element
};
```

### 4. Staggered Connection Creation

To avoid overwhelming the system, connections are created with small delays:

```javascript
data.otherParticipants.forEach((participant, index) => {
    setTimeout(() => {
        createPeerConnection(participant.socketId, participant.participantName);
    }, index * 100); // 100ms delay between each
});
```

### 5. Local Stream Distribution

When local stream becomes available, it's added to all peer connections:

```javascript
function addLocalStreamToAllPeers() {
    meetingState.peerConnections.forEach((peerConnection) => {
        localStream.getTracks().forEach(track => {
            peerConnection.addTrack(track, localStream);
        });
    });
}
```

## Video Grid Layout

The CSS automatically adjusts the grid layout based on the number of participants:

- **1 participant**: Full screen (just local video)
- **2 participants**: Side-by-side (local + 1 remote)
- **3-4 participants**: 2×2 grid
- **5+ participants**: 3-column grid with auto-rows

This is handled by CSS `:has()` selectors in `meeting.css`.

## Participant Management

### Adding Participants

```javascript
// When participant joins
addRemoteParticipant(socketId, participantName);
createPeerConnection(socketId, participantName);
updateParticipantCount();
```

### Removing Participants

```javascript
// When participant leaves
closePeerConnection(socketId);
removeRemoteParticipant(socketId);
updateParticipantCount();
```

### Participant Count Display

The status indicator shows the current number of participants:

```javascript
function updateParticipantCount() {
    const total = meetingState.peerConnections.size + 1; // +1 for local
    // Updates UI to show "In Meeting (3 participants)"
}
```

## Handling Edge Cases

### 1. Local Stream Not Ready

If peer connections are created before local stream is available:

```javascript
// When local stream becomes available later
if (meetingState.peerConnections.size > 0) {
    addLocalStreamToAllPeers();
}
```

### 2. Participant Leaves Unexpectedly

Handled by connection state monitoring:

```javascript
peerConnection.onconnectionstatechange = () => {
    if (state === 'failed' || state === 'closed') {
        closePeerConnection(socketId);
    }
};
```

### 3. Duplicate Connections

Prevented by checking if connection already exists:

```javascript
if (meetingState.peerConnections.has(socketId)) {
    console.warn('Peer connection already exists');
    return;
}
```

## Performance Considerations

### Bandwidth

With N participants, each user:
- **Sends**: 1 stream (to all others)
- **Receives**: N-1 streams (from all others)
- **Total bandwidth**: ~(N-1) × stream_bitrate per user

Example with 3 participants, 1 Mbps per stream:
- Each user sends: 1 Mbps
- Each user receives: 2 Mbps
- Total per user: 3 Mbps

### CPU Usage

- Video encoding: 1 stream per user (sending)
- Video decoding: N-1 streams per user (receiving)
- More participants = more CPU usage

### Memory

- Each RTCPeerConnection uses memory
- Each video element uses memory
- More participants = more memory usage

## Scalability Limits

### Current Implementation

- **Recommended**: 2-6 participants
- **Maximum**: ~10 participants (depends on device/network)
- **Limitations**: 
  - Mesh network (N×(N-1)/2 connections)
  - Bandwidth grows linearly
  - CPU usage increases with participants

### Future Improvements

For larger meetings, consider:
- **SFU (Selective Forwarding Unit)**: Server relays streams
- **MCU (Multipoint Control Unit)**: Server mixes streams
- **Simulcast**: Multiple quality streams
- **Adaptive bitrate**: Adjust quality based on network

## Testing Multiple Participants

### Test Scenario: 3 Participants

1. **Start server:**
   ```bash
   npm start
   ```

2. **Open 3 browser windows:**
   - Window 1: `http://localhost:3000/meeting.html?id=MULTI01`
   - Window 2: `http://localhost:3000/meeting.html?id=MULTI01`
   - Window 3: `http://localhost:3000/meeting.html?id=MULTI01`

3. **Expected behavior:**
   - Each window shows 1 local video + 2 remote videos
   - All participants can see and hear each other
   - Video grid adjusts to 2×2 layout

4. **Test leaving:**
   - Close Window 2
   - Window 1 and 3 should see "User left" notification
   - Video grid adjusts to side-by-side layout

### Test Scenario: 5+ Participants

1. Open 5 browser windows with same meeting ID
2. Each should show 1 local + 4 remote videos
3. Video grid adjusts to 3-column layout
4. Test that all can see/hear each other

## Debugging Multiple Participants

### Check Peer Connections

```javascript
// In browser console
console.log('Peer connections:', meetingState.peerConnections.size);
meetingState.peerConnections.forEach((pc, socketId) => {
    console.log(`Connection to ${socketId}:`, pc.connectionState);
});
```

### Check Video Elements

```javascript
// Count video containers
const containers = document.querySelectorAll('.video-container');
console.log('Video containers:', containers.length);
```

### Monitor Connection States

Watch browser console for:
- "Creating peer connection for: [socket-id]"
- "Offer sent to: [socket-id]"
- "Answer received from: [socket-id]"
- "Received remote track from: [socket-id]"

## Best Practices

1. **Limit Participants**: For best experience, keep meetings to 6 or fewer participants
2. **Network Quality**: Ensure good network connection for multiple streams
3. **Device Performance**: Use capable devices for encoding/decoding multiple streams
4. **Bandwidth**: Monitor bandwidth usage, especially on mobile networks
5. **Error Handling**: System gracefully handles participants leaving unexpectedly

## Summary

The system now fully supports multiple participants through:
- ✅ Individual peer connections for each participant pair
- ✅ Dynamic video container creation
- ✅ Automatic video grid layout adjustment
- ✅ Proper cleanup when participants leave
- ✅ Participant count tracking
- ✅ Robust error handling

Each participant maintains their own mesh of peer connections, enabling true peer-to-peer video conferencing with multiple users.
