import api from './api';

export const rideService = {
  createRide: async (rideData) => {
    const response = await api.post('/rides', rideData);
    return response.data;
  },

  getRideById: async (id) => {
    const response = await api.get(`/rides/${id}`);
    return response.data;
  },

  searchRides: async (filters) => {
    const params = new URLSearchParams(filters);
    const response = await api.get(`/rides/search?${params}`);
    return response.data;
  },

  getMyRides: async (userId) => {
    const response = await api.get(`/rides/driver/${userId}`);
    return response.data;
  },

  // Driver changes only the total number of seats (route and time cannot be edited)
  updateSeats: async (id, totalSeats) => {
    const response = await api.put(`/rides/${id}/seats`, { totalSeats: Number(totalSeats) });
    return response.data;
  },

  // Driver cancels the whole ride
  cancelRide: async (id) => {
    const response = await api.put(`/rides/${id}/cancel`);
    return response.data;
  },
};
