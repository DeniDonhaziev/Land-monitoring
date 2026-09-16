const twilio = require('twilio');
const { getDb } = require('../db');
const { v4: uuidv4 } = require('uuid');

let client = null;

const getTwilioClient = () => {
  if (!client && process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    client = twilio(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
  }
  return client;
};

const sendAlert = async (plantId, diseaseType, recommendation) => {
  try {
    const db = getDb();

    db.get('SELECT * FROM plants WHERE id = ?', [plantId], async (err, plant) => {
      if (err || !plant) return;

      const alertId = uuidv4();
      const message = `⚠️ ${plant.name} at ${plant.location} has ${diseaseType}. ${recommendation}`;

      db.run(
        'INSERT INTO alerts (id, plantId, type, message) VALUES (?, ?, ?, ?)',
        [alertId, plantId, diseaseType, message],
        (err) => {
          if (err) console.error('Failed to save alert:', err);
        }
      );

      try {
        const twilioClient = getTwilioClient();
        if (twilioClient && process.env.TWILIO_PHONE_NUMBER && process.env.OWNER_PHONE) {
          await twilioClient.messages.create({
            body: message,
            from: process.env.TWILIO_PHONE_NUMBER,
            to: process.env.OWNER_PHONE
          });
          console.log('✅ SMS sent for:', plant.name);
        } else if (!twilioClient) {
          console.log('ℹ️ Twilio not configured (SMS disabled)');
        }
      } catch (smsError) {
        console.warn('⚠️ SMS error:', smsError.message);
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

