import React from 'react';
import '../styles/App.css';

function App() {
  const [activeTab, setActiveTab] = React.useState('dashboard');
  const [plants, setPlants] = React.useState([
    { id: '1', name: 'Tomatoes', location: 'Bed A', species: 'Solanum lycopersicum', status: 'healthy' },
    { id: '2', name: 'Cucumbers', location: 'Greenhouse', species: 'Cucumis sativus', status: 'healthy' },
    { id: '3', name: 'Bell Pepper', location: 'Pot 3', species: 'Capsicum annuum', status: 'healthy' }
  ]);
  const [analyses, setAnalyses] = React.useState({});
  const [showAddPlantModal, setShowAddPlantModal] = React.useState(false);
  const [selectedPlantId, setSelectedPlantId] = React.useState(null);

  const handleAddPlant = (plantData) => {
    const newPlant = {
      id: Date.now().toString(),
      ...plantData,
      status: 'healthy'
    };
    setPlants([...plants, newPlant]);
    setShowAddPlantModal(false);
  };

  const handleAnalyzeImage = (imageUrl) => {
    const isHealthy = Math.random() < 0.7;
    const diseases = [
      { name: 'Powdery Mildew', severity: 'medium', recommendation: 'Apply sulfur-based fungicide' },
      { name: 'Leaf Spot', severity: 'high', recommendation: 'Remove infected leaves and apply copper fungicide' },
      { name: 'Root Rot', severity: 'critical', recommendation: 'Improve drainage and reduce watering' }
    ];

    const disease = diseases[Math.floor(Math.random() * diseases.length)];
    const analysis = {
      id: Date.now(),
      status: isHealthy ? 'healthy' : 'diseased',
      disease: isHealthy ? null : disease.name,
      severity: isHealthy ? null : disease.severity,
      confidence: 0.85 + Math.random() * 0.14,
      recommendation: isHealthy ? 'Plant looks great! Continue regular care.' : disease.recommendation,
      timestamp: new Date().toISOString(),
      imageUrl
    };

    setAnalyses(prev => ({
      ...prev,
      [selectedPlantId]: [analysis, ...(prev[selectedPlantId] || [])]
    }));

    setPlants(prev => prev.map(p =>
      p.id === selectedPlantId
        ? { ...p, status: isHealthy ? 'healthy' : 'warning' }
        : p
    ));
  };

  return (
    <div className="app">
      {/* Header */}
      <div className="header">
        <div className="header-left">
          <span style={{ fontSize: 18 }}>≡</span>
          <span className="header-title">Garden dashboard</span>
        </div>
        <div className="header-icons">
          <button className="icon-btn">↗️</button>
          <button className="icon-btn">👤</button>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {['dashboard', 'plants', 'analysis', 'profile'].map(tab => (
          <button
            key={tab}
            className={`tab ${activeTab === tab ? 'active' : ''}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="container">
        {activeTab === 'dashboard' && (
          <Dashboard plants={plants} onAddPlant={() => setShowAddPlantModal(true)} onSelectPlant={setSelectedPlantId} />
        )}
        {activeTab === 'plants' && (
          <Plants plants={plants} onAddPlant={() => setShowAddPlantModal(true)} onSelectPlant={setSelectedPlantId} />
        )}
        {activeTab === 'analysis' && (
          <Analysis analyses={analyses} plants={plants} />
        )}
        {activeTab === 'profile' && <Profile />}
      </div>

      {/* Bottom Navigation */}
      <div className="bottom-nav">
        <button className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>🏠</button>
        <button className={`nav-item ${activeTab === 'plants' ? 'active' : ''}`} onClick={() => setActiveTab('plants')}>🌿</button>
        <button className={`nav-item ${activeTab === 'analysis' ? 'active' : ''}`} onClick={() => setActiveTab('analysis')}>📊</button>
        <button className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>👤</button>
      </div>

      {/* Add Plant Modal */}
      {showAddPlantModal && (
        <div className="modal-overlay active">
          <div className="modal-content">
            <div className="modal-header">
              <h2>Add New Plant</h2>
              <button className="close-btn" onClick={() => setShowAddPlantModal(false)}>✕</button>
            </div>
            <AddPlantForm onAdd={handleAddPlant} onClose={() => setShowAddPlantModal(false)} />
          </div>
        </div>
      )}

      {/* Plant Detail Modal */}
      {selectedPlantId && (
        <PlantDetailModal
          plantId={selectedPlantId}
          plant={plants.find(p => p.id === selectedPlantId)}
          analyses={analyses[selectedPlantId] || []}
          onAnalyze={handleAnalyzeImage}
          onClose={() => setSelectedPlantId(null)}
        />
      )}
    </div>
  );
}

function Dashboard({ plants, onAddPlant, onSelectPlant }) {
  return (
    <>
      <h1 className="section-title">Plant Center</h1>
      <p className="section-subtitle">Overview</p>

      <div className="status-card">
        <div className="status-badge">🟢 Live</div>
        <div className="status-title">Plant Health Monitoring</div>
        <div className="status-subtitle">Active monitoring: {plants.length} plants</div>
        <a className="status-link">View Status →</a>
      </div>

      <div className="section-header">
        <span className="section-header-title">Active Plants</span>
        <button className="see-all" onClick={onAddPlant}>+ Add</button>
      </div>

      {plants.map(plant => (
        <div key={plant.id} className="plant-card" onClick={() => onSelectPlant(plant.id)}>
          <div className="plant-header">
            <div className="plant-image-small">🌿</div>
            <div className="plant-info">
              <div className="plant-name">{plant.name}</div>
              <div className="plant-location">📍 {plant.location}</div>
            </div>
          </div>
          <div className="plant-status">● {plant.status === 'healthy' ? 'Healthy' : 'Needs Attention'}</div>
        </div>
      ))}

      <div style={{ marginTop: 24 }}>
        <div className="section-header">
          <span className="section-header-title">Monitoring Experiments</span>
          <a className="see-all">See all</a>
        </div>
        <div className="experiments-grid">
          <div className="experiment-card">
            <div className="experiment-name">Growth Rate</div>
            <div className="experiment-stage">Phase 1</div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: '65%' }}></div></div>
            <div className="progress-percent">65%</div>
          </div>
          <div className="experiment-card">
            <div className="experiment-name">Nutrient Uptake</div>
            <div className="experiment-stage">Phase 2</div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: '42%' }}></div></div>
            <div className="progress-percent">42%</div>
          </div>
          <div className="experiment-card">
            <div className="experiment-name">Disease Resistance</div>
            <div className="experiment-stage">Phase 3</div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: '78%' }}></div></div>
            <div className="progress-percent">78%</div>
          </div>
        </div>
      </div>

      <div className="conditions-section">
        <div className="conditions-title">Garden Environment</div>
        <div className="conditions-grid">
          <div className="condition">
            <div className="condition-icon">🌡️</div>
            <div className="condition-value">24.2°C</div>
            <div className="condition-label">Temperature</div>
            <div className="condition-status"></div>
          </div>
          <div className="condition">
            <div className="condition-icon">💧</div>
            <div className="condition-value">65%</div>
            <div className="condition-label">Humidity</div>
            <div className="condition-status"></div>
          </div>
          <div className="condition">
            <div className="condition-icon">💨</div>
            <div className="condition-value">430 ppm</div>
            <div className="condition-label">CO₂</div>
            <div className="condition-status"></div>
          </div>
        </div>
      </div>
    </>
  );
}

function Plants({ plants, onAddPlant, onSelectPlant }) {
  return (
    <>
      <h1 className="section-title">All Plants</h1>
      <p className="section-subtitle">Manage your garden</p>

      {plants.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🌿</div>
          <p>No plants yet. Add your first plant!</p>
          <button className="btn" onClick={onAddPlant} style={{ marginTop: 20, maxWidth: 200, marginLeft: 'auto', marginRight: 'auto' }}>
            + Add Plant
          </button>
        </div>
      ) : (
        plants.map(plant => (
          <div key={plant.id} className="plant-card" onClick={() => onSelectPlant(plant.id)}>
            <div className="plant-header">
              <div className="plant-image-small">🌿</div>
              <div className="plant-info">
                <div className="plant-name">{plant.name}</div>
                <div className="plant-location">📍 {plant.location}</div>
                {plant.species && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 4 }}>{plant.species}</div>}
              </div>
            </div>
            <div className="plant-status">● {plant.status === 'healthy' ? 'Healthy' : 'Needs Attention'}</div>
          </div>
        ))
      )}
    </>
  );
}

function Analysis({ analyses, plants }) {
  const allAnalyses = [];
  for (let plantId in analyses) {
    allAnalyses.push(...analyses[plantId].map(a => ({ ...a, plantId })));
  }
  allAnalyses.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return (
    <>
      <h1 className="section-title">Analysis History</h1>
      <p className="section-subtitle">Plant health reports</p>

      {allAnalyses.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📊</div>
          <p>No analyses yet</p>
        </div>
      ) : (
        allAnalyses.map(a => (
          <div key={a.id} className="analysis-result">
            <div className="result-header">
              <span className={`result-status ${a.status}`}>
                {a.status === 'healthy' ? '✓ HEALTHY' : '⚠️ DISEASED'}
              </span>
              <span className="result-date">{new Date(a.timestamp).toLocaleDateString()}</span>
            </div>
            {a.disease ? (
              <div className="result-disease">
                <p><strong>🦠 Disease:</strong> {a.disease}</p>
                <p><strong>Severity:</strong> {a.severity}</p>
                <p><strong>Confidence:</strong> {(a.confidence * 100).toFixed(0)}%</p>
              </div>
            ) : (
              <div style={{ color: 'var(--success)', marginBottom: 12 }}>✓ Plant is healthy</div>
            )}
            <div className="result-recommendation">
              <p><strong>💡 Recommendation:</strong></p>
              <p>{a.recommendation}</p>
            </div>
          </div>
        ))
      )}
    </>
  );
}

function Profile() {
  return (
    <>
      <h1 className="section-title">Profile</h1>
      <p className="section-subtitle">Your garden information</p>
      <div className="empty-state">
        <div className="empty-state-icon">👤</div>
        <p>Profile settings coming soon</p>
      </div>
    </>
  );
}

function AddPlantForm({ onAdd, onClose }) {
  const [formData, setFormData] = React.useState({ name: '', location: '', species: '' });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (formData.name && formData.location) {
      onAdd(formData);
      setFormData({ name: '', location: '', species: '' });
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="form-group">
        <input
          type="text"
          placeholder="Plant name (e.g., Tomato)"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          required
        />
      </div>
      <div className="form-group">
        <input
          type="text"
          placeholder="Location (e.g., Bed A)"
          value={formData.location}
          onChange={(e) => setFormData({ ...formData, location: e.target.value })}
          required
        />
      </div>
      <div className="form-group">
        <input
          type="text"
          placeholder="Species (optional)"
          value={formData.species}
          onChange={(e) => setFormData({ ...formData, species: e.target.value })}
        />
      </div>
      <button type="submit" className="btn">Add Plant</button>
    </form>
  );
}

function PlantDetailModal({ plantId, plant, analyses, onAnalyze, onClose }) {
  const [imageUrl, setImageUrl] = React.useState('');
  const [analyzing, setAnalyzing] = React.useState(false);

  const handleAnalyze = async () => {
    if (!imageUrl) {
      alert('Please enter image URL');
      return;
    }
    setAnalyzing(true);
    setTimeout(() => {
      onAnalyze(imageUrl);
      setImageUrl('');
      setAnalyzing(false);
    }, 2000);
  };

  return (
    <div className="modal-overlay active">
      <div className="modal-content">
        <div className="modal-header">
          <h2>{plant.name}</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div style={{ fontSize: 80, marginBottom: 12 }}>🌿</div>
          <p style={{ color: 'var(--success)', fontWeight: 600 }}>● {plant.status === 'healthy' ? 'Healthy' : 'Needs Attention'}</p>
        </div>

        <div className="form-group">
          <input
            type="text"
            placeholder="Paste image URL for analysis"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            disabled={analyzing}
          />
        </div>

        <button className="btn" onClick={handleAnalyze} disabled={analyzing}>
          {analyzing ? 'Analyzing...' : 'Analyze Plant'}
        </button>

        <div style={{ marginTop: 20 }}>
          {analyses.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 20 }}>
              No analyses yet. Upload a photo to get started!
            </p>
          ) : (
            analyses.map(analysis => (
              <div key={analysis.id} className="analysis-result">
                <div className="result-header">
                  <span className={`result-status ${analysis.status}`}>
                    {analysis.status === 'healthy' ? '✓ HEALTHY' : '⚠️ DISEASED'}
                  </span>
                  <span className="result-date">{new Date(analysis.timestamp).toLocaleDateString()}</span>
                </div>
                {analysis.disease ? (
                  <div className="result-disease">
                    <p><strong>🦠 Disease:</strong> {analysis.disease}</p>
                    <p><strong>Severity:</strong> {analysis.severity}</p>
                    <p><strong>Confidence:</strong> {(analysis.confidence * 100).toFixed(0)}%</p>
                  </div>
                ) : (
                  <div style={{ color: 'var(--success)', marginBottom: 12 }}>✓ Plant is healthy</div>
                )}
                <div className="result-recommendation">
                  <p><strong>💡 Recommendation:</strong></p>
                  <p>{analysis.recommendation}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default App;
