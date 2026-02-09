# Testing Multiple Participants

## Quick Test Guide

### Prerequisites

1. **Start the signaling server:**
   ```bash
   npm start
   ```

2. **Ensure you have:**
   - Multiple browser windows/tabs available
   - Or multiple devices on the same network
   - Camera and microphone access

## Test Scenarios

### Test 1: Two Participants (Basic)

**Steps:**
1. Open Browser Window 1: `http://localhost:3000/meeting.html?id=TEST01`
2. Allow camera/microphone
3. Open Browser Window 2: `http://localhost:3000/meeting.html?id=TEST01`
4. Allow camera/microphone

**Expected Results:**
- ✅ Window 1 shows: Your video + Window 2's video
- ✅ Window 2 shows: Your video + Window 1's video
- ✅ Both can see and hear each other
- ✅ Video grid shows side-by-side layout

**Verify:**
- Check browser console for connection logs
- Move in front of camera - should see movement in other window
- Speak - should hear audio in other window

---

### Test 2: Three Participants

**Steps:**
1. Open Browser Window 1: `http://localhost:3000/meeting.html?id=TEST02`
2. Open Browser Window 2: `http://localhost:3000/meeting.html?id=TEST02`
3. Open Browser Window 3: `http://localhost:3000/meeting.html?id=TEST02`
4. Allow camera/microphone in all windows

**Expected Results:**
- ✅ Each window shows: 1 local video + 2 remote videos
- ✅ All participants can see and hear each other
- ✅ Video grid shows 2×2 layout (local + 3 remote = 4 total)
- ✅ Status shows "In Meeting (3 participants)"

**Verify:**
- Count video containers in each window (should be 3)
- Check that each participant's video appears in all windows
- Test audio - speak in one window, should hear in others

**Console Logs to Check:**
```
Joined meeting: {otherParticipants: [...]}
Creating peer connection for: [socket-id-1]
Creating peer connection for: [socket-id-2]
Offer sent to: [socket-id-1]
Offer sent to: [socket-id-2]
Received remote track from: [socket-id-1]
Received remote track from: [socket-id-2]
```

---

### Test 3: Sequential Joining

**Steps:**
1. Open Window 1: `http://localhost:3000/meeting.html?id=TEST03`
   - Should show: "Waiting for others to join..."
2. Open Window 2: `http://localhost:3000/meeting.html?id=TEST03`
   - Window 1 should show: "User joined"
   - Both should connect
3. Open Window 3: `http://localhost:3000/meeting.html?id=TEST03`
   - Window 1 and 2 should show: "User joined"
   - All three should connect

**Expected Results:**
- ✅ Each new joiner connects to all existing participants
- ✅ Existing participants connect to new joiner
- ✅ All participants see each other

**Verify:**
- Check that connections are established in order
- Verify no duplicate connections
- Test that late joiners can see early joiners

---

### Test 4: Participant Leaving

**Steps:**
1. Open 3 windows with same meeting ID
2. Wait for all to connect
3. Close Window 2 (click "Leave Meeting" or close tab)

**Expected Results:**
- ✅ Window 1 and 3 show: "[Name] left the meeting"
- ✅ Window 2's video disappears from other windows
- ✅ Video grid adjusts layout (from 2×2 to side-by-side)
- ✅ Participant count updates

**Verify:**
- Check console for "User left" logs
- Verify peer connection is closed
- Check that video container is removed
- Verify no memory leaks

---

### Test 5: Multiple Meetings Simultaneously

**Steps:**
1. Open Window 1: `http://localhost:3000/meeting.html?id=ROOM01`
2. Open Window 2: `http://localhost:3000/meeting.html?id=ROOM01`
3. Open Window 3: `http://localhost:3000/meeting.html?id=ROOM02`
4. Open Window 4: `http://localhost:3000/meeting.html?id=ROOM02`

**Expected Results:**
- ✅ Window 1 and 2 see each other (ROOM01)
- ✅ Window 3 and 4 see each other (ROOM02)
- ✅ ROOM01 participants DON'T see ROOM02 participants
- ✅ ROOM02 participants DON'T see ROOM01 participants

**Verify:**
- Test isolation between rooms
- Verify signaling server handles multiple rooms
- Check that peer connections are room-specific

---

### Test 6: Five or More Participants

**Steps:**
1. Open 5 browser windows
2. All join: `http://localhost:3000/meeting.html?id=TEST05`
3. Allow permissions in all

**Expected Results:**
- ✅ Each window shows 1 local + 4 remote videos
- ✅ Video grid shows 3-column layout
- ✅ All participants can see each other
- ✅ System handles multiple connections

**Performance Check:**
- Monitor CPU usage (should be reasonable)
- Monitor network bandwidth
- Check for any lag or dropped frames
- Verify audio quality

**Limitations:**
- May experience performance issues on slower devices
- Bandwidth usage increases with each participant
- Consider limiting to 6 participants for best experience

---

### Test 7: Network Issues

**Steps:**
1. Open 3 windows, all connected
2. Disconnect Window 2's network (turn off Wi-Fi)
3. Wait 10 seconds
4. Reconnect Window 2's network

**Expected Results:**
- ✅ Window 1 and 3 detect Window 2 left
- ✅ Window 2 shows connection errors
- ✅ When reconnected, Window 2 can rejoin
- ✅ Connections re-establish

**Verify:**
- Check error handling
- Verify cleanup on disconnect
- Test reconnection logic

---

### Test 8: Rapid Join/Leave

**Steps:**
1. Open Window 1
2. Rapidly open and close Window 2 multiple times
3. Open Window 3

**Expected Results:**
- ✅ System handles rapid changes gracefully
- ✅ No duplicate connections
- ✅ Proper cleanup on each leave
- ✅ Window 3 can still connect

**Verify:**
- Check for memory leaks
- Verify no duplicate video containers
- Check console for errors

---

## Debugging Checklist

### Connection Issues

- [ ] Check signaling server is running
- [ ] Verify meeting IDs match exactly
- [ ] Check browser console for errors
- [ ] Verify Socket.IO connection established
- [ ] Check peer connection states

### Video Issues

- [ ] Verify camera permissions granted
- [ ] Check local video appears
- [ ] Verify remote video containers created
- [ ] Check video elements have srcObject set
- [ ] Verify CSS grid layout is correct

### Audio Issues

- [ ] Verify microphone permissions granted
- [ ] Check audio tracks in stream
- [ ] Verify audio tracks added to peer connections
- [ ] Check browser audio settings
- [ ] Test with headphones to avoid feedback

### Performance Issues

- [ ] Monitor CPU usage
- [ ] Monitor network bandwidth
- [ ] Check for dropped frames
- [ ] Verify video resolution settings
- [ ] Consider reducing number of participants

## Browser Console Commands

### Check Peer Connections

```javascript
// Count peer connections
console.log('Peer connections:', meetingState.peerConnections.size);

// List all connections
meetingState.peerConnections.forEach((pc, socketId) => {
    console.log(`${socketId}:`, pc.connectionState, pc.iceConnectionState);
});
```

### Check Video Containers

```javascript
// Count video containers
const containers = document.querySelectorAll('.video-container');
console.log('Video containers:', containers.length);

// List all containers
containers.forEach((container, index) => {
    const participantId = container.dataset.participantId;
    const video = container.querySelector('video');
    console.log(`Container ${index}:`, participantId, video?.srcObject ? 'has stream' : 'no stream');
});
```

### Check Remote Participants

```javascript
// List remote participants
console.log('Remote participants:', meetingState.remoteParticipants);
```

### Force Reconnection

```javascript
// Close all and reconnect
closeAllPeerConnections();
joinMeetingRoom();
```

## Expected Console Output

### When 3 Participants Join

```
Meeting page initialized
Meeting ID: TEST02
Connected to signaling server: abc123
Joining meeting room: TEST02
Joined meeting: {otherParticipants: Array(2), ...}
Found 2 existing participant(s) in the room
Creating peer connection for: xyz789 Participant1
Creating peer connection for: def456 Participant2
Added local track to peer connection: video
Added local track to peer connection: audio
Creating offer for: xyz789
Offer sent to: xyz789
Creating offer for: def456
Offer sent to: def456
Received answer from: xyz789
Remote description set for: xyz789
Received answer from: def456
Remote description set for: def456
ICE candidate sent to: xyz789
ICE candidate sent to: def456
Received ICE candidate from: xyz789
ICE candidate added for: xyz789
Received remote track from: xyz789
Track kind: video
Video stream attached for xyz789 video
Received remote track from: xyz789
Track kind: audio
Received remote track from: def456
Track kind: video
Video stream attached for def456 video
Connection state changed for xyz789: connected
Connection state changed for def456: connected
```

## Troubleshooting

### Problem: Not seeing all participants

**Solutions:**
- Check that all joined same meeting ID
- Verify peer connections were created
- Check browser console for errors
- Verify video containers were created

### Problem: Duplicate videos

**Solutions:**
- Check for duplicate socket IDs
- Verify `addRemoteParticipant` checks for existing
- Clear browser cache and reload

### Problem: Performance issues

**Solutions:**
- Reduce number of participants
- Lower video resolution
- Close other applications
- Use wired network connection

### Problem: Audio echo/feedback

**Solutions:**
- Use headphones
- Mute when not speaking
- Check audio settings
- Verify echo cancellation is enabled

## Success Criteria

A successful multi-participant test should show:

1. ✅ All participants can join the same meeting
2. ✅ Each participant sees all other participants' videos
3. ✅ Audio works in all directions
4. ✅ Video grid adjusts layout correctly
5. ✅ Participants can leave gracefully
6. ✅ No memory leaks or connection issues
7. ✅ System handles 3-5 participants smoothly

## Next Steps

After successful testing:

1. Test with real devices on network
2. Test with different network conditions
3. Test with varying numbers of participants
4. Monitor performance metrics
5. Gather user feedback
