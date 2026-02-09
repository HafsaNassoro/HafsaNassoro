# Deployment Checklist

Use this checklist to ensure your deployment is successful.

## Pre-Deployment

- [ ] Code is in a Git repository
- [ ] Repository is pushed to GitHub
- [ ] All files are committed (no uncommitted changes)
- [ ] `package.json` has correct start script
- [ ] `server.js` serves static files correctly
- [ ] Frontend code auto-detects server URL

## Deployment Steps

### Railway
- [ ] Signed up at railway.app
- [ ] Created new project from GitHub
- [ ] Selected correct repository
- [ ] Deployment completed successfully
- [ ] Copied public URL from Settings → Domains

### Render
- [ ] Signed up at render.com
- [ ] Created new Web Service
- [ ] Connected GitHub repository
- [ ] Set build command: `npm install`
- [ ] Set start command: `npm start`
- [ ] Deployment completed successfully
- [ ] Copied public URL

### Glitch
- [ ] Signed up at glitch.com
- [ ] Imported from GitHub or uploaded files
- [ ] Project is running
- [ ] Copied public URL

## Post-Deployment Testing

### Basic Functionality
- [ ] Dashboard loads correctly
- [ ] URL shows HTTPS (🔒 lock icon)
- [ ] No console errors on page load
- [ ] "Start Meeting" button works
- [ ] Meeting ID is generated
- [ ] Can navigate to meeting page

### Camera/Microphone
- [ ] Browser requests camera/microphone permission
- [ ] Permission granted successfully
- [ ] Local video appears in meeting
- [ ] No errors in console related to media access

### Multi-User Testing
- [ ] Two browsers can join same meeting
- [ ] Both see each other's video
- [ ] Audio works (can hear each other)
- [ ] Participant count updates correctly
- [ ] Video grid adjusts layout

### Connection Testing
- [ ] Console shows "Connected to meeting server"
- [ ] No CORS errors
- [ ] WebRTC connections establish
- [ ] ICE candidates exchange successfully
- [ ] Connection state shows "connected"

### User Leaving
- [ ] "Leave Meeting" button works
- [ ] Other participants see "user left" message
- [ ] Video grid updates correctly
- [ ] Participant count decreases
- [ ] No errors when leaving

## Troubleshooting Checklist

If something doesn't work:

- [ ] Check server logs on hosting platform
- [ ] Verify HTTPS is enabled (required for WebRTC)
- [ ] Check browser console for errors
- [ ] Verify camera/microphone permissions
- [ ] Test with different browsers (Chrome, Firefox, Edge)
- [ ] Check network connectivity
- [ ] Verify environment variables (if set)
- [ ] Check CORS configuration
- [ ] Verify Socket.IO connection
- [ ] Check WebRTC compatibility

## Production Readiness

Before sharing with users:

- [ ] All tests pass
- [ ] HTTPS is working
- [ ] No console errors
- [ ] Error handling works
- [ ] User experience is smooth
- [ ] Performance is acceptable
- [ ] Works on mobile browsers (if needed)
- [ ] Works with different network conditions

## Common Issues

### "Cannot connect to server"
- [ ] Server is running (check hosting platform)
- [ ] URL is correct
- [ ] No firewall blocking connections

### "Camera/microphone not working"
- [ ] HTTPS is enabled (required!)
- [ ] Browser permissions granted
- [ ] No other app using camera/microphone

### "CORS error"
- [ ] Frontend and backend on same domain (if using combined deployment)
- [ ] FRONTEND_URL environment variable set correctly (if using separate frontend)

### "Connection failed"
- [ ] Check browser console for WebRTC errors
- [ ] Verify STUN servers are accessible
- [ ] Test with users on same network first
- [ ] Consider adding TURN servers for NAT traversal

## Success Criteria

Your deployment is successful when:
- ✅ Dashboard loads at public URL
- ✅ HTTPS is enabled
- ✅ Two users can join same meeting
- ✅ Video and audio work between users
- ✅ Users can leave gracefully
- ✅ No critical errors in console

---

**Need Help?** See `DEPLOYMENT_GUIDE.md` for detailed troubleshooting.
