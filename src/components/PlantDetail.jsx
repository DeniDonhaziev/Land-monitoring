import React, { useState } from 'react';
import './PlantDetail.css';

function PlantDetail({ plant, onAnalyze, onUpdate }) {
  const [imageUrl, setImageUrl] = useState('');
  const [analyzing, setAnalyzing] = useState(false);

  const handleAnalyze = async () => {
    if (!imageUrl) {
      alert('Please enter an image URL');
      return;
    }
    setAnalyzing(true);
    await onAnalyze(plant.id, imageUrl);
    setImageUrl('');
    setAnalyzing(false);
  };

  const getStatusColor = (status) => {
    if (status === 'healthy') return '#10b981';
    if (status === 'diseased') return '#ef4444';
    return '#f59e0b';
  };

  return (
    <div className="plant-detail">
      <div className="detail-header">
        <h2>{plant.name}</h2>
        <p className="location">{plant.location}</p>
        {plant.species && <p className="species">{plant.species}</p>}
      </div>

      <div className="analyze-section">
        <h3>🔍 Analyze Plant</h3>
        <div className="input-group">
          <input
            type="text"
            placeholder="Paste image URL from camera"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            disabled={analyzing}
          />
          <button
            onClick={handleAnalyze}
            disabled={analyzing}
            className="btn-analyze"
          >
            {analyzing ? 'Analyzing...' : 'Analyze'}
          </button>
        </div>
      </div>

      {plant.analyses && plant.analyses.length > 0 && (
        <div className="analyses-section">
          <h3>📊 Analysis History</h3>
          <div className="analyses-list">
            {plant.analyses.map((analysis) => (
              <div key={analysis.id} className="analysis-card">
                <div className="analysis-header">
                  <span
                    className="status-badge"
                    style={{ backgroundColor: getStatusColor(analysis.status) }}
                  >
                    {analysis.status?.toUpperCase()}
                  </span>
                  <span className="timestamp">
                    {new Date(analysis.timestamp).toLocaleDateString()}
                  </span>
                </div>

                {analysis.disease && (
                  <div className="disease-info">
                    <p><strong>🦠 Disease:</strong> {analysis.disease}</p>
                    <p><strong>Severity:</strong> {analysis.severity}</p>
                    <p><strong>Confidence:</strong> {(analysis.confidence * 100).toFixed(0)}%</p>
                  </div>
                )}

                {analysis.recommendation && (
                  <div className="recommendation">
                    <p><strong>💡 Recommendation:</strong></p>
                    <p>{analysis.recommendation}</p>
                  </div>
                )}

                {analysis.imageUrl && (
                  <img src={analysis.imageUrl} alt="Plant" className="analysis-image" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default PlantDetail;
