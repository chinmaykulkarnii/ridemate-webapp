import api from './api'; // Shared axios instance (base URL, cookies)

// Calls for the logged-in driver's saved vehicles
export const vehicleService = {
  // GET /vehicles: every saved vehicle, the most recently used first
  list: async () => {
    const response = await api.get('/vehicles');
    return response.data;
  },

  // POST /vehicles: save a new vehicle {vehicleType, model, number, color}
  add: async (vehicle) => {
    const response = await api.post('/vehicles', vehicle);
    return response.data;
  },

  // PUT /vehicles/{id}: change a saved vehicle
  update: async (id, vehicle) => {
    const response = await api.put(`/vehicles/${id}`, vehicle);
    return response.data;
  },

  // DELETE /vehicles/{id}: remove a saved vehicle (rides already posted keep their own copy)
  remove: async (id) => {
    await api.delete(`/vehicles/${id}`);
  },
};
