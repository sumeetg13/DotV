/**
 * DotV Desktop App - Main Process
 * Electron main process for the DotV desktop application
 */

const { app, BrowserWindow, ipcMain, Menu, shell, dialog, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');

// Keep a global reference of the window object
let mainWindow = null;
const isDev = process.argv.includes('--dev');

// Development server URL (change to your local development server)
const DEV_SERVER_URL = 'http://localhost:3000';
// Production URL (when packaged, will serve from local files)
const PRODUCTION_URL = `file://${path.join(__dirname, '../public/index.html')}`;

/**
 * Create the main application window
 */
function createWindow() {
    // Determine the URL to load
    const url = isDev ? DEV_SERVER_URL : PRODUCTION_URL;

    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 800,
        minHeight: 600,
        backgroundColor: '#FFFFFF',
        show: false, // Don't show until ready
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            enableRemoteModule: false,
            nodeIntegration: false,
            sandbox: true,
            webSecurity: true,
            allowRunningInsecureContent: false
        }
    });

    // Load the app
    mainWindow.loadURL(url);

    // Show window when ready
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();

        // Open DevTools in development
        if (isDev) {
            mainWindow.webContents.openDevTools();
        }
    });

    // Handle navigation
    mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
        const parsedUrl = new URL(navigationUrl);

        // Allow navigation within the app
        if (parsedUrl.origin === new URL(url).origin) {
            return;
        }

        // Open external links in the default browser
        event.preventDefault();
        shell.openExternal(navigationUrl);
    });

    // Handle new window creation
    mainWindow.webContents.setWindowOpenHandler(({ url }) => {
        // Open external links in the default browser
        shell.openExternal(url);
        return { action: 'deny' };
    });

    // Window state management
    mainWindow.on('close', (event) => {
        // Prevent close, hide to tray instead (optional)
        if (!app.isQuitting) {
            // Uncomment below to minimize to tray instead of closing
            // event.preventDefault();
            // mainWindow.hide();
        }
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });

    // Create application menu
    createMenu();
}

/**
 * Create the application menu
 */
function createMenu() {
    const template = [
        {
            label: 'DotV',
            submenu: [
                {
                    label: 'About DotV',
                    click: () => showAboutDialog()
                },
                { type: 'separator' },
                {
                    label: 'Check for Updates',
                    click: () => checkForUpdates()
                },
                { type: 'separator' },
                { role: 'quit' }
            ]
        },
        {
            label: 'File',
            submenu: [
                {
                    label: 'New Room',
                    accelerator: 'CmdOrCtrl+N',
                    click: () => mainWindow?.webContents.send('new-room')
                },
                {
                    label: 'Join Room',
                    accelerator: 'CmdOrCtrl+J',
                    click: () => mainWindow?.webContents.send('join-room')
                },
                { type: 'separator' },
                { role: 'close' }
            ]
        },
        {
            label: 'Edit',
            submenu: [
                { role: 'undo' },
                { role: 'redo' },
                { type: 'separator' },
                { role: 'cut' },
                { role: 'copy' },
                { role: 'paste' },
                { role: 'selectall' }
            ]
        },
        {
            label: 'View',
            submenu: [
                { role: 'reload' },
                { role: 'forceReload' },
                { role: 'toggleDevTools' },
                { type: 'separator' },
                { role: 'resetZoom' },
                { role: 'zoomIn' },
                { role: 'zoomOut' },
                { type: 'separator' },
                { role: 'togglefullscreen' },
                { type: 'separator' },
                {
                    label: 'Toggle Dark Mode',
                    accelerator: 'CmdOrCtrl+Shift+D',
                    click: () => {
                        nativeTheme.themeSource = nativeTheme.shouldUseDarkColors ? 'light' : 'dark';
                        mainWindow?.webContents.send('theme-changed', nativeTheme.shouldUseDarkColors);
                    }
                }
            ]
        },
        {
            label: 'Window',
            submenu: [
                { role: 'minimize' },
                { role: 'zoom' },
                { type: 'separator' },
                { role: 'front' }
            ]
        },
        {
            label: 'Help',
            submenu: [
                {
                    label: 'Documentation',
                    click: () => shell.openExternal('https://github.com/yourusumeetg13/DotV')
                },
                {
                    label: 'Report an Issue',
                    click: () => shell.openExternal('https://github.com/yourusumeetg13/DotV/issues')
                },
                { type: 'separator' },
                {
                    label: 'About DotV',
                    click: () => showAboutDialog()
                }
            ]
        }
    ];

    // macOS-specific menu adjustments
    if (process.platform === 'darwin') {
        template[0].submenu.push(
            { type: 'separator' },
            {
                label: 'Hide DotV',
                accelerator: 'Command+H',
                role: 'hide'
            },
            {
                label: 'Hide Others',
                accelerator: 'Command+Shift+H',
                role: 'hideOthers'
            },
            {
                label: 'Show All',
                role: 'unhide'
            }
        );

        // Window menu
        template[4].submenu = [
            { role: 'close' },
            { role: 'minimize' },
            { role: 'zoom' },
            { type: 'separator' },
            { role: 'front' }
        ];
    }

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}

/**
 * Show about dialog
 */
function showAboutDialog() {
    dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'About DotV',
        message: 'DotV',
        detail: `Voice & Video Communication Platform

Version: ${app.getVersion()}
A modern WebRTC-based communication platform optimized for local networks.

Built with Electron and WebRTC.`,
        buttons: ['OK']
    });
}

/**
 * Check for updates (placeholder)
 */
function checkForUpdates() {
    dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: 'Check for Updates',
        message: 'Check for Updates',
        detail: 'You are running the latest version of DotV.',
        buttons: ['OK']
    });
}

// IPC handlers
ipcMain.handle('get-app-version', () => {
    return app.getVersion();
});

ipcMain.handle('get-platform', () => {
    return process.platform;
});

ipcMain.handle('open-external-link', (event, url) => {
    shell.openExternal(url);
});

ipcMain.handle('show-message-box', async (event, options) => {
    const result = await dialog.showMessageBox(mainWindow, options);
    return result;
});

ipcMain.handle('minimize-window', () => {
    mainWindow?.minimize();
});

ipcMain.handle('maximize-window', () => {
    if (mainWindow?.isMaximized()) {
        mainWindow.unmaximize();
    } else {
        mainWindow?.maximize();
    }
});

ipcMain.handle('close-window', () => {
    mainWindow?.close();
});

ipcMain.handle('set-title', (event, title) => {
    mainWindow?.setTitle(title);
});

// Theme handling
nativeTheme.on('updated', () => {
    mainWindow?.webContents.send('theme-changed', nativeTheme.shouldUseDarkColors);
});

// App event handlers
app.on('ready', () => {
    createWindow();
});

app.on('window-all-closed', () => {
    // On macOS, keep app running even when all windows are closed
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

app.on('activate', () => {
    // On macOS, re-create window when dock icon is clicked
    if (mainWindow === null) {
        createWindow();
    }
});

app.on('before-quit', () => {
    app.isQuitting = true;
});

// Security: Prevent new window creation
app.on('web-contents-created', (event, contents) => {
    contents.on('will-navigate', (event, navigationUrl) => {
        const parsedUrl = new URL(navigationUrl);
        if (parsedUrl.origin !== 'file://') {
            event.preventDefault();
        }
    });
});

// Handle protocol for deep links (optional)
const defaultProtocol = 'dotv';
app.setAsDefaultProtocolClient(defaultProtocol);

app.on('open-url', (event, url) => {
    event.preventDefault();

    // Parse the URL and navigate to the appropriate room
    if (mainWindow) {
        mainWindow.focus();
        // Handle the URL (e.g., dotv://room/abc123)
        const roomId = url.replace(`${defaultProtocol}://`, '');
        mainWindow.webContents.send('join-room', roomId);
    }
});

console.log('DotV Desktop App started');
console.log('Development mode:', isDev);
