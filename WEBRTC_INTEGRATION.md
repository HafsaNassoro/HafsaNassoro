# WebRTC Peer-to-Peer Integration Guide

## Overview

This document explains how WebRTC peer-to-peer connections work in the video conferencing system, including the offer/answer exchange, ICE candidates, and media streaming.

## How WebRTC Peer Connection Works

### Architecture

```
┌─────────────┐                    ┌──────────────┐                    ┌─────────────┐
│   Client A  │                    │   Signaling  │                    │   Client B  │
│             │                    │    Server    │                    │             │
│ ┌─────────┐ │                    │  (Socket.IO) │                    │ ┌─────────┐ │
│ │Local    │ │                    │              │                    │ │Local    │ │
│ │Stream   │ │                    │              │                    │ │Stream   │ │
│ └────┬────┘ │                    │              │                    │ └────┬────┘ │
│      │      │                    │              │                    │      │      │
│ ┌────▼────┐ │                    │              │                    │ ┌────▼────┐ │
│ │RTCPeer  │ │                    │              │                    │ │RTCPeer  │ │
│ │Connection│ │                    │              │                    │ │Connection│ │
│ └────┬────┘ │                    │              │                    │ └────┬────┘ │
└──────┼──────┘                    └──────┬───────┘                    └──────┼──────┘
       │                                  │                                   │
       │─────── Signaling Messages ──────│                                   │
       │  (offer, answer, ICE candidates) │                                   │
       │                                  │                                   │
       │                                  │                                   │
       │─────────── Direct P2P ──────────│                                   │
       │  (Video/Audio Streams)          │                                   │
       │                                  │                                   │
```

### Key Concepts

1. **RTCPeerConnection**: The main WebRTC API that manages peer-to-peer connections
2. **Signaling**: Exchange of connection metadata (offers, answers, ICE candidates) via a server
3. **Media Streams**: Video and audio tracks that flow directly between peers (not through server)
4. **ICE Candidates**: Network addresses used to establish the peer-to-peer connection

## Step-by-Step Connection Flow

### Step 1: Initial Setup

1. **Client A** loads the meeting page
2. **Client A** requests camera/microphone access (`getUserMedia`)
3. **Client A** connects to signaling server via Socket.IO
4. **Client A** joins meeting room with meeting ID

### Step 2: Client B Joins

1. **Client B** loads the meeting page
2. **Client B** requests camera/microphone access
3. **Client B** connects to signaling server
4. **Client B** joins the same meeting room

### Step 3: Signaling Server Notifies Participants

```
Client B → Server: join-meeting { meetingId: "ABC123" }
Server → Client A: user-joined { socketId: "B123", participantName: "Bob" }
Server → Client B: joined-meeting { otherParticipants: [{socketId: "A123", ...}] }
```

### Step 4: Create Peer Connection (Client A)

1. **Client A** receives `user-joined` event
2. **Client A** creates `RTCPeerConnection` for Client B
3. **Client A** adds local media tracks to peer connection
4. **Client A** creates an **offer** (SDP - Session Description Protocol)

```
Client A creates offer:
- Contains media capabilities (codecs, resolutions)
- Contains local ICE candidates (network addresses)
- Set as local description
```

### Step 5: Send Offer (Client A → Server → Client B)

```
Client A → Server: offer { targetSocketId: "B123", offer: {...} }
Server → Client B: offer { offer: {...}, senderSocketId: "A123" }
```

### Step 6: Handle Offer (Client B)

1. **Client B** receives offer
2. **Client B** creates `RTCPeerConnection` for Client A
3. **Client B** adds local media tracks to peer connection
4. **Client B** sets offer as **remote description**
5. **Client B** creates an **answer**

```
Client B creates answer:
- Responds to Client A's offer
- Contains Client B's media capabilities
- Contains Client B's ICE candidates
- Set as local description
```

### Step 7: Send Answer (Client B → Server → Client A)

```
Client B → Server: answer { targetSocketId: "A123", answer: {...} }
Server → Client A: answer { answer: {...}, senderSocketId: "B123" }
```

### Step 8: Handle Answer (Client A)

1. **Client A** receives answer
2. **Client A** sets answer as **remote description**
3. Both peers now know each other's capabilities

### Step 9: Exchange ICE Candidates

**ICE (Interactive Connectivity Establishment)** candidates are network addresses that help establish the direct peer-to-peer connection.

```
Client A discovers ICE candidate:
Client A → Server: ice-candidate { targetSocketId: "B123", candidate: {...} }
Server → Client B: ice-candidate { candidate: {...}, senderSocketId: "A123" }

Client B discovers ICE candidate:
Client B → Server: ice-candidate { targetSocketId: "A123", candidate: {...} }
Server → Client A: ice-candidate { candidate: {...}, senderSocketId: "B123" }
```

This happens multiple times as each peer discovers different network paths (local IP, public IP via STUN, etc.).

### Step 10: Connection Established

1. ICE candidates are exchanged
2. WebRTC tries different network paths
3. Direct peer-to-peer connection is established
4. **Media streams flow directly** between Client A and Client B (not through server)

### Step 11: Receive Remote Stream

When connection is established:

```
Client A's RTCPeerConnection fires 'track' event:
- Receives remote stream from Client B
- Attaches stream to video element
- Video/audio from Client B is displayed
```

## Code Flow in meeting.js

### 1. Initialization

```javascript
initializeMeeting() 
  → initializeSignaling()  // Connect to Socket.IO server
  → startLocalMedia()      // Get camera/microphone
```

### 2. Joining Meeting

```javascript
socket.on('connect')
  → joinMeetingRoom()
    → socket.emit('join-meeting')
```

### 3. New Participant Joins

```javascript
socket.on('user-joined')
  → createPeerConnection(socketId, name)
    → new RTCPeerConnection()
    → addTrack(localStream)  // Add our video/audio
    → initiateOffer()
      → createOffer()
      → setLocalDescription(offer)
      → socket.emit('offer')
```

### 4. Receiving Offer

```javascript
socket.on('offer')
  → getPeerConnection(senderSocketId)
  → setRemoteDescription(offer)
  → createAnswer()
  → setLocalDescription(answer)
  → socket.emit('answer')
```

### 5. Receiving Answer

```javascript
socket.on('answer')
  → getPeerConnection(senderSocketId)
  → setRemoteDescription(answer)
```

### 6. ICE Candidates

```javascript
peerConnection.onicecandidate
  → socket.emit('ice-candidate')

socket.on('ice-candidate')
  → peerConnection.addIceCandidate(candidate)
```

### 7. Remote Stream Received

```javascript
peerConnection.ontrack
  → attachVideoStream(remoteStream, socketId)
```

## Key WebRTC APIs Used

### RTCPeerConnection

```javascript
const peerConnection = new RTCPeerConnection(configuration);
```

**Purpose**: Manages peer-to-peer connection

**Key Methods**:
- `createOffer()` - Create WebRTC offer
- `createAnswer()` - Create WebRTC answer
- `setLocalDescription()` - Set our SDP
- `setRemoteDescription()` - Set peer's SDP
- `addTrack()` - Add media track to send
- `addIceCandidate()` - Add network path candidate

**Key Events**:
- `icecandidate` - New ICE candidate found
- `track` - Remote media track received
- `connectionstatechange` - Connection state changed

### RTCSessionDescription

```javascript
new RTCSessionDescription(offer)
```

**Purpose**: Represents SDP (Session Description Protocol) offer or answer

### RTCIceCandidate

```javascript
new RTCIceCandidate(candidate)
```

**Purpose**: Represents a network path candidate for establishing connection

## Testing Instructions

### Prerequisites

1. **Start the signaling server:**
   ```bash
   npm start
   ```
   Server should run on `http://localhost:3000`

2. **Ensure you have:**
   - Camera and microphone connected
   - Modern browser (Chrome, Firefox, Edge, Safari)
   - HTTPS or localhost (required for getUserMedia)

### Test Scenario 1: Two Browser Windows (Same Computer)

1. **Open first browser window:**
   - Navigate to: `http://localhost:3000/meeting.html?id=TEST01`
   - Allow camera/microphone permissions
   - You should see your own video

2. **Open second browser window:**
   - Navigate to: `http://localhost:3000/meeting.html?id=TEST01` (same meeting ID)
   - Allow camera/microphone permissions

3. **Expected Result:**
   - Both windows should show:
     - Local video (yourself)
     - Remote video (the other window)
   - You should see/hear yourself in both windows

4. **Check Browser Console:**
   - Look for connection logs
   - Should see: "Offer sent", "Answer received", "ICE candidate", etc.

### Test Scenario 2: Two Different Devices

1. **Find your computer's IP address:**
   - Windows: `ipconfig` (look for IPv4 Address)
   - Mac/Linux: `ifconfig` (look for inet)

2. **Start server accessible on network:**
   ```bash
   # Server will be accessible at http://YOUR_IP:3000
   npm start
   ```

3. **Device 1:**
   - Open: `http://YOUR_IP:3000/meeting.html?id=TEST01`
   - Allow permissions

4. **Device 2:**
   - Open: `http://YOUR_IP:3000/meeting.html?id=TEST01`
   - Allow permissions

5. **Expected Result:**
   - Each device should see the other device's video/audio
   - Video should be real-time with low latency

### Test Scenario 3: Multiple Participants

1. Open 3+ browser windows/tabs
2. All join the same meeting ID
3. Each should see all other participants

**Note**: With multiple participants, each new joiner creates peer connections with all existing participants.

## Troubleshooting

### No Video/Audio Appearing

1. **Check browser console for errors**
2. **Verify signaling server is running**
3. **Check camera/microphone permissions**
4. **Verify meeting IDs match**

### Connection Failed

1. **Check ICE connection state in console**
2. **Verify STUN servers are accessible**
3. **Check firewall settings**
4. **Try different network (some networks block P2P)**

### One-Way Video Only

1. **Check if both peers have local streams**
2. **Verify tracks are added to peer connection**
3. **Check browser console for track events**

### High Latency

1. **Check network connection**
2. **Verify direct P2P connection (not relayed)**
3. **Check video resolution settings**

## Common Issues and Solutions

### Issue: "getUserMedia is not defined"

**Solution**: Ensure you're using HTTPS or localhost. getUserMedia requires a secure context.

### Issue: "RTCPeerConnection is not defined"

**Solution**: Use a modern browser. WebRTC is supported in:
- Chrome 23+
- Firefox 22+
- Edge 12+
- Safari 11+

### Issue: Connection state stuck at "connecting"

**Solution**: 
- Check STUN server accessibility
- Verify firewall isn't blocking UDP
- Check browser console for ICE errors

### Issue: No audio

**Solution**:
- Check microphone permissions
- Verify audio tracks are added to peer connection
- Check browser audio settings

## Performance Considerations

1. **Bandwidth**: Video streaming uses significant bandwidth
2. **CPU**: Video encoding/decoding is CPU-intensive
3. **Network**: Direct P2P works best on good networks
4. **Participants**: More participants = more peer connections = more resources

## Security Notes

1. **HTTPS Required**: getUserMedia requires secure context
2. **Permissions**: Users must explicitly grant camera/microphone access
3. **P2P Encryption**: WebRTC encrypts media streams automatically
4. **Signaling**: Signaling messages should be encrypted (use WSS in production)

## Next Steps

After successful WebRTC integration:

1. **Add Features**:
   - Mute/unmute audio
   - Enable/disable video
   - Screen sharing
   - Chat functionality

2. **Improve UX**:
   - Connection status indicators
   - Participant list
   - Network quality indicators

3. **Production Considerations**:
   - TURN servers for NAT traversal
   - Authentication
   - Recording capabilities
   - Bandwidth adaptation
