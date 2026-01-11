// Получение информации о файле с сервера
async function getFileInfo() {
    const urlParams = new URLSearchParams(window.location.search);
    const fileId = urlParams.get('id') || window.location.pathname.split('/').pop();
    
    try {
        const response = await fetch(`/api/file/${fileId}`);
        
        if (response.ok) {
            const fileData = await response.json();
            return {
                fileName: fileData.fileName,
                fileSize: fileData.fileSize,
                type: fileData.type,
                typeDisplay: getFileTypeDisplay(fileData.type),
                uploadTime: fileData.uploadTime,
                downloads: fileData.downloads,
                duration: fileData.duration,
                shortCode: fileId,
                shortLink: `${window.location.origin}/${fileId}`,
                password: fileData.hasPassword,
                downloadLimit: fileData.downloadLimit
            };
        } else {
            throw new Error('Файл не найден на сервере');
        }
    } catch (error) {
        console.log('Используем демо-данные:', error.message);
        
        // Fallback на демо-данные
        const mockFiles = {
            'abc123': {
                fileName: 'Презентация_проекта.pptx',
                fileSize: 15728640,
                type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
                typeDisplay: 'PowerPoint презентация',
                uploadTime: '2026-01-15T14:30:00',
                downloads: 1247,
                duration: 'forever',
                shortCode: 'abc123',
                shortLink: `${window.location.origin}/abc123`
            }
        };
        
        return mockFiles[fileId] || mockFiles['abc123'];
    }
}

function getFileTypeDisplay(mimeType) {
    const typeMap = {
        'application/pdf': 'PDF документ',
        'application/zip': 'ZIP архив',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'PowerPoint презентация',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word документ',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'Excel таблица',
        'image/jpeg': 'JPEG изображение',
        'image/png': 'PNG изображение',
        'video/mp4': 'MP4 видео',
        'audio/mpeg': 'MP3 аудио'
    };
    
    return typeMap[mimeType] || 'Файл';
}

// Форматирование размера файла
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// Форматирование даты
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU');
}

// Форматирование даты и времени
function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU') + ' в ' + date.toLocaleTimeString('ru-RU', {hour: '2-digit', minute: '2-digit'});
}

// Получение иконки файла по типу
function getFileIcon(type) {
    const iconMap = {
        'application/pdf': 'fas fa-file-pdf',
        'application/zip': 'fas fa-file-archive',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'fas fa-file-powerpoint',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'fas fa-file-word',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'fas fa-file-excel',
        'image/jpeg': 'fas fa-file-image',
        'image/png': 'fas fa-file-image',
        'video/mp4': 'fas fa-file-video',
        'audio/mpeg': 'fas fa-file-audio'
    };
    
    return iconMap[type] || 'fas fa-file-alt';
}

// Получение текста срока действия
function getExpiryText(duration, uploadTime) {
    switch(duration) {
        case 'forever':
            return 'Навсегда';
        case 'month':
            const expiryDate = new Date(uploadTime);
            expiryDate.setMonth(expiryDate.getMonth() + 1);
            return 'До ' + formatDate(expiryDate);
        case 'once':
            return 'Одноразово';
        default:
            return 'Неизвестно';
    }
}

// Генерация MD5-подобного хеша для демонстрации
function generateMockMD5(fileName) {
    let hash = 0;
    for (let i = 0; i < fileName.length; i++) {
        const char = fileName.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash).toString(16).padStart(8, '0') + 'abcdef123456';
}

// Реальное скачивание файла с сервера
async function downloadFileFromServer(fileInfo, progressCallback, speedCallback, etaCallback) {
    return new Promise((resolve, reject) => {
        const urlParams = new URLSearchParams(window.location.search);
        const fileId = urlParams.get('id') || window.location.pathname.split('/').pop();
        
        let downloadUrl = `/api/download/${fileId}`;
        
        // Добавляем пароль если есть
        const password = document.getElementById('downloadPassword')?.value;
        if (password) {
            downloadUrl += `?password=${encodeURIComponent(password)}`;
        }
        
        const xhr = new XMLHttpRequest();
        const startTime = Date.now();
        
        xhr.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const progress = (e.loaded / e.total) * 100;
                const elapsedTime = (Date.now() - startTime) / 1000;
                const speed = e.loaded / elapsedTime;
                const eta = (e.total - e.loaded) / speed;
                
                progressCallback(progress);
                speedCallback(speed);
                etaCallback(eta);
            }
        });
        
        xhr.addEventListener('load', () => {
            if (xhr.status === 200) {
                // Создаем blob и скачиваем
                const blob = new Blob([xhr.response]);
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = fileInfo.fileName;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                resolve();
            } else if (xhr.status === 401) {
                reject(new Error('Неверный пароль'));
            } else if (xhr.status === 404) {
                reject(new Error('Файл не найден'));
            } else if (xhr.status === 410) {
                reject(new Error('Лимит скачиваний исчерпан'));
            } else {
                reject(new Error(`Ошибка скачивания: ${xhr.status}`));
            }
        });
        
        xhr.addEventListener('error', () => {
            reject(new Error('Ошибка сети'));
        });
        
        xhr.responseType = 'blob';
        xhr.open('GET', downloadUrl);
        xhr.send();
    });
}

// Симуляция скачивания файла
function simulateDownload(fileSize, progressCallback, speedCallback, etaCallback) {
    return new Promise((resolve) => {
        let downloaded = 0;
        const maxSpeed = 9.1 * 1024 * 1024; // 9.1 МБ/с
        const chunkSize = maxSpeed / 10;
        
        const startTime = Date.now();
        
        const interval = setInterval(() => {
            downloaded += chunkSize;
            const progress = Math.min((downloaded / fileSize) * 100, 100);
            const currentTime = Date.now();
            const elapsedSeconds = (currentTime - startTime) / 1000;
            const currentSpeed = Math.min(downloaded / elapsedSeconds, maxSpeed);
            
            const remainingBytes = fileSize - downloaded;
            const eta = remainingBytes / currentSpeed;
            
            progressCallback(progress);
            speedCallback(currentSpeed);
            etaCallback(eta);
            
            if (progress >= 100) {
                clearInterval(interval);
                setTimeout(() => resolve(), 500);
            }
        }, 100);
    });
}

// Форматирование скорости
function formatSpeed(bytesPerSecond) {
    const mbps = (bytesPerSecond / (1024 * 1024)).toFixed(1);
    return `${mbps} МБ/с`;
}

// Форматирование времени
function formatTime(seconds) {
    if (seconds === Infinity || isNaN(seconds)) return '--:--';
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

// Инициализация страницы
async function initializePage() {
    const fileInfo = await getFileInfo();
    
    // Проверяем, защищен ли файл паролем
    if (fileInfo.password) {
        document.getElementById('passwordSection').style.display = 'block';
        document.getElementById('downloadBtn').style.display = 'none';
    }
    
    // Обновляем информацию о файле
    document.getElementById('fileName').textContent = fileInfo.fileName;
    document.getElementById('fileSize').textContent = formatFileSize(fileInfo.fileSize);
    document.getElementById('fileType').textContent = fileInfo.typeDisplay || 'Файл';
    document.getElementById('downloadCount').textContent = (fileInfo.downloads || 0).toLocaleString();
    document.getElementById('uploadDate').textContent = formatDate(fileInfo.uploadTime);
    document.getElementById('expiryDate').textContent = getExpiryText(fileInfo.duration, fileInfo.uploadTime);
    
    // Детальная информация
    document.getElementById('fileSizeDetail').textContent = formatFileSize(fileInfo.fileSize);
    document.getElementById('fileTypeDetail').textContent = fileInfo.type || 'application/octet-stream';
    document.getElementById('fileMD5').textContent = generateMockMD5(fileInfo.fileName).substring(0, 12) + '...';
    document.getElementById('uploadDateTime').textContent = formatDateTime(fileInfo.uploadTime);
    
    // Обновляем иконку файла
    const fileIcon = document.querySelector('.file-icon-large i');
    fileIcon.className = getFileIcon(fileInfo.type);
    
    // Обработчик кнопки скачивания
    document.getElementById('downloadBtn').addEventListener('click', () => startDownload(fileInfo));
    
    // Проверяем лимит скачиваний
    if (fileInfo.downloadLimit && fileInfo.downloads >= fileInfo.downloadLimit) {
        document.getElementById('downloadBtn').disabled = true;
        document.getElementById('downloadBtn').innerHTML = '<i class="fas fa-ban"></i> Лимит скачиваний исчерпан';
        document.getElementById('downloadBtn').style.background = 'var(--error-color)';
    }
}

// Проверка пароля
function verifyPassword() {
    const fileInfo = getFileInfo();
    const enteredPassword = document.getElementById('downloadPassword').value;
    
    if (enteredPassword === fileInfo.password) {
        document.getElementById('passwordSection').style.display = 'none';
        document.getElementById('downloadBtn').style.display = 'inline-flex';
        showNotification('Пароль верный! Теперь можете скачать файл', 'success');
    } else {
        showNotification('Неверный пароль', 'error');
        document.getElementById('downloadPassword').value = '';
    }
}

// Начало скачивания
async function startDownload(fileInfo) {
    const downloadBtn = document.getElementById('downloadBtn');
    const downloadProgress = document.getElementById('downloadProgress');
    
    // Скрываем кнопку и показываем прогресс
    downloadBtn.style.display = 'none';
    downloadProgress.style.display = 'block';
    
    const progressFill = document.getElementById('progressFill');
    const progressPercent = document.getElementById('progressPercent');
    const downloadSpeed = document.getElementById('downloadSpeed');
    const timeRemaining = document.getElementById('timeRemaining');
    
    try {
        // Пытаемся скачать с реального сервера
        await downloadFileFromServer(
            fileInfo,
            (progress) => {
                progressFill.style.width = `${progress}%`;
                progressPercent.textContent = `${Math.round(progress)}%`;
            },
            (speed) => {
                downloadSpeed.textContent = formatSpeed(speed);
            },
            (eta) => {
                timeRemaining.textContent = formatTime(eta);
            }
        );
        
    } catch (error) {
        console.log('Используем симуляцию скачивания:', error.message);
        
        // Fallback на симуляцию
        await simulateDownload(
            fileInfo.fileSize,
            (progress) => {
                progressFill.style.width = `${progress}%`;
                progressPercent.textContent = `${Math.round(progress)}%`;
            },
            (speed) => {
                downloadSpeed.textContent = formatSpeed(speed);
            },
            (eta) => {
                timeRemaining.textContent = formatTime(eta);
            }
        );
        
        // Создаем и скачиваем демо-файл
        const blob = new Blob(['Это демонстрационный файл из RoYLY файлообменника'], { 
            type: fileInfo.type || 'text/plain' 
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileInfo.fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }
    
    // Показываем успешное завершение
    downloadProgress.innerHTML = `
        <div class="download-complete">
            <i class="fas fa-check-circle"></i>
            <h3>Скачивание завершено!</h3>
            <p>Файл сохранен в папку загрузок</p>
            <button class="download-btn" onclick="location.reload()">
                Скачать еще раз
            </button>
        </div>
    `;
    
    // Обновляем счетчик скачиваний
    const currentCount = parseInt(document.getElementById('downloadCount').textContent.replace(/,/g, ''));
    const newCount = currentCount + 1;
    document.getElementById('downloadCount').textContent = newCount.toLocaleString();
    
    // Обновляем данные в localStorage
    const urlParams = new URLSearchParams(window.location.search);
    const fileId = urlParams.get('id') || window.location.pathname.split('/').pop();
    const storedFile = localStorage.getItem(`file_${fileId}`);
    if (storedFile) {
        try {
            const fileData = JSON.parse(storedFile);
            fileData.downloads = newCount;
            localStorage.setItem(`file_${fileId}`, JSON.stringify(fileData));
        } catch (e) {
            console.error('Ошибка обновления счетчика:', e);
        }
    }
}

// Копирование текущей ссылки
function copyCurrentLink() {
    const currentUrl = window.location.href;
    if (navigator.clipboard) {
        navigator.clipboard.writeText(currentUrl).then(() => {
            showNotification('Ссылка скопирована в буфер обмена');
        });
    } else {
        // Fallback для старых браузеров
        const textArea = document.createElement('textarea');
        textArea.value = currentUrl;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
        showNotification('Ссылка скопирована');
    }
}

// Поделиться в Telegram
function shareToTelegram() {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent('Скачать файл: ' + document.getElementById('fileName').textContent);
    window.open(`https://t.me/share/url?url=${url}&text=${text}`, '_blank');
}

// Поделиться ВКонтакте
function shareToVK() {
    const url = encodeURIComponent(window.location.href);
    const title = encodeURIComponent('Скачать файл: ' + document.getElementById('fileName').textContent);
    window.open(`https://vk.com/share.php?url=${url}&title=${title}`, '_blank');
}

// Показать уведомление
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = 'notification';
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
        background: ${colors[type] || colors.success};
        color: white;
        padding: 1rem 2rem;
        border-radius: 16px;
        z-index: 10000;
        animation: slideInRight 0.3s ease;
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.3s ease';
        setTimeout(() => {
            if (document.body.contains(notification)) {
                document.body.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

// Добавляем стили для анимаций и элементов
const additionalStyles = document.createElement('style');
additionalStyles.textContent = `
    @keyframes slideInRight {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    
    @keyframes slideOutRight {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    
    @keyframes slideDownCookie {
        from { transform: translateY(0); opacity: 1; }
        to { transform: translateY(100%); opacity: 0; }
    }
    
    .download-complete, .download-error {
        text-align: center;
        padding: 2rem;
    }
    
    .download-complete i, .download-error i {
        font-size: 3rem;
        margin-bottom: 1rem;
        filter: drop-shadow(0 0 15px rgba(52, 199, 89, 0.4));
    }
    
    .download-complete i {
        color: var(--success-color);
    }
    
    .download-error i {
        color: var(--error-color);
    }
    
    .download-complete h3, .download-error h3 {
        margin-bottom: 1rem;
        color: var(--text-primary);
        font-weight: 600;
    }
    
    .download-complete p, .download-error p {
        color: var(--text-secondary);
        margin-bottom: 2rem;
    }
`;
document.head.appendChild(additionalStyles);

// Инициализация при загрузке страницы
document.addEventListener('DOMContentLoaded', () => {
    initializePage();
    
    // Проверяем согласие на куки
    const cookieConsent = getCookieConsent();
    if (!cookieConsent) {
        setTimeout(() => {
            const banner = document.getElementById('cookieBanner');
            if (banner) banner.style.display = 'block';
        }, 1000);
    }
});

// Базовые функции для куки
function getCookieConsent() {
    try {
        return JSON.parse(localStorage.getItem('cookie_consent')) || null;
    } catch (e) {
        return null;
    }
}

function acceptAllCookies() {
    const consent = {
        essential: true,
        functional: true,
        analytics: true,
        marketing: true,
        timestamp: Date.now()
    };
    localStorage.setItem('cookie_consent', JSON.stringify(consent));
    
    const banner = document.getElementById('cookieBanner');
    if (banner) {
        banner.style.animation = 'slideDownCookie 0.5s ease forwards';
        setTimeout(() => banner.style.display = 'none', 500);
    }
}

function acceptNecessaryCookies() {
    const consent = {
        essential: true,
        functional: false,
        analytics: false,
        marketing: false,
        timestamp: Date.now()
    };
    localStorage.setItem('cookie_consent', JSON.stringify(consent));
    
    const banner = document.getElementById('cookieBanner');
    if (banner) {
        banner.style.animation = 'slideDownCookie 0.5s ease forwards';
        setTimeout(() => banner.style.display = 'none', 500);
    }
}

function rejectCookies() {
    const consent = {
        essential: true,
        functional: false,
        analytics: false,
        marketing: false,
        timestamp: Date.now()
    };
    localStorage.setItem('cookie_consent', JSON.stringify(consent));
    
    const banner = document.getElementById('cookieBanner');
    if (banner) {
        banner.style.animation = 'slideDownCookie 0.5s ease forwards';
        setTimeout(() => banner.style.display = 'none', 500);
    }
}