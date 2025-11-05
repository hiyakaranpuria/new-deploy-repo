// Helper to get full API URL for uploads
export const getApiUrl = () => {
  return import.meta.env.VITE_API_URL || '';
};

// Helper to get full image URL
export const getImageUrl = (path) => {
  if (!path) return '';
  
  // If already a full URL, return as is
  if (path.startsWith('http://') || path.startsWith('https://')) {
    // Replace localhost with production URL
    if (path.includes('localhost:5000')) {
      return path.replace('http://localhost:5000', import.meta.env.VITE_API_URL || '');
    }
    return path;
  }
  
  // If relative path, prepend API URL
  return `${getApiUrl()}${path}`;
};
