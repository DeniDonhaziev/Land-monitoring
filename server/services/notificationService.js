const twilio = require('twilio');
const { getDb } = require('../db');
const { v4: uuidv4 } = require('uuid');

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

const sendAlert = async (plantId, diseaseType, recommendation) => {
  try {
    const db = getDb();

    // Get plant info
    db.get('SELECT * FROM plants WHERE id = ?', [plantId], async (err, plant) => {
      if (err || !plant) return;

      // Save alert to database
      const alertId = uuidv4();
      const message = `⚠️ ${plant.name} at ${plant.location} has ${diseaseType}. ${recommendation}`;

      db.run(
        'INSERT INTO alerts (id, plantId, type, message) VALUES (?, ?, ?, ?)',
        [alertId, plantId, diseaseType, message],
        (err) => {
          if (err) console.error('Failed to save alert:', err);
        }
      );

      // Send SMS (optional - requires Twilio setup)
      try {
        if (process.env.TWILIO_ACCOUNT_SID) {
          await client.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER,
            to: process.env.OWNER_PHONE || '+1234567890'
          });
        }
      } catch (smsError) {
        console.warn('SMS not sent (Twilio not configured):', smsError.message);
      }
    });
  } catch (error) {
    console.error('Error sending alert:', error);
  }
};

const getAlerts = (callback) => {
  const db = getDb();
  db.all(
    `SELECT a.*, p.name as plantName, p.location
     FROM alerts a
     JOIN plants p ON a.plantId = p.id
     ORDER BY a.sentAt DESC LIMIT 20`,
    callback
  );
};

module.exports = { sendAlert, getAlerts };
