# Garden Monitor 🌱

AI-powered plant disease monitoring system with camera surveillance and intelligent analysis.

## Features

- 📹 **Camera Integration** — Connect surveillance cameras to monitor plants
- 🤖 **AI Analysis** — Automatic disease detection and plant health assessment
- 📊 **Health Reports** — Track plant history and health metrics
- 🔔 **Smart Alerts** — Real-time SMS/push notifications when issues detected
- 💡 **Recommendations** — Get actionable advice for plant care and treatment
- 📱 **Mobile App** — Monitor your garden from anywhere

## Tech Stack

- **Frontend:** React + Vite + CSS
- **Backend:** Node.js + Express
- **Database:** SQLite
- **Notifications:** Twilio (SMS)
- **AI:** Google Cloud Vision API (configurable)

## Quick Start

### Prerequisites
- Node.js 16+
- npm or yarn

### Installation

```bash
# Clone the repository
cd frctkm

# Install dependencies
npm install

# Create .env file with your configuration
cp .env.example .env

# Edit .env and add your API keys:
# - TWILIO_ACCOUNT_SID
# - TWILIO_AUTH_TOKEN
# - GOOGLE_CLOUD_API_KEY (optional)
# - OWNER_PHONE (your phone for alerts)
```

### Running the Project

```bash
# Development mode (runs both server and client)
npm run dev

# Server only
npm run server

# Client only
npm run client

# Build for production
npm run build
```

The app will be available at `http://localhost:3000`

## API Endpoints

### Plants
- `GET /api/plants` — List all plants
- `GET /api/plants/:id` — Get plant details with analysis history
- `POST /api/plants` — Add new plant
- `PUT /api/plants/:id` — Update plant info
- `DELETE /api/plants/:id` — Remove plant

### Analysis
- `POST /api/analysis/analyze` — Analyze plant image
- `GET /api/analysis/:plantId` — Get analysis history
- `POST /api/analysis/:plantId/health` — Record health check

### Alerts
- `GET /api/alerts` — Get recent alerts

## Database Schema

### Plants
```
- id (UUID)
- name (string)
- location (string)
- species (string)
- cameraId (string)
- plantedDate (ISO date)
- createdAt (timestamp)
```

### Analyses
```
- id (UUID)
- plantId (FK)
- timestamp (ISO date)
- status (healthy/diseased)
- disease (string)
- severity (low/medium/high/critical)
- confidence (0-1)
- recommendation (text)
- imageUrl (string)
```

### Health History
```
- id (UUID)
- plantId (FK)
- date (timestamp)
- health (string)
- notes (text)
```

### Alerts
```
- id (UUID)
- plantId (FK)
- type (disease/warning/info)
- message (text)
- sentAt (timestamp)
- read (boolean)
```

## Configuration

### Environment Variables

```env
# Server
PORT=3000
DATABASE_PATH=./data/garden.db

# Twilio (SMS notifications)
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+1234567890
OWNER_PHONE=+1234567890

# Google Cloud (AI analysis)
GOOGLE_CLOUD_API_KEY=your_api_key
```

## Integrating with Real AI

Currently, the system uses mock AI analysis. To integrate with real services:

### Google Cloud Vision API

1. Set up a Google Cloud project
2. Enable Vision API
3. Create a service account
4. Add `GOOGLE_CLOUD_API_KEY` to `.env`

Update `server/services/aiService.js`:

```javascript
const vision = require('@google-cloud/vision');

const analyzeImage = async (imageUrl) => {
  const client = new vision.ImageAnnotatorClient();
  // ... implement analysis
};
```

### Custom TensorFlow Model

Train a plant disease model and integrate it:

```javascript
const tf = require('@tensorflow/tfjs');
const model = await tf.loadLayersModel('model.json');
// ... implement prediction
```

## Development Tips

- The mock AI service randomly returns healthy or diseased plants for testing
- Camera images should be provided as URLs
- SMS alerts require valid Twilio credentials
- Database is auto-initialized on first run

## Troubleshooting

**Port already in use:**
```bash
# Use a different port
PORT=3001 npm run dev
```

**Database errors:**
```bash
# Reset the database
rm data/garden.db
npm run dev
```

**SMS not sending:**
- Verify Twilio credentials in `.env`
- Check phone number format: `+[country code][number]`
- See console logs for detailed errors

## Future Enhancements

- [ ] Real-time camera feeds
- [ ] Mobile app (React Native)
- [ ] ML model training on local plant images
- [ ] Multiple user accounts
- [ ] Fertilizer recommendations
- [ ] Pest identification
- [ ] Weather integration
- [ ] Community plant database

## License

MIT

## Support

For issues or questions, check the documentation or create an issue.
