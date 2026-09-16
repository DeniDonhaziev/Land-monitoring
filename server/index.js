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
app.use(express.json());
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
