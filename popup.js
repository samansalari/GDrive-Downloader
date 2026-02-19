// Utility functions
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2000);
}

async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Copied to clipboard!');
  } catch (err) {
    console.error('Failed to copy:', err);
    showToast('Failed to copy');
  }
}

function sanitizeFilename(name) {
  return name.replace(/[<>:"/\\|?*]/g, '_').substring(0, 100);
}

// Extract file ID from various Google Drive URL formats
function extractFileId(url) {
  // Format: /file/d/FILE_ID/view
  let match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  
  // Format: ?id=FILE_ID
  match = url.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  
  // Format: /open?id=FILE_ID
  match = url.match(/\/open\?id=([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  
  // Format: /uc?id=FILE_ID
  match = url.match(/\/uc\?.*id=([a-zA-Z0-9_-]+)/);
  if (match) return match[1];

  // Format: folders/FOLDER_ID (for folders)
  match = url.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (match) return { id: match[1], isFolder: true };
  
  return null;
}

// Generate various download URLs
function generateDownloadUrls(fileId) {
  return {
    // Direct download URL (works for most files)
    direct: `https://drive.google.com/uc?export=download&id=${fileId}`,
    
    // Confirm download URL (for large files that show virus scan warning)
    confirmDownload: `https://drive.google.com/uc?export=download&confirm=t&id=${fileId}`,
    
    // Alternative direct link
    directAlt: `https://drive.usercontent.google.com/download?id=${fileId}&export=download&confirm=t`,
    
    // View URL
    view: `https://drive.google.com/file/d/${fileId}/view`,
    
    // Preview URL
    preview: `https://drive.google.com/file/d/${fileId}/preview`,
    
    // For docs/sheets/slides export
    docsPdf: `https://docs.google.com/document/d/${fileId}/export?format=pdf`,
    docsDocx: `https://docs.google.com/document/d/${fileId}/export?format=docx`,
    sheetsCsv: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv`,
    sheetsXlsx: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx`,
    slidesPdf: `https://docs.google.com/presentation/d/${fileId}/export?format=pdf`,
    slidesPptx: `https://docs.google.com/presentation/d/${fileId}/export?format=pptx`,
  };
}

// Main function to extract file info from current page
async function extractFileInfo() {
  return new Promise((resolve) => {
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const tab = tabs[0];
      const url = tab.url;
      
      // Check if it's a Google Drive URL
      if (!url.includes('drive.google.com') && !url.includes('docs.google.com')) {
        resolve({ error: 'not_gdrive' });
        return;
      }

      const fileIdResult = extractFileId(url);
      
      if (!fileIdResult) {
        resolve({ error: 'no_file_id' });
        return;
      }

      // Check if it's a folder
      if (fileIdResult.isFolder) {
        resolve({ error: 'is_folder', folderId: fileIdResult.id });
        return;
      }

      const fileId = fileIdResult;

      try {
        // Try to get file name from the page
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: () => {
            // Try various methods to get the filename
            let filename = null;
            
            // Method 1: Title tag
            const title = document.title;
            if (title && !title.includes('Google Drive')) {
              filename = title.replace(' - Google Drive', '').replace(' - Google Docs', '')
                             .replace(' - Google Sheets', '').replace(' - Google Slides', '').trim();
            }
            
            // Method 2: Data attribute
            const dataName = document.querySelector('[data-tooltip]');
            if (!filename && dataName) {
              filename = dataName.getAttribute('data-tooltip');
            }
            
            // Method 3: aria-label
            const ariaLabel = document.querySelector('[aria-label*="."]');
            if (!filename && ariaLabel) {
              filename = ariaLabel.getAttribute('aria-label');
            }

            // Detect file type from page
            let fileType = 'unknown';
            if (document.querySelector('video')) fileType = 'video';
            else if (document.querySelector('img[src*="googleusercontent"]')) fileType = 'image';
            else if (window.location.href.includes('document')) fileType = 'document';
            else if (window.location.href.includes('spreadsheet')) fileType = 'spreadsheet';
            else if (window.location.href.includes('presentation')) fileType = 'presentation';
            
            return { filename, fileType, pageUrl: window.location.href };
          }
        });

        const pageInfo = results[0]?.result || {};
        
        resolve({
          fileId,
          filename: pageInfo.filename || 'Unknown File',
          fileType: pageInfo.fileType || 'unknown',
          pageUrl: url,
          urls: generateDownloadUrls(fileId)
        });
      } catch (err) {
        // Even if script fails, we can still provide URLs
        resolve({
          fileId,
          filename: 'Google Drive File',
          fileType: 'unknown',
          pageUrl: url,
          urls: generateDownloadUrls(fileId)
        });
      }
    });
  });
}

// Render the UI
function renderContent(info) {
  const content = document.getElementById('content');

  if (info.error) {
    let errorMessage = '';
    let extraContent = '';
    
    switch (info.error) {
      case 'not_gdrive':
        errorMessage = 'Please navigate to a Google Drive file page.';
        break;
      case 'no_file_id':
        errorMessage = 'Could not detect a file ID in the URL.';
        break;
      case 'is_folder':
        errorMessage = 'This is a folder, not a file. Folder downloads are not supported via yt-dlp.';
        extraContent = `<p style="margin-top: 12px; font-size: 12px;">Folder ID: <code>${info.folderId}</code></p>`;
        break;
      default:
        errorMessage = `Error: ${info.error}`;
    }

    content.innerHTML = `
      <div class="no-file">
        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
        </svg>
        <p>${errorMessage}</p>
        ${extraContent}
      </div>
    `;
    return;
  }

  const { fileId, filename, fileType, urls } = info;
  const safeFilename = sanitizeFilename(filename);
  
  // Generate yt-dlp commands
  const ytdlpBasic = `yt-dlp "${urls.direct}" -o "${safeFilename}"`;
  const ytdlpConfirm = `yt-dlp "${urls.confirmDownload}" -o "${safeFilename}"`;
  const ytdlpAlt = `yt-dlp "${urls.directAlt}" -o "${safeFilename}"`;
  
  // Curl/wget commands as alternatives
  const curlCmd = `curl -L -o "${safeFilename}" "${urls.confirmDownload}"`;
  const wgetCmd = `wget --no-check-certificate "${urls.confirmDownload}" -O "${safeFilename}"`;

  // Determine file type icon
  let fileTypeIcon = '📄';
  let fileTypeLabel = 'File';
  switch (fileType) {
    case 'video': fileTypeIcon = '🎬'; fileTypeLabel = 'Video'; break;
    case 'image': fileTypeIcon = '🖼️'; fileTypeLabel = 'Image'; break;
    case 'document': fileTypeIcon = '📝'; fileTypeLabel = 'Document'; break;
    case 'spreadsheet': fileTypeIcon = '📊'; fileTypeLabel = 'Spreadsheet'; break;
    case 'presentation': fileTypeIcon = '📽️'; fileTypeLabel = 'Presentation'; break;
  }

  content.innerHTML = `
    <div class="status success">✓ Google Drive file detected</div>
    
    <div class="file-info">
      <h2>File Information</h2>
      <div class="info-row">
        <span class="label">Name</span>
        <span class="value" title="${filename}">${filename}</span>
      </div>
      <div class="info-row">
        <span class="label">Type</span>
        <span class="value">${fileTypeIcon} ${fileTypeLabel}</span>
      </div>
      <div class="info-row">
        <span class="label">File ID</span>
        <span class="value" title="${fileId}">${fileId}</span>
      </div>
    </div>

    <div class="file-info">
      <h2>Direct Download URL</h2>
      <div class="url-box">${urls.confirmDownload}</div>
      <button class="btn-primary" id="copyDirectUrl">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z"/>
        </svg>
        Copy Direct Download URL
      </button>
    </div>

    <div class="file-info">
      <h2>yt-dlp Commands</h2>
      
      <div class="command-box">
        <span class="label">Method 1 - Basic:</span>
        <code id="cmd1">${ytdlpBasic}</code>
      </div>
      <button class="btn-secondary" id="copyCmd1">Copy Basic Command</button>
      
      <div class="command-box">
        <span class="label">Method 2 - With Confirm (for large files):</span>
        <code id="cmd2">${ytdlpConfirm}</code>
      </div>
      <button class="btn-secondary" id="copyCmd2">Copy Confirm Command</button>
      
      <div class="command-box">
        <span class="label">Method 3 - Alternative URL:</span>
        <code id="cmd3">${ytdlpAlt}</code>
      </div>
      <button class="btn-secondary" id="copyCmd3">Copy Alternative Command</button>
    </div>

    <div class="file-info">
      <h2>Alternative Methods (curl/wget)</h2>
      
      <div class="command-box">
        <span class="label">curl:</span>
        <code id="cmdCurl">${curlCmd}</code>
      </div>
      <button class="btn-secondary" id="copyCurl">Copy curl Command</button>
      
      <div class="command-box">
        <span class="label">wget:</span>
        <code id="cmdWget">${wgetCmd}</code>
      </div>
      <button class="btn-secondary" id="copyWget">Copy wget Command</button>
    </div>

    ${fileType === 'document' || fileType === 'spreadsheet' || fileType === 'presentation' ? `
    <div class="file-info">
      <h2>Export Google Docs/Sheets/Slides</h2>
      <button class="btn-blue" id="copyExportPdf">📄 Copy PDF Export URL</button>
      <button class="btn-secondary" id="copyExportOffice">📎 Copy Office Format URL</button>
    </div>
    ` : ''}

    <div class="status info" style="font-size: 12px;">
      💡 <strong>Tip:</strong> If one method doesn't work, try another. For large files, use Method 2. 
      If the file requires sign-in, you may need to use browser cookies with yt-dlp.
    </div>

    <div class="tip">
      <strong>For private files:</strong> Use <code>yt-dlp --cookies-from-browser chrome "URL"</code> to use your browser's login session.
    </div>
  `;

  // Add event listeners
  document.getElementById('copyDirectUrl').addEventListener('click', () => copyToClipboard(urls.confirmDownload));
  document.getElementById('copyCmd1').addEventListener('click', () => copyToClipboard(ytdlpBasic));
  document.getElementById('copyCmd2').addEventListener('click', () => copyToClipboard(ytdlpConfirm));
  document.getElementById('copyCmd3').addEventListener('click', () => copyToClipboard(ytdlpAlt));
  document.getElementById('copyCurl').addEventListener('click', () => copyToClipboard(curlCmd));
  document.getElementById('copyWget').addEventListener('click', () => copyToClipboard(wgetCmd));

  // Export buttons for docs/sheets/slides
  const exportPdfBtn = document.getElementById('copyExportPdf');
  const exportOfficeBtn = document.getElementById('copyExportOffice');
  
  if (exportPdfBtn) {
    exportPdfBtn.addEventListener('click', () => {
      let url = urls.docsPdf;
      if (fileType === 'spreadsheet') url = urls.sheetsCsv.replace('csv', 'pdf');
      if (fileType === 'presentation') url = urls.slidesPdf;
      copyToClipboard(url);
    });
  }
  
  if (exportOfficeBtn) {
    exportOfficeBtn.addEventListener('click', () => {
      let url = urls.docsDocx;
      if (fileType === 'spreadsheet') url = urls.sheetsXlsx;
      if (fileType === 'presentation') url = urls.slidesPptx;
      copyToClipboard(url);
    });
  }
}

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
  const info = await extractFileInfo();
  renderContent(info);
});
