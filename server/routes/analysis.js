const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');
const { analyzeImage } = require('../services/aiService');
const { sendAlert } = require('../services/notificationService');

const router = express.Router();

// Analyze plant image
router.post('/analyze', async (req, res) => {
  const { plantId, imageUrl } = req.body;

  if (!plantId || !imageUrl) {
    return res.status(400).json({ error: 'plantId and imageUrl required' });
  }

  try {
    const analysis = await analyzeImage(imageUrl);
    const db = getDb();
    const id = uuidv4();
    const now = new Date().toISOString();

    // Save analysis
    db.run(
      `INSERT INTO analyses (id, plantId, timestamp, status, disease, severity, confidence, recommendation, imageUrl)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, plantId, now, analysis.status, analysis.disease, analysis.severity, analysis.confidence, analysis.recommendation, imageUrl],
      async (err) => {
        if (err) return res.status(500).json({ error: err.message });

        // Send alert if disease detected
        if (analysis.status === 'diseased') {
          await sendAlert(plantId, analysis.disease, analysis.recommendation);
        }

        res.status(201).json({ id, ...analysis, timestamp: now });
      }
    );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get analysis history for plant
router.get('/:plantId', (req, res) => {
  const db = getDb();
  db.all(
    'SELECT * FROM analyses WHERE plantId = ? ORDER BY timestamp DESC LIMIT 50',
    [req.params.plantId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows || []);
    }
  );
});

// Get health history
router.get('/:plantId/health', (req, res) => {
  const db = getDb();
  db.all(
    'SELECT * FROM healthHistory WHERE plantId = ? ORDER BY date DESC LIMIT 30',
    [req.params.plantId],
    (err, rows) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows || []);
    }
  );
});

// Record health check
router.post('/:plantId/health', (req, res) => {
  const { health, notes } = req.body;
  const db = getDb();
  const id = uuidv4();
  const now = new Date().toISOString();

  db.run(
    'INSERT INTO healthHistory (id, plantId, date, health, notes) VALUES (?, ?, ?, ?, ?)',
    [id, req.params.plantId, now, health, notes],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id, health, notes, date: now });
    }
  );
});

module.exports = router;
