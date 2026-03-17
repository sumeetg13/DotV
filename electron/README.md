# DotV Desktop App (Electron)

This directory contains the Electron wrapper for creating native desktop applications of DotV.

## Setup

### 1. Install Electron Dependencies

```bash
# From the root directory
npm run install:electron

# Or directly in the electron directory
cd electron
npm install
```

### 2. Run the Development Server

In one terminal, start the DotV server:

```bash
npm start
```

### 3. Run the Electron App

In another terminal, start the Electron app:

```bash
npm run electron:dev
```

## Development

### Development Mode

The Electron app will connect to your local development server at `http://localhost:3000` and automatically reload when you make changes.

```bash
npm run electron:dev
```

### Building for Production

#### Build for Current Platform

```bash
npm run electron:build
```

#### Build for Specific Platforms

```bash
# Windows
npm run electron:build:win

# macOS
npm run electron:build:mac

# Linux
npm run electron:build:linux
```

#### Create Distribution Packages

```bash
npm run electron:dist
```

This will create installers in the `electron/dist` directory.

## File Structure

```
electron/
├── main.js           # Main Electron process
├── preload.js        # Preload script for security
├── package.json      # Electron dependencies and build config
├── build/            # Build resources (icons, etc.)
│   ├── icon.icns     # macOS icon
│   ├── icon.ico      # Windows icon
│   └── icon.png      # Linux icon
└── README.md         # This file
```

## Build Requirements

### Windows

- Windows 10 or later
- Node.js 18 or later
- Windows Build Tools (if building on Windows)

### macOS

- macOS 10.15 (Catalina) or later
- Xcode Command Line Tools
- Node.js 18 or later

### Linux

- Any modern Linux distribution
- Node.js 18 or later
- libgtk-3-0, libnotify4, libnss3, libxss1, libxtst6, xauth, libasound2

## Adding Icons

Place your app icons in the `electron/build/` directory:

- **macOS**: `icon.icns` (512x512px minimum)
- **Windows**: `icon.ico` (256x256px minimum)
- **Linux**: `icon.png` (512x512px minimum)

You can generate these from a single SVG or PNG using tools like:

- [icon-gen](https://www.npmjs.com/package/icon-gen)
- [electron-icon-builder](https://www.npmjs.com/package/electron-icon-builder)

## Code Signing

### macOS

To sign your macOS app:

1. Get a Developer ID certificate from Apple
2. Set the following environment variables:
   ```bash
   export APPLE_ID="your@apple.id"
   export APPLE_ID_PASSWORD="your-app-specific-password"
   export APPLE_TEAM_ID="your-team-id"
   ```
3. Update `electron/package.json` with your entitlements

### Windows

To sign your Windows app:

1. Get a code signing certificate
2. Update `electron/package.json` with your certificate details

## Distribution

### GitHub Releases

The app is configured to publish to GitHub Releases. To enable:

1. Create a GitHub personal access token with `repo` scope
2. Set the `GH_TOKEN` environment variable
3. Run `npm run electron:dist`

### Manual Distribution

Built installers will be in the `electron/dist` directory. Distribute these files through your preferred channels.

## Platform-Specific Features

### macOS

- Custom title bar (optional)
- Native menu bar
- Touch Bar support (can be added)
- Handoff support (can be added)

### Windows

- Native window controls
- Taskbar integration
- System tray icon (can be added)
- Auto-start option (can be added)

### Linux

- AppImage for universal distribution
- Debian package for Debian/Ubuntu
- RPM package for Fedora/openSUSE
- System tray icon (can be added)

## Security

The Electron app uses:

- Context isolation for secure communication
- Sandboxed renderer process
- Node integration disabled
- Content Security Policy
- Safe navigation to external links

## Troubleshooting

### App won't start

- Ensure the DotV server is running on port 3000
- Check the console for error messages
- Verify all dependencies are installed

### Build fails

- Ensure you have the required build tools for your platform
- Try clearing the `electron/node_modules` and `electron/dist` directories
- Check that your Node.js version is compatible

### Icons not showing

- Verify icon files are in the correct location
- Check that file formats are correct
- Ensure icons meet minimum size requirements

## Resources

- [Electron Documentation](https://www.electronjs.org/docs)
- [electron-builder Documentation](https://www.electron.build/)
- [Electron Security Guidelines](https://www.electronjs.org/docs/tutorial/security)
