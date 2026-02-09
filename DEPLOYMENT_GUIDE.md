# Deployment Guide - Video Conferencing System

This guide will help you deploy your video conferencing system to a public URL so multiple users can test it.

## Table of Contents

1. [Overview](#overview)
2. [Option 1: Railway (Recommended)](#option-1-railway-recommended)
3. [Option 2: Render](#option-2-render)
4. [Option 3: Glitch](#option-3-glitch)
5. [Testing Your Deployment](#testing-your-deployment)
6. [Troubleshooting](#troubleshooting)

---

## Overview

Your video conferencing system consists of:
- **Backend**: Node.js signaling server (`server.js`) using Socket.IO
- **Frontend**: HTML/CSS/JS files served as static files

The good news: Your `server.js` already serves static files, so you can deploy everything together on a single platform!

**Important**: WebRTC requires HTTPS for camera/microphone access. All recommended platforms provide HTTPS automatically.

---

## Option 1: Railway (Recommended)

Railway is free for small projects and very beginner-friendly.

### Step 1: Prepare Your Code

1. Make sure your code is in a Git repository:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   ```

2. Push to GitHub (create a new repository if needed):
   ```bash
   git remote add origin https://github.com/yourusername/your-repo.git
   git push -u origin main
   ```

### Step 2: Deploy to Railway

1. **Sign up for Railway**:
   - Go to [railway.app](https://railway.app)
   - Sign up with GitHub (easiest option)

2. **Create a New Project**:
   - Click "New Project"
   - Select "Deploy from GitHub repo"
   - Choose your repository
   - Railway will automatically detect it's a Node.js project

3. **Configure Environment Variables** (Optional):
   - Go to your project → Settings → Variables
   - Add if needed:
     - `NODE_ENV=production`
     - `FRONTEND_URL=*` (or your specific frontend URL)

4. **Deploy**:
   - Railway will automatically:
     - Install dependencies (`npm install`)
     - Start the server (`npm start`)
     - Assign a public URL (e.g., `your-app.railway.app`)

5. **Get Your Public URL**:
   - Go to your project → Settings → Domains
   - Copy your Railway-provided domain (e.g., `video-conferencing-production.up.railway.app`)
   - This URL will have HTTPS automatically!

### Step 3: Update Frontend (If Needed)

The code is already configured to auto-detect the server URL. However, if you need to manually set it:

1. Open `js/meeting.js`
2. The `getSignalingServerUrl()` function automatically detects the server
3. If your frontend and backend are on the same domain (Railway serves both), it will work automatically!

### Step 4: Test

1. Open your Railway URL in a browser
2. You should see the dashboard
3. Start a meeting and test with a friend!

---

## Option 2: Render

Render offers a free tier with automatic HTTPS.

### Step 1: Prepare Your Code

Same as Railway - make sure your code is in a Git repository.

### Step 2: Deploy to Render

1. **Sign up for Render**:
   - Go to [render.com](https://render.com)
   - Sign up with GitHub

2. **Create a New Web Service**:
   - Click "New" → "Web Service"
   - Connect your GitHub repository
   - Select your repository

3. **Configure the Service**:
   - **Name**: `video-conferencing-server` (or any name)
   - **Environment**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Plan**: Free (for testing)

4. **Environment Variables** (Optional):
   - Add in the Environment section:
     - `NODE_ENV=production`
     - `FRONTEND_URL=*`

5. **Deploy**:
   - Click "Create Web Service"
   - Render will build and deploy
   - You'll get a URL like `your-app.onrender.com`

6. **Get Your Public URL**:
   - Your service will have a URL like `video-conferencing-server.onrender.com`
   - HTTPS is automatic!

### Step 3: Test

Same as Railway - open the URL and test!

---

## Option 3: Glitch

Glitch is great for quick prototypes and is very beginner-friendly.

### Step 1: Import to Glitch

1. **Sign up for Glitch**:
   - Go to [glitch.com](https://glitch.com)
   - Sign up (free)

2. **Create a New Project**:
   - Click "New Project" → "Import from GitHub"
   - Enter your repository URL
   - Or click "New Project" → "Hello Node" and upload files manually

3. **Configure**:
   - Glitch automatically detects `package.json`
   - Your `server.js` will run automatically

4. **Get Your URL**:
   - Glitch gives you a URL like `your-project.glitch.me`
   - HTTPS is automatic!

### Step 2: Update Code (If Needed)

Glitch uses port 3000 by default, so your code should work as-is.

### Step 3: Test

Open your Glitch URL and test!

**Note**: Glitch free tier may sleep after inactivity. Consider upgrading or using Railway/Render for production.

---

## Testing Your Deployment

### Test 1: Basic Functionality

1. **Open your deployed URL** in Browser 1
2. You should see the dashboard
3. Click "Start Meeting"
4. Allow camera/microphone permissions
5. Note the meeting ID

### Test 2: Multiple Users

1. **Open the same URL** in Browser 2 (or share with a friend)
2. Enter the meeting ID from Test 1
3. Click "Join Meeting"
4. Allow camera/microphone permissions
5. **Expected**: Both browsers should show each other's video!

### Test 3: Connection Status

1. Open browser console (F12)
2. Look for:
   - "Connected to meeting server" message
   - No CORS errors
   - WebRTC connection logs

### Test 4: HTTPS Verification

1. Check the URL bar - it should show a lock icon (🔒)
2. The URL should start with `https://`
3. If it shows `http://`, camera/microphone won't work!

---

## Troubleshooting

### Issue: "Cannot connect to server"

**Possible Causes**:
- Server not running
- Wrong URL in frontend code
- CORS issues

**Solutions**:
1. Check server logs on your hosting platform
2. Verify the URL in browser console
3. Check that `SIGNALING_SERVER_URL` is correct
4. For Railway/Render, make sure the service is running (not sleeping)

### Issue: Camera/Microphone Not Working

**Possible Causes**:
- Not using HTTPS
- Browser permissions denied
- WebRTC not supported

**Solutions**:
1. **MUST use HTTPS** - WebRTC requires secure context
2. Check browser permissions (Settings → Privacy → Camera/Microphone)
3. Try a different browser (Chrome, Firefox, Edge)
4. Check browser console for errors

### Issue: "CORS Error" in Console

**Possible Causes**:
- Frontend and backend on different domains
- CORS not configured correctly

**Solutions**:
1. If frontend and backend are on the same domain (Railway/Render serve both), this shouldn't happen
2. If using separate frontend (Netlify/Vercel), update `FRONTEND_URL` environment variable
3. Check `server.js` CORS configuration

### Issue: Connection Works But No Video

**Possible Causes**:
- WebRTC connection not established
- ICE candidates not exchanged
- Firewall/NAT issues

**Solutions**:
1. Check browser console for WebRTC errors
2. Check connection state: `peerConnection.connectionState`
3. For production, consider adding TURN servers (for NAT traversal)
4. Test with users on the same network first

### Issue: Server Goes to Sleep (Render Free Tier)

**Solution**:
- First request after inactivity may take 30-60 seconds
- Consider upgrading to paid plan
- Or use Railway (better free tier)

### Issue: Port Already in Use (Local Testing)

**Solution**:
- Change `PORT` in `.env` file
- Or kill the process using port 3000:
  ```bash
  # Windows
  netstat -ano | findstr :3000
  taskkill /PID <PID> /F
  
  # Mac/Linux
  lsof -ti:3000 | xargs kill
  ```

---

## Environment Variables Reference

### `PORT`
- **Default**: `3000`
- **Description**: Port the server listens on
- **Hosting platforms**: Usually set automatically

### `NODE_ENV`
- **Default**: `development`
- **Production**: `production`
- **Description**: Environment mode

### `FRONTEND_URL`
- **Default**: `*` (allows all origins)
- **Production**: Your frontend URL (e.g., `https://your-app.railway.app`)
- **Multiple origins**: Comma-separated (e.g., `https://app1.com,https://app2.com`)
- **Description**: CORS allowed origins

---

## Production Checklist

Before sharing with users:

- [ ] HTTPS is enabled (automatic on all platforms)
- [ ] Server is running and accessible
- [ ] CORS is configured correctly
- [ ] Environment variables are set
- [ ] Tested with 2+ users
- [ ] Camera/microphone permissions work
- [ ] Video/audio quality is acceptable
- [ ] Error handling works (user leaves, connection fails, etc.)

---

## Next Steps

### For Better Performance

1. **Add TURN Servers**: For users behind strict firewalls
   - Use services like Twilio, Xirsys, or self-hosted
   - Update `rtcConfiguration` in `meeting.js`

2. **Monitor Usage**: 
   - Check server logs for errors
   - Monitor connection counts
   - Set up alerts for failures

3. **Scale for More Users**:
   - Current mesh topology works for 2-8 users
   - For 10+ users, consider SFU architecture

### Security Considerations

1. **Rate Limiting**: Prevent abuse
2. **Authentication**: Add user login (optional)
3. **Meeting ID Validation**: Already implemented
4. **HTTPS Only**: Already enforced by browsers for WebRTC

---

## Quick Reference: Platform Comparison

| Platform | Free Tier | HTTPS | Auto-Deploy | Best For |
|----------|-----------|-------|-------------|----------|
| **Railway** | ✅ Generous | ✅ Auto | ✅ Yes | Production |
| **Render** | ✅ Limited | ✅ Auto | ✅ Yes | Production |
| **Glitch** | ✅ Yes | ✅ Auto | ✅ Yes | Prototyping |

**Recommendation**: Start with **Railway** for the best free tier experience.

---

## Support

If you encounter issues:

1. Check browser console for errors
2. Check server logs on your hosting platform
3. Verify HTTPS is enabled
4. Test with different browsers
5. Check WebRTC compatibility: [caniuse.com/rtcpeerconnection](https://caniuse.com/rtcpeerconnection)

---

## Summary

Your video conferencing system is now deployed and accessible via a public URL! 

**Key Points**:
- ✅ Server serves both frontend and backend
- ✅ HTTPS is automatic on all platforms
- ✅ Code auto-detects server URL
- ✅ Ready for multiple users to test

Share your URL with friends and start video conferencing! 🎥
