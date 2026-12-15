import api from './api'; // Shared axios client (base URL, cookies, 401 handling)

// Talks to our own backend (/api/places/...). The backend holds the map provider's API key, so the browser never sees it.
export const placeService = {
  // Suggestions while the user types. `signal` lets the caller cancel an outdated request.
  autocomplete: async (query, signal) => {
    const response = await api.get('/places/autocomplete', { params: { q: query }, signal }); // GET /api/places/autocomplete?q=...
    return response.data; // [{ placeId, name, address, lat, lng }]
  },

  // Exact coordinates of a suggestion that came without them
  details: async (placeId) => {
    const response = await api.get('/places/details', { params: { placeId } }); // GET /api/places/details?placeId=...
    return response.data; // { placeId, name, address, lat, lng }
  },

  // Address for a GPS fix or a pin dropped on the map
  reverse: async (lat, lng) => {
    const response = await api.get('/places/reverse', { params: { lat, lng } }); // GET /api/places/reverse?lat=..&lng=..
    return response.data; // { placeId, name, address, lat, lng }
  },
};
