const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, '../data/garden.db');

let db;

const initDb = () => {
  db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) console.error('Database error:', err);
    else console.log('✅ Connected to SQLite database');
  });

  // Create tables
  db.serialize(() => {
    // Plants table
    db.run(`
      CREATE TABLE IF NOT EXISTS plants (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        location TEXT NOT NULL,
        plantedDate TEXT,
        species TEXT,
        cameraId TEXT,
        createdAt TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Analysis records
    db.run(`
      CREATE TABLE IF NOT EXISTS analyses (
        id TEXT PRIMARY KEY,
        plantId TEXT NOT NULL,
        timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
        status TEXT,
        disease TEXT,
        severity TEXT,
        confidence REAL,
        recommendation TEXT,
        imageUrl TEXT,
        FOREIGN KEY (plantId) REFERENCES plants(id)
      )
    `);

    // Health history
    db.run(`
      CREATE TABLE IF NOT EXISTS healthHistory (
        id TEXT PRIMARY KEY,
        plantId TEXT NOT NULL,
        date TEXT DEFAULT CURRENT_TIMESTAMP,
        health TEXT,
        notes TEXT,
        FOREIGN KEY (plantId) REFERENCES plants(id)
      )
    `);

    // Alerts/Notifications
    db.run(`
      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY,
        plantId TEXT NOT NULL,
        type TEXT,
        message TEXT,
        sentAt TEXT DEFAULT CURRENT_TIMESTAMP,
        read INTEGER DEFAULT 0,
        FOREIGN KEY (plantId) REFERENCES plants(id)
      )
    `);
  });
};

const getDb = () => db;

module.exports = { initDb, getDb };
