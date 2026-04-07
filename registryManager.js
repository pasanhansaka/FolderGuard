const { exec } = require('child_process');
const path = require('path');
const { app } = require('electron');

class RegistryManager {
    /**
     * Installs context menu options for FolderGuard
     */
    installContextMenu() {
        return new Promise((resolve) => {
            const exePath = app.getPath('exe');
            // Check if we are running in dev mode
            if (exePath.toLowerCase().includes('electron.exe')) return resolve(false);

            const iconPath = `"${exePath}"`;
            const command = `"${exePath}" --target="%1"`;

            // For Files
            const fileKey = `HKCR\\*\\shell\\FolderGuard`;
            const fileRegCmd = `reg add "${fileKey}" /v "Icon" /t REG_SZ /d ${iconPath} /f && reg add "${fileKey}" /ve /t REG_SZ /d "🔒 FolderGuard: Lock/Unlock" /f && reg add "${fileKey}\\command" /ve /t REG_SZ /d "${command}" /f`;

            // For Directories
            const dirKey = `HKCR\\Directory\\shell\\FolderGuard`;
            const dirRegCmd = `reg add "${dirKey}" /v "Icon" /t REG_SZ /d ${iconPath} /f && reg add "${dirKey}" /ve /t REG_SZ /d "🔒 FolderGuard: Lock/Unlock" /f && reg add "${dirKey}\\command" /ve /t REG_SZ /d "${command}" /f`;

            exec(`${fileRegCmd} && ${dirRegCmd}`, (err) => {
                if (err) console.error("Failed to add registry keys:", err);
                resolve(!err);
            });
        });
    }

    /**
     * Removes context menu options
     */
    uninstallContextMenu() {
        return new Promise((resolve) => {
            const fileRegCmd = `reg delete "HKCR\\*\\shell\\FolderGuard" /f`;
            const dirRegCmd = `reg delete "HKCR\\Directory\\shell\\FolderGuard" /f`;

            exec(`${fileRegCmd} && ${dirRegCmd}`, (err) => {
                resolve(!err);
            });
        });
    }
}

module.exports = new RegistryManager();
