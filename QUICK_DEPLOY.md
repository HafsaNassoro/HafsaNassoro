# Quick Deployment Guide

## 🚀 Fastest Way to Deploy (Railway - 5 minutes)

### Prerequisites
- GitHub account
- Code pushed to GitHub repository

### Steps

1. **Go to Railway**: [railway.app](https://railway.app)
2. **Sign up** with GitHub
3. **New Project** → **Deploy from GitHub repo**
4. **Select your repository**
5. **Wait for deployment** (2-3 minutes)
6. **Copy your URL** from Settings → Domains
7. **Done!** Your app is live at `https://your-app.railway.app`

### That's it! 

Your server automatically:
- ✅ Serves frontend files (HTML, CSS, JS)
- ✅ Runs the signaling server
- ✅ Provides HTTPS (required for WebRTC)
- ✅ Handles WebSocket connections

---

## 🧪 Testing

1. Open your Railway URL in Browser 1
2. Click "Start Meeting" → Note the meeting ID
3. Open the same URL in Browser 2 (or share with a friend)
4. Enter the meeting ID → Click "Join Meeting"
5. Both should see each other's video! 🎥

---

## ⚠️ Important Notes

- **HTTPS is automatic** - Required for camera/microphone access
- **No code changes needed** - The app auto-detects the server URL
- **Free tier** - Railway gives you $5/month free credit

---

## 🆘 Having Issues?

See `DEPLOYMENT_GUIDE.md` for:
- Detailed troubleshooting
- Alternative platforms (Render, Glitch)
- Environment variable configuration
- Common problems and solutions

---

## 📝 What Changed?

The code was updated to:
- Auto-detect server URL (works in development and production)
- Handle CORS properly for production
- Use environment variables for configuration
- Serve frontend and backend together

No manual configuration needed! 🎉
