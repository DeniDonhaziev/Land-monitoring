# 🌱 Garden Monitor — Быстрый старт

## 1️⃣ Конфигурация

Скопируй `.env.example` в `.env` и добавь свои значения:

```bash
cp .env.example .env
```

**Минимально нужно:**
- `TWILIO_ACCOUNT_SID` — для SMS уведомлений
- `TWILIO_AUTH_TOKEN`
- `OWNER_PHONE` — твой номер для алертов

**Опционально:**
- `GOOGLE_CLOUD_API_KEY` — для AI анализа растений

## 2️⃣ Запуск проекта

### Режим разработки (фронт + бэк одновременно)
```bash
npm run dev
```

Приложение откроется на **http://localhost:3000**

### Только сервер
```bash
npm run server
```

### Только клиент (React)
```bash
npm run client
```

## 3️⃣ Структура проекта

```
frctkm/
├── server/              # Node.js + Express API
│   ├── index.js
│   ├── db.js           # SQLite база данных
│   ├── routes/         # API endpoints
│   └── services/       # ИИ и уведомления
├── src/                # React приложение
│   ├── App.jsx
│   └── components/
├── package.json
└── .env               # Твоя конфигурация
```

## 4️⃣ Функциональность

### Растения
- ➕ Добавить новое растение с названием и локацией
- 👀 Просмотреть детали и историю каждого растения
- 🗑️ Удалить растение

### Анализ
- 📸 Загрузить фото растения (URL)
- 🤖 Автоматический анализ болезней (mock AI)
- 💡 Получить рекомендации по лечению

### Уведомления
- 🔔 Реальные SMS-уведомления при обнаружении болезни
- 📊 История всех алертов в приложении
- 📋 Полный отчет по здоровью растения

## 5️⃣ API Endpoints

```
GET    /api/plants              # Все растения
POST   /api/plants              # Добавить растение
GET    /api/plants/:id          # Детали растения
PUT    /api/plants/:id          # Обновить
DELETE /api/plants/:id          # Удалить

POST   /api/analysis/analyze    # Анализ фото
GET    /api/analysis/:plantId   # История анализа

GET    /api/alerts              # Все алерты
```

## 6️⃣ Интеграция с реальным ИИ

### Google Cloud Vision API
Обновь `server/services/aiService.js`:

```javascript
const vision = require('@google-cloud/vision');

const analyzeImage = async (imageUrl) => {
  const client = new vision.ImageAnnotatorClient({
    apiKey: process.env.GOOGLE_CLOUD_API_KEY
  });
  
  const request = {
    image: { source: { imageUri: imageUrl } },
  };

  const results = await client.labelDetection(request);
  // ... анализ результатов
};
```

### Custom ML модель (TensorFlow)
```bash
npm install @tensorflow/tfjs @tensorflow/tfjs-node
```

## 7️⃣ Проблемы и решения

### "Port already in use"
```bash
PORT=3001 npm run dev
```

### "Database error"
```bash
rm data/garden.db
npm run dev
```

### "SMS не отправляется"
1. Проверь Twilio credentials в `.env`
2. Формат номера: `+[код страны][номер]`
3. Посмотри логи в консоли

## 8️⃣ Типичные варианты использования

### Сценарий 1: Мониторинг сада
1. Добавь растения → укажи их локацию
2. Загружай фото каждый день
3. ИИ автоматически анализирует
4. Получай SMS если что-то не так

### Сценарий 2: Отчеты по здоровью
1. Открой детали растения
2. Посмотри историю анализов
3. Экспортируй отчет (можно добавить)

### Сценарий 3: Интеграция с камерами
Подключи IP-камеру сада:
```javascript
// server/services/cameraService.js
const getCameraSnapshot = async (cameraId) => {
  const url = `http://camera-ip:8080/snapshot?camera=${cameraId}`;
  return url; // передай это в analyzeImage()
};
```

## 📚 Дальнейшее развитие

- [ ] Интеграция с IP-камерами
- [ ] Регулярный автоматический мониторинг
- [ ] Графики здоровья растений
- [ ] Рекомендации по удобрениям
- [ ] Мобильное приложение (React Native)
- [ ] История фото для каждого растения
- [ ] Сравнение с эталонными растениями
- [ ] Интеграция с погодой

## 🚀 Production

Для развертывания:

```bash
npm run build      # Собрать фронт
npm run server     # Запустить на production
```

Используй **PM2** или **Docker** для долгоживущих процессов.

---

**Готово!** Проект полностью функционален и готов к расширению. Начни с добавления растений и тестирования анализа.
