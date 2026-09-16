import React, { useState, useEffect } from 'react';
import './App.css';
import PlantList from './components/PlantList';
import PlantDetail from './components/PlantDetail';
import AlertPanel from './components/AlertPanel';

function App() {
  const [plants, setPlants] = useState([]);
  const [selectedPlant, setSelectedPlant] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlants();
    fetchAlerts();
    const interval = setInterval(fetchAlerts, 30000); // Check alerts every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchPlants = async () => {
    try {
      const res = await fetch('/api/plants');
      const data = await res.json();
      setPlants(data);
      setLoading(false);
    } catch (err) {
      console.error('Failed to fetch plants:', err);
      setLoading(false);
    }
  };

  const fetchAlerts = async () => {
    try {
      const res = await fetch('/api/alerts');
      const data = await res.json();
      setAlerts(data || []);
    } catch (err) {
      console.error('Failed to fetch alerts:', err);
    }
  };

  const handleAddPlant = async (plantData) => {
    try {
      const res = await fetch('/api/plants', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plantData)
      });
      if (res.ok) {
        fetchPlants();
      }
    } catch (err) {
      console.error('Failed to add plant:', err);
    }
  };

  const handleAnalyze = async (plantId, imageUrl) => {
    try {
      const res = await fetch('/api/analysis/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plantId, imageUrl })
      });
      if (res.ok) {
        const analysis = await res.json();
        setSelectedPlant(prev => ({
          ...prev,
          analyses: [analysis, ...(prev?.analyses || [])]
        }));
      }
    } catch (err) {
      console.error('Failed to analyze:', err);
    }
  };

  return (
    <div className="app">
      <header className="header">
        <h1>🌱 Garden Monitor</h1>
        <p>AI-powered plant health surveillance</p>
      </header>

      <div className="container">
        <div className="sidebar">
          <PlantList
            plants={plants}
            selectedPlant={selectedPlant}
            onSelect={setSelectedPlant}
            onAddPlant={handleAddPlant}
            loading={loading}
          />
          <AlertPanel alerts={alerts} />
        </div>

        <main className="content">
          {selectedPlant ? (
            <PlantDetail
              plant={selectedPlant}
              onAnalyze={handleAnalyze}
              onUpdate={fetchPlants}
            />
          ) : (
            <div className="empty-state">
              <p>Select a plant to view details</p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
