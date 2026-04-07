const { execSync } = require('child_process');
const fs = require('fs');
const archive = 'C:\\Users\\Pasan Hansaka\\AppData\\Local\\electron-builder\\Cache\\winCodeSign\\213465647.7z';
const dest = 'C:\\Users\\Pasan Hansaka\\AppData\\Local\\electron-builder\\Cache\\winCodeSign\\winCodeSign-2.6.0';
const cmd = `"D:\\PASAN\\PROJECTS\\NODE\\LockedFold\\node_modules\\7zip-bin\\win\\x64\\7za.exe" x -y "${archive}" "-o${dest}" -xr!darwin`;

try {
  if (fs.existsSync(dest)) {
    fs.rmSync(dest, { recursive: true, force: true });
  }
  console.log('Extracting archive...');
  execSync(cmd, { stdio: 'inherit' });
  console.log('Extraction complete!');
} catch (e) {
  console.log('Extraction encountered a warning or error, but may have completed. Status: ' + e.status);
}
