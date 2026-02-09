# Multiple Users Support - Technical Explanation

## Overview

The video conferencing system now supports multiple users joining the same meeting. This document explains how multiple peer connections are handled and the architecture behind it.

## Architecture: Mesh Topology

The system uses a **mesh topology** where each participant maintains a direct peer-to-peer connection with every other participant. This means:

- **2 participants**: 1 connection (A ↔ B)
- **3 participants**: 3 connections (A ↔ B, A ↔ C, B ↔ C)
- **4 participants**: 6 connections
- **N participants**: N × (N-1) / 2 connections

Each connection is independent and managed separately using WebRTC's `RTCPeerConnection` API.

## Connection Flow

### Scenario 1: First User Joins

1. User A joins meeting "ABC123"
2. Connects to signaling server via Socket.IO
3. Server creates room and adds User A
4. Server sends `joined-meeting` event with empty participant list
5. User A waits for others to join

### Scenario 2: Second User Joins (User B)

1. User B joins meeting "ABC123"
2. Server sends `joined-meeting` to User B with User A's info
3. **User B creates peer connection for User A**
4. **User B initiates WebRTC offer** (because User B is the new joiner)
5. Server forwards offer to User A
6. **User A receives `user-joined` event**
7. **User A creates peer connection for User B** (but does NOT initiate offer)
8. User A receives offer from User B
9. User A sets remote description and creates answer
10. User A sends answer back to User B
11. Both exchange ICE candidates
12. Connection established! Video/audio streams flow

### Scenario 3: Third User Joins (User C)

1. User C joins meeting "ABC123"
2. Server sends `joined-meeting` to User C with User A and User B's info
3. **User C creates peer connections for both User A and User B**
4. **User C initiates offers to both** (User C is the new joiner)
5. Server forwards offers to User A and User B
6. **User A and User B receive `user-joined` event**
7. **User A and User B create peer connections for User C** (but do NOT initiate offers)
8. User A and User B receive offers from User C
9. User A and User B respond with answers
10. All exchange ICE candidates
11. Three connections established:
    - User A ↔ User C
    - User B ↔ User C
    - (User A ↔ User B already existed)

## Key Design Decision: Offer Initiation

**Only the NEW joiner initiates offers.** This prevents race conditions where both sides try to create offers simultaneously.

### Why This Matters

In WebRTC, the offer/answer exchange must follow a specific order:
1. One side creates an offer
2. Other side receives offer and creates answer
3. Both exchange ICE candidates

If both sides try to create offers at the same time, the connection will fail. Our solution:
- **New joiner** → Creates offers (they know they're new)
- **Existing participants** → Wait for offers (they know someone new joined)

## Code Implementation

### Peer Connection Management

Each peer connection is stored in a `Map`:

```javascript
peerConnections: new Map() // Map<socketId, RTCPeerConnection>
```

This allows:
- O(1) lookup of connections by socket ID
- Easy iteration over all connections
- Clean removal when participants leave

### Creating Peer Connections

The `createPeerConnection()` function accepts a `shouldInitiateOffer` parameter:

```javascript
function createPeerConnection(socketId, participantName, shouldInitiateOffer = true)
```

- `shouldInitiateOffer = true`: When you're joining and need to connect to existing participants
- `shouldInitiateOffer = false`: When someone new joins and you're waiting for their offer

### Video Grid Management

The video grid dynamically adjusts based on participant count:

- **1 participant**: Full screen (just you)
- **2 participants**: Side by side
- **3-4 participants**: 2x2 grid
- **5+ participants**: 3-column grid

Each participant gets their own video container with:
- Video element for the stream
- Placeholder shown while connecting
- Name overlay
- Connection status indicator

## Handling Participants Leaving

When a participant leaves:

1. Signaling server sends `user-left` event to all remaining participants
2. Each participant calls `closePeerConnection(socketId)`
3. Peer connection is closed
4. Video tracks are stopped
5. Video container is removed from UI
6. Video grid automatically adjusts layout
7. Participant count is updated

## Error Handling

The system handles various connection states:

- **Connection failed**: Attempts to restart ICE connection
- **ICE failed**: Tries to restart ICE gathering
- **Disconnected**: Shows warning but keeps connection open (may recover)
- **Closed**: Cleans up resources

## Performance Considerations

### Connection Limits

With mesh topology, the number of connections grows quadratically:
- 10 participants = 45 connections
- 20 participants = 190 connections

For larger meetings (10+ participants), consider:
- **SFU (Selective Forwarding Unit)**: Server relays streams
- **MCU (Multipoint Control Unit)**: Server mixes streams
- **Hybrid**: Mesh for small groups, SFU for large groups

### Current Implementation

The current implementation is optimized for small to medium meetings (2-8 participants). For production use with larger groups, consider implementing an SFU.

## Testing Multiple Users

See `MULTIPLE_USERS_TESTING.md` for detailed testing instructions.

## Summary

The multiple user support works by:
1. ✅ Each participant maintains separate peer connections with all others
2. ✅ New joiners initiate offers to existing participants
3. ✅ Existing participants wait for offers from new joiners
4. ✅ Video grid dynamically displays all participants
5. ✅ Proper cleanup when participants leave
6. ✅ Error handling and connection recovery

This creates a robust, scalable foundation for multi-user video conferencing.
