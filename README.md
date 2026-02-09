# Video Conferencing Dashboard

A clean, minimal dashboard UI for a browser-based video conferencing system.

## Design Explanation

### Design Philosophy
- **Minimalist**: Clean interface with clear visual hierarchy
- **User-Centric**: Prominent call-to-action buttons and intuitive flow
- **Responsive**: Adapts seamlessly from desktop to mobile devices
- **Extensible**: Well-structured codebase ready for WebRTC integration

### Visual Design
- **Color Scheme**: Blue primary (#4a90e2) for main actions, green secondary (#50c878) for join actions
- **Layout**: Centered card-based design with clear sections
- **Typography**: System font stack for optimal performance and readability
- **Spacing**: Consistent spacing units using CSS variables for easy maintenance

### User Flow
1. User lands on dashboard
2. Two clear options: Start Meeting or Join Meeting
3. Start Meeting: One-click to create new room
4. Join Meeting: Enter 6-character meeting ID
5. Recorded Videos: Placeholder section for future recordings

## Folder Structure

```
Video conferencing/
├── index.html          # Main HTML structure
├── css/
│   └── style.css      # All styling and responsive design
├── js/
│   └── dashboard.js   # Dashboard logic and event handlers
└── README.md          # This file
```

## File Descriptions

### index.html
- Semantic HTML5 structure
- Accessible form elements
- Clear section separation (header, main, footer)
- Placeholder content for recorded videos section

### css/style.css
- CSS variables for easy theming
- Mobile-first responsive design
- Smooth transitions and hover effects
- Organized with clear section comments

### js/dashboard.js
- Modular function structure
- Input validation and formatting
- Event handlers for user interactions
- Extension points marked with TODO comments
- Visual feedback system for user actions

## Features

### ✅ Implemented
- Start Meeting button with meeting ID generation
- Join Meeting form with input validation
- Real-time meeting ID formatting (uppercase, alphanumeric)
- Visual feedback for user actions
- Responsive layout (desktop, tablet, mobile)
- Accessible form elements and keyboard navigation

### 🔄 Ready for Extension
- WebRTC meeting room integration (TODO comments in code)
- Backend API integration points
- Recorded videos loading functionality
- User session management

## Usage

1. Open `index.html` in a modern web browser
2. Click "Start Meeting" to create a new meeting room
3. Or enter a meeting ID and click "Join" to join an existing meeting

## Browser Support

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

## Next Steps for Integration

1. **Backend Integration**: Replace TODO comments in `dashboard.js` with actual API calls
2. **WebRTC Setup**: Connect meeting creation/joining to WebRTC peer connection logic
3. **Routing**: Implement client-side routing for meeting rooms (e.g., `/meeting/:id`)
4. **Recordings**: Implement backend API and frontend rendering for recorded videos
5. **Authentication**: Add user authentication if required
6. **Error Handling**: Enhance error handling for network failures

## Code Comments

All files include comprehensive comments explaining:
- Purpose of each section
- Function parameters and return values
- Integration points for future development
- Design decisions and rationale
