# WebRTC Testing Guide

## Quick Start Testing

### Step 1: Start the Signaling Server

```bash
cd "Video conferencing"
npm start
```

You should see:
```
========================================
WebRTC Signaling Server
========================================
Server running on http://localhost:3000
Socket.IO server ready for connections
========================================
```

### Step 2: Test with Two Browser Windows

1. **Open Browser Window 1:**
   - Go to: `http://localhost:3000/meeting.html?id=TEST01`
   - Click "Allow" when prompted for camera/microphone
   - You should see your own video

2. **Open Browser Window 2:**
   - Go to: `http://localhost:3000/meeting.html?id=TEST01` (same ID!)
   - Click "Allow" when prompted
   - You should see:
     - Your own video (local)
     - The other window's video (remote)

3. **Verify Connection:**
   - Move in front of camera in Window 1
   - You should see the movement in Window 2
   - Speak into microphone
   - You should hear audio in the other window

### Step 3: Check Browser Console

Open Developer Tools (F12) and check the console. You should see:

```
Meeting page initialized
Meeting ID: TEST01
Connected to signaling server: [socket-id]
Joining meeting room: TEST01
Joined meeting: {...}
Creating peer connection for: [socket-id]
Offer sent to: [socket-id]
Answer received from: [socket-id]
ICE candidate sent to: [socket-id]
Received remote track from: [socket-id]
Video stream attached for [socket-id] video
```

## Testing Checklist

- [ ] Server starts without errors
- [ ] Can access dashboard at `http://localhost:3000`
- [ ] Can start/join meeting
- [ ] Camera permission prompt appears
- [ ] Local video displays correctly
- [ ] Second participant can join same meeting
- [ ] Remote video appears in both windows
- [ ] Audio works (hear other participant)
- [ ] Video is real-time (low latency)
- [ ] Leave meeting button works
- [ ] Connection cleanup happens on leave

## Testing Multiple Participants

1. Open 3 browser windows
2. All join meeting ID: `MULTI01`
3. Each window should show:
   - 1 local video (yourself)
   - 2 remote videos (other participants)

## Testing on Different Devices

### On Same Network

1. **Find your computer's IP:**
   - Windows: Open Command Prompt, type `ipconfig`, find "IPv4 Address"
   - Mac/Linux: Open Terminal, type `ifconfig`, find "inet"

2. **Start server (if not already running):**
   ```bash
   npm start
   ```

3. **Device 1 (Computer):**
   - Open: `http://YOUR_IP:3000/meeting.html?id=REMOTE01`

4. **Device 2 (Phone/Tablet/Another Computer):**
   - Open: `http://YOUR_IP:3000/meeting.html?id=REMOTE01`
   - Make sure both devices are on the same Wi-Fi network

5. **Expected:**
   - Each device sees the other's video/audio

### On Different Networks (Advanced)

For testing across the internet, you'll need:
- Public IP address or domain name
- Port forwarding configured on router
- Or use a service like ngrok for tunneling

## Common Test Scenarios

### Scenario 1: Permission Denied

1. Click "Block" when browser asks for camera/microphone
2. **Expected**: Error message appears, but page still loads
3. **Test**: Try to join meeting - should show error

### Scenario 2: No Camera/Microphone

1. Disconnect camera/microphone
2. Join meeting
3. **Expected**: Error message about no device found

### Scenario 3: Network Issues

1. Start meeting with two participants
2. Disconnect one participant's network
3. **Expected**: Other participant sees "user-left" notification
4. Reconnect network
5. **Expected**: Can rejoin and reconnect

### Scenario 4: Multiple Meetings

1. Window 1: Join `MEETING01`
2. Window 2: Join `MEETING02` (different ID)
3. **Expected**: They should NOT see each other
4. Window 3: Join `MEETING01`
5. **Expected**: Window 1 and 3 see each other, Window 2 doesn't

## Debugging Tips

### Check Signaling Server Logs

The server console shows:
- Client connections
- Room joins
- Message forwarding
- Disconnections

### Check Browser Console

Look for:
- Connection errors
- WebRTC errors
- ICE candidate issues
- Stream attachment errors

### Check Network Tab

In browser DevTools → Network:
- Look for WebSocket connection (Socket.IO)
- Check if messages are being sent/received

### Check WebRTC Stats

Add this to browser console:
```javascript
// Get peer connection stats
meetingState.peerConnections.forEach((pc, socketId) => {
    pc.getStats().then(stats => {
        console.log('Stats for', socketId, stats);
    });
});
```

## Expected Behavior

### Successful Connection Flow

1. ✅ Page loads
2. ✅ Socket.IO connects
3. ✅ Camera/microphone permission requested
4. ✅ Local video appears
5. ✅ Join meeting room
6. ✅ Second participant joins
7. ✅ Offer created and sent
8. ✅ Answer received
9. ✅ ICE candidates exchanged
10. ✅ Remote video appears
11. ✅ Audio works

### Connection States

- `new` - Peer connection created
- `connecting` - Establishing connection
- `connected` - Connection established
- `disconnected` - Connection lost
- `failed` - Connection failed
- `closed` - Connection closed

## Troubleshooting Test Failures

### "Cannot connect to server"

- Check if server is running
- Verify URL is correct (`http://localhost:3000`)
- Check firewall settings

### "No video appearing"

- Check camera permissions
- Verify camera is not used by another app
- Check browser console for errors
- Verify local stream is active

### "Remote video not showing"

- Check if both participants joined
- Verify meeting IDs match
- Check browser console for WebRTC errors
- Verify peer connection was created

### "Audio not working"

- Check microphone permissions
- Verify audio tracks in stream
- Check browser audio settings
- Verify remote stream has audio tracks

## Performance Testing

### Test Latency

1. Clap hands in front of camera
2. Measure time until sound appears in other window
3. Should be < 500ms for good connection

### Test Bandwidth

1. Monitor network usage (Task Manager / Activity Monitor)
2. Video call should use 1-5 Mbps per participant
3. Higher resolution = more bandwidth

### Test CPU Usage

1. Monitor CPU usage during call
2. Should be reasonable (< 50% on modern computers)
3. Multiple participants = more CPU usage

## Browser Compatibility Testing

Test on:
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Edge (latest)
- [ ] Safari (latest)
- [ ] Mobile Chrome
- [ ] Mobile Safari

## Security Testing

- [ ] HTTPS required for production
- [ ] Permissions properly requested
- [ ] No unauthorized access to streams
- [ ] Proper cleanup on disconnect
