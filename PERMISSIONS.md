# PWA Permission Handling System

## Overview

The DotV app now includes a comprehensive permission handling system that provides a smooth user experience for requesting camera and microphone permissions, especially when installed as a PWA.

## Features

### 1. **Smart Permission Request UI**
- Beautiful modal that explains why permissions are needed
- Shows feature benefits (HD Video, Crystal Clear Audio, Security)
- Context-aware messaging for PWA vs browser
- Auto-dismisses after 30 seconds

### 2. **Platform-Specific Instructions**
- **PWA**: Instructions to enable in device settings
- **iOS Safari**: Steps to allow via address bar
- **Android Chrome**: Steps via lock icon
- **Desktop Browser**: Instructions via address bar lock icon

### 3. **Permission States**
The system tracks and handles all permission states:
- `granted` - User has given permission
- `denied` - User has denied permission
- `prompt` - Haven't asked yet (or can be asked again)
- `unknown` - Can't determine status

### 4. **Enhanced Error Handling**
Specific error messages for different scenarios:
- **NotAllowedError** - Permission denied
- **NotFoundError** - No device found
- **NotReadableError** - Device in use
- **OverconstrainedError** - Auto-retry with basic constraints

## Files Added

1. **`public/js/permission-manager.js`**
   - Main permission management class
   - Permission checking and requesting
   - Platform detection
   - Permission state tracking

2. **`public/js/media-manager.js`** (Enhanced)
   - Integrated with permission manager
   - Platform-specific media constraints
   - Better error handling
   - Mobile camera switching support

3. **`public/css/permissions.css`**
   - Beautiful permission modal styling
   - Platform-specific adjustments
   - Dark mode support
   - Responsive design

## How It Works

### On App Load

1. Permission manager initializes
2. Checks current permission status
3. Sets up permission change listeners

### When Joining a Room

1. App checks if permissions are granted
2. If not, shows permission request modal
3. User clicks "Grant Permissions"
4. Browser/system shows native permission prompt
5. On grant, media stream is obtained
6. On deny, helpful instructions are shown

### Permission Request Flow

```
User joins room
    ↓
Check permissions
    ↓
Already granted? → Yes → Get media stream → Join call
    ↓
No
    ↓
Show permission modal
    ↓
User clicks "Grant Permissions"
    ↓
Browser shows native prompt
    ↓
User allows → Success!
User denies → Show instructions to enable manually
```

## Permission Modal Design

The permission modal includes:

- **Large icon** (📹) that bounces for attention
- **Clear title** - "Enable Camera & Microphone"
- **Explanation** - Why it's needed
- **Feature list** - Benefits (HD Video, Clear Audio, Secure)
- **Grant button** - Primary action
- **Not Now button** - Secondary action

## Platform-Specific Behavior

### Installed PWA

When running as an installed PWA:
- Permission prompts may not show automatically
- User may need to enable in system settings
- Clear instructions provided for:
  - iOS: Settings > DotV > Camera/Microphone
  - Android: Settings > Apps > DotV > Permissions
  - Desktop: App settings

### Browser

When running in a browser:
- Native permission prompt appears
- Instructions to use address bar icon if denied
- Option to "Remember this decision"

### Mobile Safari (iOS)

Special handling for iOS:
- May need to request "Mobile Website" mode
- Instructions to tap AA/lock icon
- Handles iOS 14+ permission model

## Error Recovery

### Permission Denied

When user denies permission:
1. Show helpful error message
2. Provide platform-specific instructions
3. Offer retry button
4. Link to browser/app settings if possible

### Device in Use

If camera/mic is in use:
1. Clear error message
2. Suggest closing other apps
3. Offer retry option

### Device Not Found

If no device found:
1. Check if device is connected
2. Suggest checking system settings
3. Fallback to voice-only mode if possible

## Testing

### Test Permission Flow

1. **Clear permissions:**
   ```javascript
   // In browser console
   localStorage.clear();
   location.reload();
   ```

2. **Test different states:**
   - Grant permission
   - Deny permission
   - Allow then revoke
   - Test on different platforms

### Test on Real Devices

- **iOS Device:** Test PWA install and permission flow
- **Android Device:** Test Chrome and PWA
- **Desktop:** Test browser permission prompts
- **PWA:** Install and test permission handling

## Debugging

Check permission status:

```javascript
// In browser console
permissionManager.getDebugInfo();
```

Check media stream info:

```javascript
// After media is initialized
mediaManager.getStreamInfo();
```

Check permission states:

```javascript
// Current permission states
permissionManager.permissions;
```

## Best Practices Implemented

1. **Progressive Enhancement**
   - Works without JS (basic HTML)
   - Better experience with permission manager
   - Graceful degradation

2. **User Privacy**
   - Clear explanation of why permissions needed
   - Only request when actually needed
   - Respect user's denial

3. **Accessibility**
   - Keyboard navigation
   - Screen reader support
   - Clear visual indicators

4. **Performance**
   - Lazy load permission checks
   - Cache permission state
   - Minimal re-renders

## Future Enhancements

Possible additions:
- [ ] Background blur permission request
- [ ] Screen recording permission
- [ ] Bluetooth device access
- [ ] Network status permission
- [ ] Permission persistence across sessions

## Troubleshooting

**Permission not being requested:**
- Check if browser blocks permission prompts
- Ensure HTTPS (required for permissions)
- Check browser console for errors
- Try clearing site data

**Permission denied and can't re-prompt:**
- User must manually enable in settings
- Provide clear instructions in error message
- Link to browser/app settings

**PWA permissions not working:**
- Uninstall and reinstall PWA
- Check device system settings
- Verify permissions in OS settings
- Try regular browser first

---

**Status:** Permission handling fully implemented ✅

**Last Updated:** 2026-03-17
