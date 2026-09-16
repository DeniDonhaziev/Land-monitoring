const express = require('express');
const { getAlerts } = require('../services/notificationService');

const router = express.Router();

router.get('/', (req, res) => {
  getAlerts((err, alerts) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(alerts || []);
  });
});

module.exports = router;
