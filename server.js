const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// Создаем папку для загрузок
const uploadsDir = './uploads';
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
}

// База данных файлов (в реальном проекте используйте MongoDB/PostgreSQL)
let filesDB = {};

// Настройка multer для загрузки файлов
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        const shortCode = generateShortCode();
        const extension = path.extname(file.originalname);
        const filename = shortCode + extension;
        cb(null, filename);
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 1024 * 1024 * 1024 // 1GB
    },
    fileFilter: (req, file, cb) => {
        // Разрешаем все типы файлов
        cb(null, true);
    }
});

// Генерация короткого кода
function generateShortCode() {
    return crypto.randomBytes(3).toString('hex');
}

// Маршрут для загрузки файлов
app.post('/api/upload', upload.single('file'), (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'Файл не загружен' });
        }

        const shortCode = path.parse(req.file.filename).name;
        const fileData = {
            shortCode: shortCode,
            originalName: req.file.originalname,
            filename: req.file.filename,
            size: req.file.size,
            mimetype: req.file.mimetype,
            uploadTime: new Date().toISOString(),
            downloads: 0,
            duration: req.body.duration || 'forever',
            password: req.body.password || null,
            downloadLimit: req.body.downloadLimit ? parseInt(req.body.downloadLimit) : null,
            maxDownloads: req.body.downloadLimit ? parseInt(req.body.downloadLimit) : null
        };

        // Сохраняем в "базу данных"
        filesDB[shortCode] = fileData;

        // Устанавливаем автоудаление для временных файлов
        if (fileData.duration === 'month') {
            setTimeout(() => {
                deleteFile(shortCode);
            }, 30 * 24 * 60 * 60 * 1000); // 30 дней
        }

        res.json({
            success: true,
            shortCode: shortCode,
            shortLink: `${req.protocol}://${req.get('host')}/${shortCode}`,
            fileName: fileData.originalName,
            fileSize: fileData.size
        });

    } catch (error) {
        console.error('Ошибка загрузки:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Маршрут для получения информации о файле
app.get('/api/file/:shortCode', (req, res) => {
    const shortCode = req.params.shortCode;
    const fileData = filesDB[shortCode];

    if (!fileData) {
        return res.status(404).json({ error: 'Файл не найден' });
    }

    // Проверяем лимит скачиваний
    if (fileData.downloadLimit && fileData.downloads >= fileData.downloadLimit) {
        return res.status(410).json({ error: 'Лимит скачиваний исчерпан' });
    }

    res.json({
        fileName: fileData.originalName,
        fileSize: fileData.size,
        type: fileData.mimetype,
        uploadTime: fileData.uploadTime,
        downloads: fileData.downloads,
        duration: fileData.duration,
        hasPassword: !!fileData.password,
        downloadLimit: fileData.downloadLimit
    });
});

// Маршрут для скачивания файла
app.get('/api/download/:shortCode', (req, res) => {
    const shortCode = req.params.shortCode;
    const password = req.query.password;
    const fileData = filesDB[shortCode];

    if (!fileData) {
        return res.status(404).json({ error: 'Файл не найден' });
    }

    // Проверяем пароль
    if (fileData.password && fileData.password !== password) {
        return res.status(401).json({ error: 'Неверный пароль' });
    }

    // Проверяем лимит скачиваний
    if (fileData.downloadLimit && fileData.downloads >= fileData.downloadLimit) {
        return res.status(410).json({ error: 'Лимит скачиваний исчерпан' });
    }

    const filePath = path.join(uploadsDir, fileData.filename);

    // Проверяем существование файла
    if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'Файл не найден на сервере' });
    }

    // Увеличиваем счетчик скачиваний
    fileData.downloads++;

    // Удаляем одноразовые файлы после скачивания
    if (fileData.duration === 'once') {
        setTimeout(() => {
            deleteFile(shortCode);
        }, 1000);
    }

    // Отправляем файл
    res.download(filePath, fileData.originalName, (err) => {
        if (err) {
            console.error('Ошибка скачивания:', err);
        }
    });
});

// Функция удаления файла
function deleteFile(shortCode) {
    const fileData = filesDB[shortCode];
    if (fileData) {
        const filePath = path.join(uploadsDir, fileData.filename);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
        delete filesDB[shortCode];
        console.log(`Файл ${shortCode} удален`);
    }
}

// Маршрут для главной страницы
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Маршрут для страницы скачивания
app.get('/:shortCode', (req, res) => {
    const shortCode = req.params.shortCode;
    
    // Проверяем, существует ли файл
    if (filesDB[shortCode]) {
        res.sendFile(path.join(__dirname, 'download.html'));
    } else {
        res.status(404).send('Файл не найден');
    }
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`🚀 Сервер запущен на порту ${PORT}`);
    console.log(`📁 Файлы сохраняются в: ${path.resolve(uploadsDir)}`);
    console.log(`🌐 Откройте: http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('\n🛑 Сервер останавливается...');
    process.exit(0);
});