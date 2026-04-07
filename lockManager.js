const { exec } = require('child_process');
const fs = require('fs');

/**
 * Executes shell commands to lock and unlock items.
 * Supports granular permissions (Read, Write, Delete) and File/Folder types.
 */
class LockManager {
    /**
     * Lock an item with specific permissions.
     * @param {string} itemPath 
     * @param {string[]} permissions - e.g. ['R', 'W', 'D'] or ['F']
     * @param {boolean} hide - hide the directory making it invisible
     */
    async lock(itemPath, permissions = ['F'], hide = false) {
        return new Promise((resolve, reject) => {
            if (!fs.existsSync(itemPath)) {
                return reject(new Error('Target path does not exist.'));
            }

            const flagMap = {
                'R': 'R,RX,RD',
                'W': 'W,M,WA,WEA',
                'D': 'D,DE',
                'F': 'F'
            };

            let cmds = [];
            if (permissions && permissions.length > 0) {
                const isDir = fs.statSync(itemPath).isDirectory();
                const inheritance = isDir ? ':(OI)(CI)' : '';
                const deniedFlags = permissions.map(p => flagMap[p] || p).join(',');
                cmds.push(`icacls "${itemPath}" /deny *S-1-1-0${inheritance}(${deniedFlags})`);
            }
            
            if (hide) {
                cmds.push(`attrib +h +s "${itemPath}"`);
            }
            
            if (cmds.length === 0) return resolve();

            const fullCmd = cmds.join(' && ');
            console.log('Executing Lock:', fullCmd);

            exec(fullCmd, (error, stdout, stderr) => {
                if (error) {
                    console.error('Lock Error Stderr:', stderr);
                    console.error('Lock Error Message:', error.message);
                    return reject(new Error(`Failed to lock item: ${stderr || error.message}`));
                }
                console.log('Lock Success:', stdout);
                resolve(stdout);
            });
        });
    }

    /**
     * Unlock an item by removing denies and unhiding it.
     */
    async unlock(itemPath) {
        return new Promise((resolve, reject) => {
            const unhideCmd = `attrib -h -s "${itemPath}"`;
            const unlockCmd = `icacls "${itemPath}" /remove:d *S-1-1-0`;
            const fullCmd = `${unhideCmd} && ${unlockCmd}`;
            
            console.log('Executing Unlock:', fullCmd);

            exec(fullCmd, (error, stdout, stderr) => {
                if (error && !stderr.toLowerCase().includes('successfully processed 0 files')) {
                    console.warn('Unlock Warning:', stderr);
                }
                console.log('Unlock Result:', stdout);
                resolve(stdout);
            });
        });
    }

    /**
     * Check if an item is accessible for reading.
     */
    isAccessible(itemPath) {
        try {
            fs.accessSync(itemPath, fs.constants.R_OK);
            return true;
        } catch (e) {
            return false;
        }
    }
}

module.exports = new LockManager();
