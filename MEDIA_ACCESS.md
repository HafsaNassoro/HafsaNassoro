# Camera and Microphone Access Implementation

## How Camera and Microphone Access Works

### Overview
The browser-based video conferencing system uses the **MediaDevices.getUserMedia()** API to request access to the user's camera and microphone. This is a standard Web API that allows web applications to capture audio and video streams from the user's device.

### Key Concepts

#### 1. **MediaDevices.getUserMedia() API**
- **Purpose**: Requests permission from the user to access their camera and/or microphone
- **Returns**: A Promise that resolves to a `MediaStream` object containing video and/or audio tracks
- **User Interaction**: The browser will show a permission prompt when this API is called
- **Security**: Only works in secure contexts (HTTPS or localhost)

#### 2. **MediaStream Object**
- **What it is**: A container for media tracks (video and audio)
- **Contains**: One or more `MediaStreamTrack` objects
  - Video tracks: Camera feed
  - Audio tracks: Microphone input
- **Usage**: Can be attached to HTML `<video>` or `<audio>` elements using `srcObject` property

#### 3. **Media Constraints**
- **Purpose**: Specify what kind of media you want (video, audio, or both)
- **Can specify**: Resolution, frame rate, facing mode (front/back camera), audio quality settings
- **Example**: 
  ```javascript
  {
    video: { width: 1280, height: 720 },
    audio: { echoCancellation: true }
  }
  ```

### Implementation Flow

1. **Page Load**: When the meeting page loads, `initializeMeeting()` is called
2. **Permission Request**: `startLocalMedia()` requests camera/microphone access
3. **Browser Prompt**: User sees a browser permission dialog
4. **Stream Capture**: If granted, a `MediaStream` is returned
5. **Display**: Stream is attached to the local video element using `video.srcObject = stream`
6. **Cleanup**: When leaving, tracks are stopped to release camera/microphone

### Error Handling

The implementation handles various error scenarios:

- **Permission Denied**: User clicked "Block" in the permission dialog
- **No Device Found**: No camera/microphone connected
- **Device In Use**: Camera/microphone already used by another application
- **Unsupported Settings**: Requested constraints not supported by device
- **Security Error**: Access blocked due to security restrictions (not HTTPS)

### Browser Compatibility

- **Modern Browsers**: Chrome, Firefox, Edge, Safari (latest versions)
- **Requires**: HTTPS connection (or localhost for development)
- **Mobile**: Works on iOS Safari and Chrome Mobile

### Security Considerations

1. **HTTPS Required**: getUserMedia only works in secure contexts
2. **User Permission**: Always requires explicit user permission
3. **Privacy**: Users can revoke permissions in browser settings
4. **Resource Management**: Streams must be stopped when no longer needed

### Extension Points for WebRTC

The local media stream (`meetingState.localStream`) can be easily used with WebRTC:

```javascript
// When setting up RTCPeerConnection:
const peerConnection = new RTCPeerConnection();
meetingState.localStream.getTracks().forEach(track => {
    peerConnection.addTrack(track, meetingState.localStream);
});
```

This allows sending the local video/audio to remote participants via peer-to-peer connections.
