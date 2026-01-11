const CONFIG = {
    MAX_FILE_SIZE: 1024 * 1024 * 1024,
    UPLOAD_ENDPOINT: '/api/upload',
    DOWNLOAD_ENDPOINT: '/api/download',
    CHUNK_SIZE: 1024 * 1024,
    HISTORY_KEY: 'royly_file_history',
    THEME_KEY: 'royly_theme'
};

let currentTheme = localStorage.getItem(CONFIG.THEME_KEY) || 'dark';
let historyVisible = false;
let cookieConsent = getCookieConsent();

function getCookieConsent() {
    const cookieValue = getCookie('cookie_consent');
    if (cookieValue) {
        try {
            return JSON.parse(cookieValue);
        } catch (e) {
            return null;
        }
    }
    return null;
}

function setCookieConsent(consent) {
    setCookie('cookie_consent', JSON.stringify(consent), 365);
    cookieConsent = consent;
}

function setCookie(name, value, days) {
    const expires = new Date();
    expires.setTime(expires.getTime() + (days * 24 * 60 * 60 * 1000));
    document.cookie = `${name}=${value};expires=${expires.toUTCString()};path=/;SameSite=Lax`;
}

function getCookie(name) {
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for (let i = 0; i < ca.length; i++) {
        let c = ca[i];
        while (c.charAt(0) === ' ') c = c.substring(1, c.length);
        if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
    }
    return null;
}

function deleteCookie(name) {
    document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;`;
}

function checkCookieConsent() {
    if (!cookieConsent) {
        setTimeout(() => {
            document.getElementById('cookieBanner').style.display = 'block';
        }, 1000);
    }
}

function acceptCookies() {
    const consent = {
        accepted: true,
        timestamp: Date.now()
    };
    setCookieConsent(consent);
    
    // Устанавливаем функциональные cookies
    setCookie('user_theme', currentTheme, 30);
    setCookie('user_preferences', JSON.stringify({
        theme: currentTheme,
        historyVisible: historyVisible
    }), 30);
    
    // Аналитические cookies (пример)
    setCookie('analytics_session', 'session_' + Date.now(), 1);
    setCookie('page_views', (parseInt(getCookie('page_views') || '0') + 1).toString(), 30);
    
    hideCookieBanner();
}

function rejectCookies() {
    const consent = {
        accepted: false,
        timestamp: Date.now()
    };
    setCookieConsent(consent);
    
    // Удаляем все необязательные cookies
    deleteCookie('user_theme');
    deleteCookie('user_preferences');
    deleteCookie('analytics_session');
    deleteCookie('page_views');
    
    hideCookieBanner();
}

function hideCookieBanner() {
    const banner = document.getElementById('cookieBanner');
    banner.style.animation = 'slideDownCookie 0.5s ease forwards';
    setTimeout(() => banner.style.display = 'none', 500);
}

function generateShortLink() {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatSpeed(bytesPerSecond) {
    const mbps = (bytesPerSecond / (1024 * 1024)).toFixed(1);
    return `${mbps} МБ/с`;
}

function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU') + ' в ' + date.toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});
}

function checkFileAPISupport() {
    return window.File && window.FileReader && window.FileList && window.Blob;
}

function validateFile(file) {
    if (file.size > CONFIG.MAX_FILE_SIZE) {
        throw new Error(`Файл слишком большой. Максимальный размер: ${formatFileSize(CONFIG.MAX_FILE_SIZE)}`);
    }
    return true;
}

function generateQRCode(text, size = 128) {
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}`;
}

function createFilePreview(file) {
    return new Promise((resolve) => {
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.readAsDataURL(file);
        } else {
            resolve(null);
        }
    });
}

function getFileIcon(type, fileName) {
    const extension = fileName.split('.').pop().toLowerCase();
    
    const iconMap = {
        'image/jpeg': 'fas fa-file-image',
        'image/png': 'fas fa-file-image',
        'image/gif': 'fas fa-file-image',
        'application/pdf': 'fas fa-file-pdf',
        'application/msword': 'fas fa-file-word',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'fas fa-file-word',
        'application/zip': 'fas fa-file-archive',
        'video/mp4': 'fas fa-file-video',
        'audio/mpeg': 'fas fa-file-audio',
        'text/javascript': 'fas fa-file-code',
        'text/html': 'fas fa-file-code'
    };
    
    const extensionMap = {
        'txt': 'fas fa-file-alt',
        'js': 'fas fa-file-code',
        'html': 'fas fa-file-code',
        'css': 'fas fa-file-code'
    };
    
    return iconMap[type] || extensionMap[extension] || 'fas fa-file-alt';
}

function saveToHistory(fileData) {
    const history = getFileHistory();
    history.unshift({
        ...fileData,
        id: Date.now(),
        uploadTime: new Date().toISOString()
    });
    
    if (history.length > 50) {
        history.splice(50);
    }
    
    localStorage.setItem(CONFIG.HISTORY_KEY, JSON.stringify(history));
    
    // Сохраняем статистику в cookies если согласие дано
    if (cookieConsent && cookieConsent.accepted) {
        const uploadCount = parseInt(getCookie('upload_count') || '0') + 1;
        setCookie('upload_count', uploadCount.toString(), 30);
        setCookie('last_upload', new Date().toISOString(), 30);
    }
    
    updateHistoryDisplay();
}

function getFileHistory() {
    try {
        return JSON.parse(localStorage.getItem(CONFIG.HISTORY_KEY)) || [];
    } catch (e) {
        return [];
    }
}

function removeFromHistory(id) {
    const history = getFileHistory();
    const filtered = history.filter(item => item.id !== id);
    localStorage.setItem(CONFIG.HISTORY_KEY, JSON.stringify(filtered));
    updateHistoryDisplay();
}

function clearHistory() {
    if (confirm('Вы уверены, что хотите очистить всю историю загрузок?')) {
        localStorage.removeItem(CONFIG.HISTORY_KEY);
        updateHistoryDisplay();
        showNotification('История очищена', 'success');
    }
}

function updateHistoryDisplay() {
    const historyList = document.getElementById('historyList');
    const history = getFileHistory();
    
    if (history.length === 0) {
        historyList.innerHTML = `
            <div class="empty-history">
                <i class="fas fa-history" style="font-size: 3rem; color: var(--text-tertiary); margin-bottom: 1rem;"></i>
                <p style="color: var(--text-secondary);">История загрузок пуста</p>
            </div>
        `;
        return;
    }
    
    historyList.innerHTML = history.map(item => `
        <div class="history-item">
            <div class="history-file-icon">
                <i class="${getFileIcon(item.type, item.fileName)}"></i>
            </div>
            <div class="history-file-info">
                <div class="history-file-name">${item.fileName}</div>
                <div class="history-file-details">
                    <span>${formatFileSize(item.fileSize)}</span>
                    <span>${formatDateTime(item.uploadTime)}</span>
                    <span>${item.downloads || 0} скачиваний</span>
                    ${item.password ? '<span><i class="fas fa-lock"></i> Защищен</span>' : ''}
                </div>
            </div>
            <div class="history-actions">
                <button class="history-btn" onclick="copyToClipboard('${item.shortLink}', this)">
                    <i class="fas fa-copy"></i> Копировать
                </button>
                <button class="history-btn" onclick="showQRCode('${item.shortLink}')">
                    <i class="fas fa-qrcode"></i> QR
                </button>
                <button class="history-btn delete" onclick="removeFromHistory(${item.id})">
                    <i class="fas fa-trash"></i> Удалить
                </button>
            </div>
        </div>
    `).join('');
}

function toggleHistory() {
    const historySection = document.getElementById('fileHistory');
    const toggleBtn = document.querySelector('.history-toggle-btn');
    
    historyVisible = !historyVisible;
    
    if (historyVisible) {
        historySection.style.display = 'block';
        toggleBtn.innerHTML = '<i class="fas fa-eye-slash"></i><span>Скрыть</span>';
        updateHistoryDisplay();
    } else {
        historySection.style.display = 'none';
        toggleBtn.innerHTML = '<i class="fas fa-history"></i><span>История</span>';
    }
}

function showQRCode(url) {
    const modal = document.createElement('div');
    modal.className = 'qr-modal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
    `;
    
    modal.innerHTML = `
        <div class="qr-container" style="background: var(--glass-bg); padding: 2rem; border-radius: 20px; border: 1px solid var(--glass-border); text-align: center; max-width: 300px;">
            <h3 style="color: var(--text-primary); margin-bottom: 1rem;">QR код для скачивания</h3>
            <div class="qr-code">
                <img src="${generateQRCode(url, 200)}" alt="QR код" style="display: block;">
            </div>
            <p class="qr-label">Отсканируйте для быстрого доступа</p>
            <button onclick="this.closest('.qr-modal').remove()" style="margin-top: 1rem; background: var(--primary-blue); color: white; border: none; padding: 0.5rem 1rem; border-radius: 8px; cursor: pointer;">
                Закрыть
            </button>
        </div>
    `;
    
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.remove();
        }
    });
    
    document.body.appendChild(modal);
}

function toggleTheme() {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    localStorage.setItem(CONFIG.THEME_KEY, currentTheme);
    applyTheme();
}

function applyTheme() {
    const themeBtn = document.querySelector('.theme-toggle-btn');
    if (currentTheme === 'light') {
        document.body.classList.add('light-theme');
        themeBtn.innerHTML = '<i class="fas fa-sun"></i>';
    } else {
        document.body.classList.remove('light-theme');
        themeBtn.innerHTML = '<i class="fas fa-moon"></i>';
    }
    
    // Сохраняем тему в cookies если согласие дано
    if (cookieConsent && cookieConsent.accepted) {
        setCookie('user_theme', currentTheme, 30);
    }
}

function setupAdvancedOptions() {
    const passwordCheckbox = document.getElementById('passwordProtect');
    const passwordInput = document.getElementById('filePassword');
    const limitCheckbox = document.getElementById('downloadLimit');
    const limitSelect = document.getElementById('downloadCount');
    
    passwordCheckbox.addEventListener('change', () => {
        passwordInput.style.display = passwordCheckbox.checked ? 'block' : 'none';
        if (!passwordCheckbox.checked) {
            passwordInput.value = '';
        }
    });
    
    limitCheckbox.addEventListener('change', () => {
        limitSelect.style.display = limitCheckbox.checked ? 'block' : 'none';
    });
}

const uploadArea = document.getElementById('uploadArea');
const fileInput = document.getElementById('fileInput');

if (!checkFileAPISupport()) {
    uploadArea.innerHTML = '<p>Ваш браузер не поддерживает загрузку файлов</p>';
} else {
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });

    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });

    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        const files = Array.from(e.dataTransfer.files);
        handleFiles(files);
    });

    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });

    fileInput.addEventListener('change', (e) => {
        const files = Array.from(e.target.files);
        handleFiles(files);
    });
}

async function handleFiles(files) {
    if (files.length === 0) return;
    
    try {
        files.forEach(validateFile);
    } catch (error) {
        showNotification(error.message, 'error');
        return;
    }
    
    const duration = document.querySelector('input[name="duration"]:checked').value;
    const password = document.getElementById('passwordProtect').checked ? 
        document.getElementById('filePassword').value : null;
    const downloadLimit = document.getElementById('downloadLimit').checked ? 
        parseInt(document.getElementById('downloadCount').value) : null;
    
    if (document.getElementById('passwordProtect').checked && !password) {
        showNotification('Введите пароль для защиты файлов', 'error');
        return;
    }
    
    showUploadProgress();
    
    const fileList = document.getElementById('fileList');
    fileList.innerHTML = '';
    
    const uploadedFiles = [];
    
    for (const file of files) {
        const preview = await createFilePreview(file);
        
        const fileItem = createFileProgressItem(file, preview);
        fileList.appendChild(fileItem);
        
        const progressBar = fileItem.querySelector('.progress-fill');
        const speedElement = fileItem.querySelector('.upload-speed');
        
        try {
            const result = await uploadFileToServer(
                file,
                { duration, password, downloadLimit },
                (progress) => {
                    progressBar.style.width = `${progress}%`;
                },
                (speed) => {
                    speedElement.textContent = formatSpeed(speed);
                }
            );
            
            result.password = password;
            result.downloadLimit = downloadLimit;
            result.maxDownloads = downloadLimit;
            result.duration = duration;
            result.type = file.type;
            
            uploadedFiles.push(result);
            
        } catch (error) {
            console.error('Ошибка загрузки файла:', error);
            showNotification(`Ошибка загрузки ${file.name}: ${error.message}`, 'error');
            
            // Fallback на симуляцию при ошибке сервера
            const result = await simulateUpload(
                file,
                (progress) => {
                    progressBar.style.width = `${progress}%`;
                },
                (speed) => {
                    speedElement.textContent = formatSpeed(speed);
                }
            );
            
            result.password = password;
            result.downloadLimit = downloadLimit;
            result.maxDownloads = downloadLimit;
            result.duration = duration;
            result.type = file.type;
            
            uploadedFiles.push(result);
        }
    }
    
    uploadedFiles.forEach(file => {
        const fileData = {
            ...file,
            uploadTime: new Date().toISOString(),
            downloads: 0
        };
        
        saveToHistory(fileData);
    });
    
    showUploadResult(uploadedFiles);
}

// Реальная загрузка на сервер
async function uploadFileToServer(file, options, progressCallback, speedCallback) {
    return new Promise((resolve, reject) => {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('duration', options.duration);
        if (options.password) {
            formData.append('password', options.password);
        }
        if (options.downloadLimit) {
            formData.append('downloadLimit', options.downloadLimit);
        }
        
        const xhr = new XMLHttpRequest();
        const startTime = Date.now();
        
        xhr.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const progress = (e.loaded / e.total) * 100;
                const elapsedTime = (Date.now() - startTime) / 1000;
                const speed = e.loaded / elapsedTime;
                
                progressCallback(progress);
                speedCallback(speed);
            }
        });
        
        xhr.addEventListener('load', () => {
            if (xhr.status === 200) {
                try {
                    const response = JSON.parse(xhr.responseText);
                    resolve(response);
                } catch (e) {
                    reject(new Error('Ошибка парсинга ответа сервера'));
                }
            } else {
                reject(new Error(`Ошибка сервера: ${xhr.status}`));
            }
        });
        
        xhr.addEventListener('error', () => {
            reject(new Error('Ошибка сети'));
        });
        
        xhr.open('POST', '/api/upload');
        xhr.send(formData);
    });
}

function simulateUpload(file, progressCallback, speedCallback) {
    return new Promise((resolve) => {
        let progress = 0;
        const totalSize = file.size;
        const maxSpeed = 9.1 * 1024 * 1024;
        const chunkSize = maxSpeed / 10;
        
        const interval = setInterval(() => {
            progress += chunkSize;
            const currentProgress = Math.min((progress / totalSize) * 100, 100);
            const currentSpeed = Math.min(chunkSize * 10, maxSpeed);
            
            progressCallback(currentProgress);
            speedCallback(currentSpeed);
            
            if (currentProgress >= 100) {
                clearInterval(interval);
                setTimeout(() => {
                    const shortCode = generateShortLink();
                    resolve({
                        success: true,
                        shortCode: shortCode,
                        shortLink: `${window.location.origin}/${shortCode}`,
                        fileName: file.name,
                        fileSize: file.size
                    });
                }, 500);
            }
        }, 100);
    });
}

function createFileProgressItem(file, preview = null) {
    const fileItem = document.createElement('div');
    fileItem.className = 'file-item';
    
    const previewHtml = preview ? 
        `<img src="${preview}" class="file-preview-image" alt="Превью">` :
        `<div class="file-preview-placeholder"><i class="${getFileIcon(file.type, file.name)}"></i></div>`;
    
    fileItem.innerHTML = `
        <div class="file-preview-container">
            ${previewHtml}
            <div class="file-info">
                <div class="file-name">${file.name}</div>
                <div class="file-size">${formatFileSize(file.size)}</div>
                <div class="progress-bar">
                    <div class="progress-fill" style="width: 0%"></div>
                </div>
            </div>
        </div>
        <div class="upload-speed">0 МБ/с</div>
    `;
    
    return fileItem;
}

function showUploadProgress() {
    document.querySelector('.hero').style.display = 'none';
    document.getElementById('uploadProgress').style.display = 'block';
    document.getElementById('uploadResult').style.display = 'none';
}

function showUploadResult(files) {
    document.getElementById('uploadProgress').style.display = 'none';
    document.getElementById('uploadResult').style.display = 'block';
    
    const linksContainer = document.getElementById('linksContainer');
    linksContainer.innerHTML = '';
    
    files.forEach(file => {
        const linkItem = createLinkItem(file);
        linksContainer.appendChild(linkItem);
    });
    
    const uploadMoreBtn = document.createElement('button');
    uploadMoreBtn.className = 'upload-more-btn';
    uploadMoreBtn.innerHTML = '<i class="fas fa-plus"></i> Загрузить еще файлы';
    uploadMoreBtn.onclick = uploadMore;
    linksContainer.appendChild(uploadMoreBtn);
}

function createLinkItem(file) {
    const linkItem = document.createElement('div');
    linkItem.className = 'link-item';
    
    const durationText = {
        'forever': 'Навсегда',
        'month': '30 дней',
        'once': 'Одноразово'
    };
    
    const duration = file.duration || document.querySelector('input[name="duration"]:checked').value;
    const protectionInfo = file.password ? ' • Защищен паролем' : '';
    const limitInfo = file.downloadLimit ? ` • Лимит: ${file.downloadLimit}` : '';
    
    linkItem.innerHTML = `
        <div class="link-info">
            <div class="short-link">${file.shortLink}</div>
            <div class="link-details">
                ${file.fileName} • ${formatFileSize(file.fileSize)} • ${durationText[duration]}${protectionInfo}${limitInfo}
            </div>
        </div>
        <div class="link-actions">
            <button class="copy-btn" onclick="copyToClipboard('${file.shortLink}', this)">
                <i class="fas fa-copy"></i> Копировать
            </button>
            <button class="qr-btn" onclick="showQRCode('${file.shortLink}')">
                <i class="fas fa-qrcode"></i> QR
            </button>
        </div>
    `;
    
    return linkItem;
}

function copyToClipboard(text, button) {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
            const originalText = button.innerHTML;
            button.innerHTML = '<i class="fas fa-check"></i> Скопировано';
            button.style.background = 'var(--success-color)';
            
            setTimeout(() => {
                button.innerHTML = originalText;
                button.style.background = '';
            }, 2000);
        });
    } else {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        
        showNotification('Ссылка скопирована', 'success');
    }
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    
    const colors = {
        success: 'var(--success-color)',
        error: 'var(--error-color)',
        warning: 'var(--warning-color)',
        info: 'var(--primary-blue)'
    };
    
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${colors[type] || colors.info};
        color: white;
        padding: 1rem 2rem;
        border-radius: 16px;
        z-index: 10000;
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        if (document.body.contains(notification)) {
            document.body.removeChild(notification);
        }
    }, 3000);
}

function uploadMore() {
    document.querySelector('.hero').style.display = 'block';
    document.getElementById('uploadProgress').style.display = 'none';
    document.getElementById('uploadResult').style.display = 'none';
    
    document.getElementById('fileInput').value = '';
}

document.addEventListener('DOMContentLoaded', () => {
    // Загружаем тему из cookies если согласие дано
    if (cookieConsent && cookieConsent.accepted) {
        const savedTheme = getCookie('user_theme');
        if (savedTheme) {
            currentTheme = savedTheme;
        }
    }
    
    applyTheme();
    checkCookieConsent();
    setupAdvancedOptions();
    
    // Увеличиваем счетчик просмотров страниц если согласие дано
    if (cookieConsent && cookieConsent.accepted) {
        const pageViews = parseInt(getCookie('page_views') || '0') + 1;
        setCookie('page_views', pageViews.toString(), 30);
    }
    
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
    
    const pathParts = window.location.pathname.split('/');
    const fileCode = pathParts[pathParts.length - 1];
    
    if (fileCode && fileCode !== 'index.html' && fileCode.length === 6) {
        window.location.href = `download.html?id=${fileCode}`;
    }
    
    const history = getFileHistory();
    if (history.length > 0) {
        document.querySelector('.history-toggle-btn').style.display = 'flex';
    }
});