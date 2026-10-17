const express = require('express');
const path = require('path');
const dotenv = require('dotenv');
const { initDb } = require('./db');
const plantRoutes = require('./routes/plants');
const analysisRoutes = require('./routes/analysis');
const alertRoutes = require('./routes/alerts');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json({ limit: '12mb' }));

app.post('/api/vision', async (req, res) => {
  try {
    const { analyzePlantPhoto } = await import('./openrouter.mjs');
    const result = await analyzePlantPhoto(
      req.body?.image,
      process.env.OPENROUTER_API_KEY,
      process.env.OPENROUTER_MODEL,
    );
    res.json(result);
  } catch (error) {
    res.status(502).json({ error: error.message || 'ИИ не ответил' });
  }
});
app.use(express.static(path.join(__dirname, '../dist')));

// Initialize database
initDb();

// Routes
app.use('/api/plants', plantRoutes);
app.use('/api/analysis', analysisRoutes);
app.use('/api/alerts', alertRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() });
});

// Serve React app
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../dist/index.html'));
});

app.listen(PORT, () => {
  console.log(`🌱 Garden Monitor running on http://localhost:${PORT}`);
});
