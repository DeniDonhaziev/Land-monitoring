import React, { useState } from 'react';
import './PlantList.css';

function PlantList({ plants, selectedPlant, onSelect, onAddPlant, loading }) {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', location: '', species: '' });

  const handleSubmit = (e) => {
    e.preventDefault();
    onAddPlant(formData);
    setFormData({ name: '', location: '', species: '' });
    setShowForm(false);
  };

  if (loading) return <div className="plant-list"><p>Loading plants...</p></div>;

  return (
    <div className="plant-list">
      <div className="list-header">
        <h2>Plants</h2>
        <button className="btn-add" onClick={() => setShowForm(!showForm)}>
          {showForm ? '✕' : '+ Add'}
        </button>
      </div>

      {showForm && (
        <form className="add-form" onSubmit={handleSubmit}>
          <input
            placeholder="Plant name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <input
            placeholder="Location (e.g., Bed A, Pot 3)"
            value={formData.location}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            required
          />
          <input
            placeholder="Species (optional)"
            value={formData.species}
            onChange={(e) => setFormData({ ...formData, species: e.target.value })}
          />
          <button type="submit" className="btn-submit">Add Plant</button>
        </form>
      )}

      <div className="plants">
        {plants.length === 0 ? (
          <p className="empty">No plants yet</p>
        ) : (
          plants.map(plant => (
            <div
              key={plant.id}
              className={`plant-item ${selectedPlant?.id === plant.id ? 'active' : ''}`}
              onClick={() => onSelect(plant)}
            >
              <div className="plant-info">
                <h3>{plant.name}</h3>
                <p>{plant.location}</p>
                {plant.species && <small>{plant.species}</small>}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default PlantList;
