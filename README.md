# FolderGuard: Industrial-Grade Folder Protection

An advanced, premium security solution for Windows that provides multi-layered protection for your sensitive data.

---

## ✨ Features

- **🔐 Multi-Modal Authentication**: Secure your vault with a Master Password, PIN, or Android-style Pattern lock.
- **🧬 Biometric Integration**: Native support for **Windows Hello**, allowing fingerprint or facial recognition for instant access.
- **🛡️ Industrial encryption**: Advanced file and folder encryption (AES-256) that renders data unreadable even if the storage is removed.
- **👁️ Real-time Access Monitoring**: A background watcher that detects unauthorized access attempts and triggers instant lockdown.
- **⚡ System Lockdown**: One-click "Panic" button from the system tray to immediately secure all protected items.
- **🕒 Smart Auto-Relock**: Intelligent timers that automatically re-secure your folders after a period of inactivity (default 30 seconds).
- **🖱️ Windows Shell Integration**: Right-click any folder to instantly protect or configure it via the native context menu.
- **🌌 Premium Futuristic UI**: A stunning, modern interface featuring glassmorphism, fluid animations, and a high-tech dashboard.

---

## 🛠️ Security Layers

1.  **OS-Level Locking**: Manipulates system permissions to prevent folders from being opened, renamed, or deleted.
2.  **Encryption Layer**: Encrypts the actual contents of your files, ensuring that even if the lock is bypassed, the data remains secure.
3.  **Kernel Watcher**: Monitors the file system for access requests, providing a proactive defense mechanism.
4.  **Secure Key Storage**: Uses hardware-backed storage (where available) to keep your authentication keys safe from memory scraping.

---

## 🚀 Getting Started

### Prerequisites

- **Windows 10/11** (Optimized for Windows)
- **Node.js** (v18.x or higher)
- **Administrator Privileges** (Required for folder locking and registry integration)

### Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/your-username/FolderGuard.git
    cd FolderGuard
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Run in Development mode:**
    ```bash
    npm start
    ```

4.  **Build the Production Installer:**
    ```bash
    npm run build
    ```

---

## 💻 Technologies Used

- **Framework**: [Electron](https://www.electronjs.org/) (Desktop Application)
- **Backend Logic**: Node.js, Windows Registry API, PowerShell Automation
- **Security**: AES-256 Encryption, Native Windows Hello APIs
- **Storage**: Secure Local Storage with Hardware Security Module (HSM) support via Keytar
- **Frontend**: Vanilla HTML5, Modern CSS3 (Glassmorphism), JavaScript (ES6+)

---

## 🛡️ License

This project is licensed under the **ISC License**. See the `LICENSE` file for more details.

---

## 👨‍💻 Author

**Pasan Hansaka**
- GitHub: [@PasanHansaka](https://github.com/PasanHansaka)
- Project: [FolderGuard](https://github.com/PasanHansaka/FolderGuard)

---

> [!IMPORTANT]
> **Administrative Rights**: FolderGuard requires "Run as Administrator" to interact with system-level file permissions and the Windows Registry. Ensure you grant these permissions for the application to function correctly.