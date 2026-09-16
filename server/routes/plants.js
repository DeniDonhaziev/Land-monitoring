const express = require('express');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');

const router = express.Router();

// Get all plants
router.get('/', (req, res) => {
  const db = getDb();
  db.all('SELECT * FROM plants ORDER BY createdAt DESC', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows || []);
  });
});

// Get plant by ID with latest analysis
router.get('/:id', (req, res) => {
  const db = getDb();
  const plantId = req.params.id;

  db.get('SELECT * FROM plants WHERE id = ?', [plantId], (err, plant) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!plant) return res.status(404).json({ error: 'Plant not found' });

    db.all('SELECT * FROM analyses WHERE plantId = ? ORDER BY timestamp DESC LIMIT 10',
      [plantId],
      (err, analyses) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ ...plant, analyses: analyses || [] });
      }
    );
  });
});

// Create new plant
router.post('/', (req, res) => {
  const { name, location, species, cameraId } = req.body;

  if (!name || !location) {
    return res.status(400).json({ error: 'Name and location required' });
  }

  const db = getDb();
  const id = uuidv4();
  const now = new Date().toISOString();

  db.run(
    'INSERT INTO plants (id, name, location, species, cameraId, plantedDate, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, name, location, species, cameraId, now, now],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id, name, location, species, cameraId, createdAt: now });
    }
  );
});

// Update plant
router.put('/:id', (req, res) => {
  const { name, location, species } = req.body;
  const db = getDb();

  db.run(
    'UPDATE plants SET name = ?, location = ?, species = ? WHERE id = ?',
    [name, location, species, req.params.id],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ success: true });
    }
  );
});

// Delete plant
router.delete('/:id', (req, res) => {
  const db = getDb();
  const plantId = req.params.id;

  db.run('DELETE FROM plants WHERE id = ?', [plantId], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ success: true });
  });
});

module.exports = router;
