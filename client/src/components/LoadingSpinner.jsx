import React from 'react';

const LoadingSpinner = ({ fullScreen = false, message = 'Loading...' }) => {
  return (
    <div className={`spinner-container ${fullScreen ? 'full-screen' : ''}`}>
      <div className="loading-spinner"></div>
      {message && (
        <p style={{ color: 'var(--primary)', fontWeight: 500, margin: 0 }}>
          {message}
        </p>
      )}
    </div>
  );
};

export default LoadingSpinner;
