import React from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';

const NotFound = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gray-50" style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <div className="text-center max-w-md">
        <AlertCircle size={64} className="mx-auto text-gray-400 mb-6" />
        <h1 className="text-6xl font-extrabold text-gray-900 mb-4" style={{ color: '#0B6E69' }}>404</h1>
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Page not found</h2>
        <p className="text-gray-600 mb-8 leading-relaxed">
          The page you're looking for doesn't exist or has been moved. Check the URL or navigate back to the homepage.
        </p>
        <Link 
          to="/" 
          className="inline-flex justify-center items-center py-3 px-6 border border-transparent rounded-lg shadow-sm text-base font-medium text-white transition-colors hover:opacity-90"
          style={{ backgroundColor: '#0B6E69' }}
        >
          Go Home
        </Link>
      </div>
    </div>
  );
};

export default NotFound;
