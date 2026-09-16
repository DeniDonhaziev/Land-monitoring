import React from 'react';
import './AlertPanel.css';

function AlertPanel({ alerts }) {
  const unreadAlerts = alerts.filter(a => !a.read);

  return (
    <div className="alert-panel">
      <div className="alert-header">
        <h3>🔔 Alerts</h3>
        {unreadAlerts.length > 0 && (
          <span className="badge">{unreadAlerts.length}</span>
        )}
      </div>

      <div className="alerts-list">
        {alerts.length === 0 ? (
          <p className="empty">No alerts</p>
        ) : (
          alerts.slice(0, 10).map(alert => (
            <div key={alert.id} className={`alert-item ${!alert.read ? 'unread' : ''}`}>
              <div className="alert-content">
                <p className="plant-name">{alert.plantName}</p>
                <p className="message">{alert.message}</p>
                <small>{new Date(alert.sentAt).toLocaleDateString()}</small>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default AlertPanel;
