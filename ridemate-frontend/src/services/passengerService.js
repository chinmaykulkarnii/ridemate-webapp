import api from './api'; // Shared axios instance (base URL, cookies)

// Calls for the logged-in user's saved passengers ("co-travellers")
export const passengerService = {
  // GET /passengers: everyone the user has saved, oldest first
  list: async () => {
    const response = await api.get('/passengers');
    return response.data;
  },

  // POST /passengers: save a new passenger {name, age, gender}
  add: async (passenger) => {
    const response = await api.post('/passengers', passenger);
    return response.data;
  },

  // PUT /passengers/{id}: change a saved passenger
  update: async (id, passenger) => {
    const response = await api.put(`/passengers/${id}`, passenger);
    return response.data;
  },

  // DELETE /passengers/{id}: remove a saved passenger (old bookings keep their own copy)
  remove: async (id) => {
    await api.delete(`/passengers/${id}`);
  },
};
