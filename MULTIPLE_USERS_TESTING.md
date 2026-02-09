# Testing Multiple Users in Video Conferencing

This guide explains how to test the multiple user functionality in the video conferencing system.

## Prerequisites

1. **Signaling Server Running**: Make sure the server is running on `http://localhost:3000`
   ```bash
   node server.js
   ```

2. **Multiple Browser Windows/Tabs**: You'll need to open multiple browser windows or tabs to simulate multiple users

3. **Camera and Microphone Access**: Each browser instance will request camera/microphone permissions

## Testing Scenarios

### Test 1: Two Users Join the Same Meeting

**Objective**: Verify that two users can join the same meeting and see each other's video.

**Steps**:
1. Open **Browser Window 1** (e.g., Chrome)
2. Navigate to `http://localhost:3000`
3. Click "Start Meeting" - Note the meeting ID (e.g., "ABC123")
4. Allow camera/microphone access
5. Open **Browser Window 2** (e.g., Firefox, or another Chrome window in incognito)
6. Navigate to `http://localhost:3000`
7. Enter the meeting ID from step 3
8. Click "Join Meeting"
9. Allow camera/microphone access

**Expected Results**:
- ✅ Both windows show the same meeting ID
- ✅ Both windows show 2 participants in the status
- ✅ Window 1 sees Window 2's video
- ✅ Window 2 sees Window 1's video
- ✅ Both videos are displayed side by side (2-participant layout)
- ✅ Audio should work (you can hear yourself in the other window)

**Troubleshooting**:
- If videos don't appear, check browser console for errors
- Check that both windows are connected to the signaling server (look for "Connected to meeting server" message)
- Verify camera/microphone permissions are granted

---

### Test 2: Three Users Join Sequentially

**Objective**: Verify that users can join an ongoing meeting and see all participants.

**Steps**:
1. Open **Browser Window 1**
2. Start a new meeting (note the meeting ID)
3. Open **Browser Window 2**
4. Join the meeting using the ID from step 2
5. Wait for both to connect (should see 2 participants)
6. Open **Browser Window 3**
7. Join the same meeting

**Expected Results**:
- ✅ All three windows show 3 participants
- ✅ Each window shows videos from the other two participants
- ✅ Video grid adjusts to 2x2 layout (or similar)
- ✅ All participants can see and hear each other

**Troubleshooting**:
- Check that all three windows are connected
- Verify peer connections are being created (check console logs)
- Look for "Creating peer connection" messages in console

---

### Test 3: User Leaves Meeting

**Objective**: Verify that when a user leaves, other participants are notified and the UI updates.

**Steps**:
1. Set up a meeting with 3 users (follow Test 2)
2. In **Browser Window 2**, click "Leave Meeting"
3. Confirm leaving

**Expected Results**:
- ✅ Window 2 navigates back to dashboard
- ✅ Window 1 and Window 3 show "User left the meeting" message
- ✅ Window 1 and Window 3 now show 2 participants
- ✅ Video grid adjusts to 2-participant layout
- ✅ Window 2's video disappears from other windows
- ✅ No console errors

**Troubleshooting**:
- Check that `user-left` event is received
- Verify peer connections are properly closed
- Check for memory leaks (connections not being cleaned up)

---

### Test 4: Multiple Users Join Simultaneously

**Objective**: Test race conditions when multiple users join at the same time.

**Steps**:
1. Open **Browser Window 1**
2. Start a new meeting (note the meeting ID)
3. Open **Browser Window 2, 3, and 4** simultaneously
4. In all three windows, join the same meeting at roughly the same time

**Expected Results**:
- ✅ All four windows eventually show 4 participants
- ✅ All participants can see all other participants
- ✅ No connection errors in console
- ✅ Video grid properly displays all 4 participants

**Troubleshooting**:
- Check for offer/answer race conditions
- Verify that only new joiners initiate offers
- Look for "Received offer from unknown participant" warnings (should be handled gracefully)

---

### Test 5: Connection Recovery

**Objective**: Test what happens when a connection fails and recovers.

**Steps**:
1. Set up a meeting with 2 users
2. Once connected, temporarily disable network on one browser
3. Wait 10 seconds
4. Re-enable network

**Expected Results**:
- ✅ Connection state changes to "disconnected" then "failed"
- ✅ System attempts to restart ICE connection
- ✅ If network recovers, connection should re-establish
- ✅ Video should resume

**Troubleshooting**:
- Check ICE connection state changes in console
- Verify `restartIce()` is being called
- Check that connection state handlers are working

---

## Browser Console Commands

While testing, you can use these console commands to inspect the state:

### Check Active Connections
```javascript
// In browser console
console.log('Peer connections:', meetingState.peerConnections.size);
console.log('Remote participants:', Array.from(meetingState.peerConnections.keys()));
```

### Check Connection States
```javascript
// Check state of a specific connection
const socketId = 'YOUR_SOCKET_ID';
const pc = meetingState.peerConnections.get(socketId);
if (pc) {
    console.log('Connection state:', pc.connectionState);
    console.log('ICE state:', pc.iceConnectionState);
}
```

### Check Local Stream
```javascript
// Verify local stream is active
console.log('Local stream:', meetingState.localStream);
if (meetingState.localStream) {
    console.log('Video tracks:', meetingState.localStream.getVideoTracks().length);
    console.log('Audio tracks:', meetingState.localStream.getAudioTracks().length);
}
```

## Common Issues and Solutions

### Issue: Videos Not Appearing

**Possible Causes**:
- Camera/microphone permissions not granted
- Peer connection not established
- Stream not attached to video element

**Solutions**:
1. Check browser console for errors
2. Verify `attachVideoStream()` is being called
3. Check that video element has `srcObject` set
4. Verify `ontrack` event is firing

### Issue: Only One Video Shows

**Possible Causes**:
- Peer connections not being created for all participants
- Video containers not being added to grid
- CSS layout issues

**Solutions**:
1. Check `meetingState.peerConnections.size` matches expected count
2. Verify `addRemoteParticipant()` is being called
3. Inspect DOM to see if video containers exist
4. Check CSS grid layout rules

### Issue: Connection Fails

**Possible Causes**:
- NAT/firewall blocking WebRTC
- STUN server not accessible
- Network issues

**Solutions**:
1. Check ICE connection state
2. Verify STUN servers are accessible
3. For production, consider TURN servers for NAT traversal
4. Check network connectivity

### Issue: Audio Not Working

**Possible Causes**:
- Microphone not enabled
- Audio track not added to peer connection
- Browser audio policy

**Solutions**:
1. Check microphone permissions
2. Verify audio tracks in local stream
3. Check that tracks are added to peer connections
4. Test with `getUserMedia` constraints

## Performance Testing

### Test with Maximum Participants

Try testing with 5-8 participants to see how the system performs:

1. Start a meeting
2. Have 4-7 other users join
3. Monitor:
   - Browser CPU/memory usage
   - Connection establishment time
   - Video quality
   - Audio latency

**Expected Behavior**:
- All participants should connect (may take longer with more users)
- Video grid should adjust layout
- Some performance degradation is expected with many connections

**Note**: For production use with 10+ participants, consider implementing an SFU (Selective Forwarding Unit) instead of mesh topology.

## Automated Testing (Future)

For automated testing, consider:
- Using headless browsers (Puppeteer, Playwright)
- Mocking WebRTC APIs
- Unit tests for connection logic
- Integration tests with test signaling server

## Summary

The multiple user functionality should work seamlessly for 2-8 participants. Key things to verify:
- ✅ Multiple users can join the same meeting
- ✅ All participants see all other participants
- ✅ Video grid adjusts dynamically
- ✅ Participants leaving is handled gracefully
- ✅ Connection errors are handled and recovered
- ✅ No memory leaks or resource issues

If you encounter issues, check the browser console for detailed error messages and refer to the technical explanation in `MULTIPLE_USERS_EXPLANATION.md`.
