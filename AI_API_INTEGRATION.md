# 🤖 AI API Integration Guide

## Текущее состояние

Приложение использует **mock AI сервис** для анализа растений (70% здоровые, 30% болезни).

**Готово к интеграции реального API!** ✅

## Как подключить твой API

### 1️⃣ Где находится AI логика

**Файл:** `src/App.jsx` (строки 271-307)

Функция `handleAnalyzeImage()` сейчас использует `Math.random()` для имитации анализа.

### 2️⃣ Что нужно отправить на API

```javascript
{
  imageUrl: "base64 or URL",  // Картинка растения
  plantName: "Tomato",         // Имя растения (опционально)
  plantSpecies: "Solanum lycopersicum"  // Вид растения (опционально)
}
```

### 3️⃣ Что ожидаем получить от API

```javascript
{
  status: "healthy" or "diseased",
  disease: "Powdery Mildew" or null,
  severity: "low" | "medium" | "high" | "critical" or null,
  confidence: 0.95,  // 0-1
  recommendation: "Apply sulfur-based fungicide",
  disease_details: {
    name: "Powdery Mildew",
    description: "...",
    treatment: "..."
  }
}
```

### 4️⃣ Шаги для интеграции

#### Вариант А: Backend API (Node.js/Express)

**Файл:** `server/index.js`

Добавить новый endpoint:

```javascript
app.post('/api/analyze-plant', async (req, res) => {
  try {
    const { imageUrl, plantName, plantSpecies } = req.body;
    
    // Отправить на твой AI API
    const response = await fetch('https://your-ai-api.com/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.AI_API_KEY}`
      },
      body: JSON.stringify({
        image_url: imageUrl,
        plant_name: plantName,
        plant_species: plantSpecies
      })
    });

    const result = await response.json();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});
```

#### Вариант Б: Прямой запрос с Frontend

**Файл:** `src/App.jsx` (функция `handleAnalyzeImage`)

```javascript
const handleAnalyzeImage = async (imageUrl) => {
  setAnalyzing(true);
  
  try {
    // Прямой запрос к AI API
    const response = await fetch('https://your-ai-api.com/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.REACT_APP_AI_API_KEY}`
      },
      body: JSON.stringify({
        image_url: imageUrl,
        plant_name: plant.name,
        plant_species: plant.species
      })
    });

    const analysis = await response.json();
    
    // Сохранить результат
    setAnalyses(prev => ({
      ...prev,
      [selectedPlantId]: [analysis, ...(prev[selectedPlantId] || [])]
    }));
    
    setImageUrl('');
  } catch (error) {
    console.error('Analysis failed:', error);
    alert('Failed to analyze plant');
  } finally {
    setAnalyzing(false);
  }
};
```

### 5️⃣ Переменные окружения

Добавить в `.env`:

```env
# Для Backend
AI_API_KEY=your_api_key_here
AI_API_URL=https://your-ai-api.com/analyze

# Для Frontend (добавить REACT_APP_ prefix для Vite)
VITE_AI_API_KEY=your_api_key_here
VITE_AI_API_URL=https://your-ai-api.com/analyze
```

**⚠️ Важно:** Никогда не коммитить `.env` файл с реальными ключами!

### 6️⃣ Где сейчас находится mock логика

**Функция:** `handleAnalyzeImage()` в `App.jsx`

Текущий код:
```javascript
const isHealthy = Math.random() < 0.7;  // 70% здоровые
const disease = diseases[Math.floor(Math.random() * diseases.length)];
```

**Заменить на:** реальный API вызов

### 7️⃣ Поддерживаемые форматы изображений

✅ Текущие возможности:
- URL картинок
- Base64 данные (с камеры телефона)
- Локальные файлы (конвертируются в base64)

### 8️⃣ Обработка ошибок

Приложение должно корректно обрабатывать:
- ❌ Медленные ответы API
- ❌ Ошибки авторизации (401)
- ❌ Ошибки валидации (400)
- ❌ Внутренние ошибки сервера (500)
- ❌ Сетевые ошибки

## Примеры популярных AI API для анализа растений

1. **Hugging Face** (бесплатно)
   - API: `https://huggingface.co/inference-api`
   - Модель: `nresearch/plant-disease-detection`

2. **Google Vision API**
   - Может работать с plant recognition
   
3. **PlantSnap API**
   - Специализирован на растениях

4. **Custom модель на TensorFlow.js**
   - Запускается прямо в браузере

## Готов? 🚀

1. Подготовь API endpoint
2. Скинь мне:
   - URL API
   - Формат запроса
   - Формат ответа
   - Как получить API ключ (если нужен)

Я быстро всё подключу! ⚡
