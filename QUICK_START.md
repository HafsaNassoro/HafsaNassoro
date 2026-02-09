# Quick Start Guide - Signaling Server

## Installation (One-time setup)

1. **Open terminal/command prompt** in the project directory

2. **Install Node.js dependencies:**
   ```bash
   npm install
   ```

   This will install:
   - `express` - Web server framework
   - `socket.io` - Real-time communication library
   - `nodemon` (dev) - Auto-restart during development

## Running the Server

### Option 1: Standard Start
```bash
npm start
```

### Option 2: Development Mode (auto-restart on file changes)
```bash
npm run dev
```

### Option 3: Custom Port
```bash
PORT=8080 npm start
```

## Verify Server is Running

You should see:
```
========================================
WebRTC Signaling Server
========================================
Server running on http://localhost:3000
Socket.IO server ready for connections
========================================
```

## Testing the Server

1. **Start the server** (see above)

2. **Open your browser** and navigate to:
   ```
   http://localhost:3000
   ```
   You should see the dashboard page.

3. **Open browser console** (F12) to see connection logs

4. **Test with multiple tabs:**
   - Open two browser tabs
   - Both navigate to: `http://localhost:3000/meeting.html?id=TEST01`
   - Check console for Socket.IO connection messages

## Common Commands

```bash
# Install dependencies
npm install

# Start server
npm start

# Start in development mode
npm run dev

# Stop server
Ctrl + C (or Cmd + C on Mac)
```

## Troubleshooting

### Port Already in Use
If port 3000 is busy, use a different port:
```bash
PORT=3001 npm start
```

### Module Not Found
If you see "Cannot find module", run:
```bash
npm install
```

### Connection Refused
- Make sure the server is running
- Check the port number matches
- Verify firewall isn't blocking the connection

## Next Steps

1. ✅ Server is running
2. Integrate Socket.IO client in `meeting.js`
3. Implement WebRTC peer connections
4. Test video/audio between participants

See `SIGNALING_SERVER.md` for detailed documentation.
