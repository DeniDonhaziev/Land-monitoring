// Mock AI service - replace with actual Google Vision API or TensorFlow
const analyzeImage = async (imageUrl) => {
  // This is a mock implementation
  // In production, integrate with Google Cloud Vision API or a custom ML model

  const diseases = [
    { name: 'Powdery Mildew', severity: 'medium', recommendation: 'Apply sulfur-based fungicide' },
    { name: 'Leaf Spot', severity: 'high', recommendation: 'Remove infected leaves and apply copper fungicide' },
    { name: 'Root Rot', severity: 'critical', recommendation: 'Improve drainage and reduce watering' },
  ];

  // Simulate random analysis
  const random = Math.random();

  if (random < 0.7) {
    return {
      status: 'healthy',
      disease: null,
      severity: null,
      confidence: 0.95,
      recommendation: 'Plant is healthy. Continue regular maintenance.'
    };
  } else {
    const disease = diseases[Math.floor(Math.random() * diseases.length)];
    return {
      status: 'diseased',
      disease: disease.name,
      severity: disease.severity,
      confidence: 0.87,
      recommendation: disease.recommendation
    };
  }
};

module.exports = { analyzeImage };
