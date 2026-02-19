# Google Drive Downloader

A Chrome extension to download any Google Drive file using yt-dlp[link: https://github.com/yt-dlp/yt-dlp ]. curl, or wget.

## Features

- 📁 Extracts file ID from any Google Drive URL format
- 🔗 Generates multiple download URLs (direct, confirm, alternative)
- 📋 One-click copy for yt-dlp, curl, and wget commands
- 📄 Supports Google Docs/Sheets/Slides export
- 🎨 Clean, modern UI

## Supported File Types

- ✅ Videos
- ✅ Images
- ✅ Documents (PDF, DOCX, etc.)
- ✅ Spreadsheets
- ✅ Presentations
- ✅ Any other file type

## Installation

### Prerequisites

Install yt-dlp:

```bash
# macOS
brew install yt-dlp

# Windows
winget install yt-dlp

# Linux/pip
pip install yt-dlp
```

### Installing the Extension

1. Download/extract this folder
2. Open Chrome → `chrome://extensions/`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked**
5. Select this folder

## Usage

1. Go to any Google Drive file page (e.g., `https://drive.google.com/file/d/FILE_ID/view`)
2. Click the extension icon
3. Copy your preferred command:
   - **yt-dlp** - Best for videos
   - **curl** - Works on most systems
   - **wget** - Alternative for Linux

4. Paste and run in terminal

## Download Methods

### Method 1: Basic yt-dlp
```bash
yt-dlp "https://drive.google.com/uc?export=download&id=FILE_ID" -o "filename"
```

### Method 2: With Confirm (for large files)
```bash
yt-dlp "https://drive.google.com/uc?export=download&confirm=t&id=FILE_ID" -o "filename"
```

### Method 3: Alternative URL
```bash
yt-dlp "https://drive.usercontent.google.com/download?id=FILE_ID&export=download&confirm=t" -o "filename"
```

### For Private Files (requires login)
```bash
yt-dlp --cookies-from-browser chrome "URL" -o "filename"
```

## Troubleshooting

### "Access Denied" or "Sign in required"
- The file might be private
- Use: `yt-dlp --cookies-from-browser chrome "URL"`
- Make sure you're logged into Google Drive in Chrome

### Large file with virus scan warning
- Use Method 2 (with `confirm=t` parameter)
- Or use the curl/wget commands provided

### Download starts but fails
- Try a different method (1, 2, or 3)
- Check your internet connection
- Verify the file still exists

## URL Formats Supported

The extension recognizes these Google Drive URL patterns:

- `https://drive.google.com/file/d/FILE_ID/view`
- `https://drive.google.com/open?id=FILE_ID`
- `https://drive.google.com/uc?id=FILE_ID`
- `https://docs.google.com/document/d/FILE_ID/...`
- `https://docs.google.com/spreadsheets/d/FILE_ID/...`
- `https://docs.google.com/presentation/d/FILE_ID/...`

## Privacy

This extension:
- ✅ Only runs on Google Drive domains
- ✅ Does not collect any data
- ✅ Does not make external requests
- ✅ All processing happens locally

## License

MIT License
