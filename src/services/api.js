import axios from 'axios'

const client = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL?.trim() || '/api',
  timeout: 30000,
})

function unwrap(promise) {
  return promise.then(({ data }) => data).catch((error) => {
    const detail = error.response?.data?.detail
    throw new Error(typeof detail === 'string' ? detail : error.message || 'The API request failed.')
  })
}

function validateMetadata(data) {
  const fields = ['states', 'cities', 'years', 'road_types', 'severities', 'causes', 'weather', 'visibility', 'traffic_density']
  const valid = data && typeof data === 'object' && fields.every((field) => Array.isArray(data[field]))
  if (!valid) {
    throw new Error('The API returned invalid dataset metadata. Restart the FastAPI backend and Vite development server.')
  }
  return data
}

export const api = {
  metadata: () => unwrap(client.get('/metadata')).then(validateMetadata),
  analytics: (params = {}) => unwrap(client.get('/analytics', { params })),
  hotspots: (params = {}) => unwrap(client.get('/hotspots', { params })),
  predict: (input) => unwrap(client.post('/predict', input)),
  modelPerformance: () => unwrap(client.get('/model-performance', { timeout: 120000 })),
  weatherHistory: (params = {}) => unwrap(client.get('/weather/history', { params })),
  currentWeather: (city) => unwrap(client.get('/weather/current', { params: { city } })),
}
