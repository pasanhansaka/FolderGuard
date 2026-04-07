const { app, BrowserWindow, ipcMain, Menu, Tray, dialog, shell, systemPreferences } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const passwordManager = require('./passwordManager');
const lockManager = require('./lockManager');
const encryptionManager = require('./encryptionManager');
const watcher = require('./watcher');

let mainWindow;
let popupWindow;
let tray = null;
let isQuitting = false;

// Relock timer storage
const relockTimers = {};

let loginWindow;

async function createLoginWindow() {
    loginWindow = new BrowserWindow({
        width: 650,
        height: 400,
        frame: false,
        resizable: false,
        center: true,
        show: false,
        icon: path.join(__dirname, 'icon.png'),
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });
    
    loginWindow.loadFile('src/login/login.html');
    loginWindow.once('ready-to-show', () => {
        loginWindow.show();
    });
}

async function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1100,
        height: 750,
        backgroundColor: '#f2f4f7', // Default to light mode background
        frame: false, // Make it look modern like the reference
        show: false,
        icon: path.join(__dirname, 'icon.png'),
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    mainWindow.loadFile('src/dashboard/index.html');

    mainWindow.on('close', (event) => {
        if (!isQuitting) {
            event.preventDefault();
            mainWindow.hide();
            return false;
        }
    });

    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });
}

function createPopupWindow() {
    popupWindow = new BrowserWindow({
        width: 450,
        height: 320,
        frame: false,
        alwaysOnTop: true,
        resizable: false,
        show: false,
        skipTaskbar: true,
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        }
    });

    popupWindow.loadFile('src/popup/popup.html');
}

function createTray() {
    tray = new Tray(path.join(__dirname, 'icon.png'));
    const contextMenu = Menu.buildFromTemplate([
        { label: 'Open FolderGuard v3.0', click: () => { if (mainWindow) mainWindow.show() } },
        { label: 'System Lockdown', click: async () => {
            const items = passwordManager.getProtectedItems();
            for (const item of items) {
                await lockManager.lock(item.path, item.permissions);
                passwordManager.updateItemStatus(item.path, 'locked');
            }
            if (mainWindow) mainWindow.webContents.send('refresh-items');
        }},
        { type: 'separator' },
        { label: 'Exit', click: () => {
            isQuitting = true;
            app.quit();
        }}
    ]);
    tray.setToolTip('FolderGuard - Secure File System');
    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => { if (mainWindow) mainWindow.show() });
}

const registryManager = require('./registryManager');

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
    app.quit();
} else {
    app.on('second-instance', (event, commandLine, workingDirectory) => {
        // Someone tried to run a second instance, we should focus our window
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
        
        handleCommandLineArgs(commandLine);
    });

    app.whenReady().then(async () => {
        // Enforce default run-on-startup securely if it's the first time running (no master pwd yet)
        const hasMaster = await passwordManager.getMasterPassword();
        if (!hasMaster) {
            app.setLoginItemSettings({
                openAtLogin: true,
                path: app.getPath('exe')
            });
        }

        // Start with strictly the login window.
        createLoginWindow();
        
        // Ensure standard context menu entry mapping is active for FolderGuard Config
        registryManager.installContextMenu();
        
        // Handle initial CLI args
        if (process.argv.length > 1) {
            handleCommandLineArgs(process.argv);
        }
    });
}

function handleCommandLineArgs(args) {
    const targetArg = args.find(a => a.startsWith('--target='));
    if (!targetArg) return;
    
    const targetPath = targetArg.split('=')[1];
    if (!targetPath) return;

    const items = passwordManager.getProtectedItems();
    const item = items.find(i => targetPath.toLowerCase().includes(i.path.toLowerCase()));
    
    if (item && item.status === 'locked') {
        // Trigger unlock popup for the item
        if (popupWindow && !popupWindow.isVisible()) {
            popupWindow.webContents.send('show-popup', item);
            popupWindow.show();
            popupWindow.center();
        }
    } else {
        // It's not locked. Focus main window so they can secure it.
        // In a more complex integration, we could pass this directly to the add modal
        if (mainWindow && !mainWindow.isVisible() && !loginWindow) {
            mainWindow.show();
        }
    }
}

// ---------- LOGIN & APP FLOW IPC ----------
ipcMain.handle('check-master-password', async () => {
    const pwd = await passwordManager.getMasterPassword();
    return !!pwd;
});

ipcMain.handle('set-master-password', async (event, pwd) => {
    await passwordManager.setMasterPassword(pwd);
    return true;
});

ipcMain.handle('verify-master-password', async (event, pwd) => {
    const stored = await passwordManager.getMasterPassword();
    return stored === pwd;
});

ipcMain.handle('get-master-auth-type', () => {
    return passwordManager.getMasterAuthType();
});

ipcMain.handle('set-master-auth-type', async (event, type) => {
    passwordManager.setMasterAuthType(type);
    return true;
});

ipcMain.handle('verify-biometric', async () => {
    if (process.platform === 'darwin') {
        if (!systemPreferences.canPromptTouchID()) {
            return { success: false, message: 'Touch ID is not available or not configured on this Mac.' };
        }
        try {
            await systemPreferences.promptTouchID('Allow FolderGuard to verify your identity');
            return { success: true };
        } catch (e) {
            return { success: false, message: 'Verification failed or cancelled.' };
        }
    }

    if (process.platform === 'win32') {
        return new Promise((resolve) => {
            // Use PowerShell to trigger the native Windows Hello UserConsentVerifier
            const psScript = `
                Add-Type -AssemblyName System.Runtime.WindowsRuntime;
                $asTask = [System.WindowsRuntimeSystemExtensions, System.Runtime.WindowsRuntime, ContentType=WindowsRuntime].GetMethod('AsTask', [Windows.Foundation.IAsyncOperation\`1]);
                $operation = [Windows.Security.Credentials.UI.UserConsentVerifier, Windows.Security.Credentials.UI, ContentType=WindowsRuntime]::RequestVerificationAsync('Allow FolderGuard to verify your identity');
                $task = $asTask.MakeGenericMethod([Windows.Security.Credentials.UI.UserConsentVerificationResult]).Invoke($null, @($operation));
                $task.Wait();
                $task.Result
            `.replace(/\n/g, ' ');

            exec(`powershell -Command "${psScript}"`, (err, stdout) => {
                if (err) {
                    console.error('Biometric Error:', err);
                    return resolve({ success: false, message: 'Windows Hello service error' });
                }
                const result = stdout.trim();
                if (result === 'Allowed') {
                    resolve({ success: true });
                } else if (result === 'NotConfiguredForUser') {
                    resolve({ success: false, message: 'Windows Hello is not set up on this PC.' });
                } else {
                    resolve({ success: false, message: 'Verification failed or cancelled.' });
                }
            });
        });
    }

    return { success: false, message: 'Biometrics not supported on this platform.' };
});

ipcMain.on('exit-app-completely', () => {
    isQuitting = true;
    app.quit();
});

ipcMain.on('resize-login-window', (event, height) => {
    if (loginWindow && !loginWindow.isDestroyed()) {
        const [width] = loginWindow.getSize();
        loginWindow.setSize(width, height, true);
    }
});

ipcMain.on('login-success', async () => {
    if (loginWindow) {
        loginWindow.close();
        loginWindow = null;
    }
    
    // Now launch the full application
    const items = passwordManager.getProtectedItems();
    watcher.start(items);
    createWindow();
    createPopupWindow();
    createTray();

    watcher.on('access-attempt', (item) => {
        if (popupWindow && !popupWindow.isVisible()) {
            popupWindow.webContents.send('show-popup', item);
            popupWindow.setAlwaysOnTop(true, 'screen-saver');
            popupWindow.show();
            popupWindow.focus();
            app.focus({ steal: true });
            popupWindow.center();
        }
    });
});

// ---------- WINDOW CONTROLS IPC ----------
ipcMain.on('window-minimize', () => { if (mainWindow) mainWindow.minimize(); });
ipcMain.on('window-maximize', () => { 
    if (mainWindow) {
        if (mainWindow.isMaximized()) mainWindow.unmaximize();
        else mainWindow.maximize();
    }
});
ipcMain.on('window-close', () => { if (mainWindow) mainWindow.close(); });


// IPC Handlers v2.0
ipcMain.handle('get-items', () => {
    return passwordManager.getProtectedItems();
});

ipcMain.handle('select-item', async (event, type) => {
    const properties = type === 'folder' ? ['openDirectory'] : ['openFile'];
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, { properties });
    if (canceled) return null;
    return filePaths[0];
});

ipcMain.handle('save-item', async (event, { itemPath, type, password, permissions, isEncrypted, isHidden, authType }) => {
    const success = await passwordManager.addItem(itemPath, type, password, permissions, isEncrypted, isHidden, authType);
    if (success) {
        // 1. Encrypt if requested
        if (isEncrypted) {
            if (type === 'folder') await encryptionManager.processFolder(itemPath, password, 'encrypt');
            else await encryptionManager.encryptFile(itemPath, password);
        }
        // 2. Lock with permissions
        await lockManager.lock(itemPath, permissions, isHidden);
        watcher.updateFolders(passwordManager.getProtectedItems());
    }
    return success;
});

ipcMain.handle('unlock-item', async (event, { path: itemPath, password }) => {
    const storedHash = await passwordManager.getItemPassword(itemPath);
    if (storedHash === password) {
        const items = passwordManager.getProtectedItems();
        const item = items.find(i => i.path === itemPath);

        // 1. Remove OS Lock
        await lockManager.unlock(itemPath);

        // 2. Decrypt if needed
        if (item && item.isEncrypted) {
            if (item.type === 'folder') await encryptionManager.processFolder(itemPath, password, 'decrypt');
            else await encryptionManager.decryptFile(itemPath + '.fg', password);
        }

        passwordManager.updateItemStatus(itemPath, 'unlocked');
        shell.openPath(itemPath);

        // Auto-relock (30s)
        if (relockTimers[itemPath]) clearTimeout(relockTimers[itemPath]);
        relockTimers[itemPath] = setTimeout(async () => {
            if (item.isEncrypted) {
                if (item.type === 'folder') await encryptionManager.processFolder(itemPath, password, 'encrypt');
                else await encryptionManager.encryptFile(itemPath, password);
            }
            await lockManager.lock(itemPath, item.permissions, item.isHidden);
            passwordManager.updateItemStatus(itemPath, 'locked');
            if (mainWindow) mainWindow.webContents.send('refresh-items');
            delete relockTimers[itemPath];
        }, 30000);

        return { success: true };
    }
    return { success: false, message: 'Invalid Security Password' };
});

ipcMain.handle('update-permissions', async (event, { path: itemPath, permissions }) => {
    const items = passwordManager.getProtectedItems();
    const item = items.find(i => i.path === itemPath);
    if (!item) return false;

    // 1. unlock the item entirely first
    await lockManager.unlock(itemPath);
    
    // 2. update in memory
    item.permissions = permissions;
    passwordManager.saveProtectedItems(items);

    // 3. Relock with new permissions
    await lockManager.lock(itemPath, permissions, item.isHidden);
    return true;
});

ipcMain.handle('lock-item', async (event, itemPath) => {
    const items = passwordManager.getProtectedItems();
    const item = items.find(i => i.path === itemPath);
    const password = await passwordManager.getItemPassword(itemPath);

    if (item.isEncrypted) {
        if (item.type === 'folder') await encryptionManager.processFolder(itemPath, password, 'encrypt');
        else await encryptionManager.encryptFile(itemPath, password);
    }
    
    await lockManager.lock(itemPath, item.permissions, item.isHidden);
    passwordManager.updateItemStatus(itemPath, 'locked');
    return true;
});

ipcMain.handle('remove-item', async (event, itemPath) => {
    const items = passwordManager.getProtectedItems();
    const item = items.find(i => i.path === itemPath);
    const password = await passwordManager.getItemPassword(itemPath);

    await lockManager.unlock(itemPath);
    
    if (item && item.isEncrypted) {
        try {
            if (item.type === 'folder') await encryptionManager.processFolder(itemPath, password, 'decrypt');
            else await encryptionManager.decryptFile(itemPath + '.fg', password);
        } catch (e) { console.error('Decryption failed on remove', e); }
    }

    await passwordManager.removeItem(itemPath);
    watcher.updateFolders(passwordManager.getProtectedItems());
    return true;
});

ipcMain.on('close-popup', () => { popupWindow.hide(); });

// Auto-start
ipcMain.on('toggle-autostart', (event, value) => {
    app.setLoginItemSettings({
        openAtLogin: value,
        path: app.getPath('exe')
    });
});
