/**
 * DotV Desktop App - Preload Script
 * Secure bridge between main process and renderer
 */

const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
    // App info
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),
    getPlatform: () => ipcRenderer.invoke('get-platform'),

    // Window controls
    minimizeWindow: () => ipcRenderer.invoke('minimize-window'),
    maximizeWindow: () => ipcRenderer.invoke('maximize-window'),
    closeWindow: () => ipcRenderer.invoke('close-window'),
    setTitle: (title) => ipcRenderer.invoke('set-title', title),

    // Dialogs
    showMessageBox: (options) => ipcRenderer.invoke('show-message-box', options),

    // External links
    openExternalLink: (url) => ipcRenderer.invoke('open-external-link', url),

    // Theme
    onThemeChanged: (callback) => ipcRenderer.on('theme-changed', (event, isDark) => callback(isDark)),

    // Room management (from main process shortcuts)
    onNewRoom: (callback) => ipcRenderer.on('new-room', callback),
    onJoinRoom: (callback) => ipcRenderer.on('join-room', callback),

    // Platform detection
    isDesktop: true,
    isMac: process.platform === 'darwin',
    isWindows: process.platform === 'win32',
    isLinux: process.platform === 'linux'
});

// Log that preload has loaded
console.log('DotV preload script loaded');
