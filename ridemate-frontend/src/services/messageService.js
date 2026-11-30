import api from './api';

export const messageService = {
  getConversations: async () => {
    const response = await api.get('/messages/conversations');
    return response.data;
  },

  getConversation: async (userId) => {
    const response = await api.get(`/messages/conversation/${userId}`);
    return response.data;
  },

  getUnreadMessages: async () => {
    const response = await api.get('/messages/unread');
    return response.data;
  },

  // Sends a message; the sender is the logged-in user (the server decides), the reply is the saved message
  send: async (receiverId, content) => {
    const response = await api.post('/messages', { receiverId, content });
    return response.data;
  },

  // Marks everything the other person sent as read (called when a chat is open)
  markConversationRead: async (userId) => {
    const response = await api.put(`/messages/conversation/${userId}/read`);
    return response.data;
  },

  markAsRead: async (messageId) => {
    const response = await api.put(`/messages/${messageId}/read`);
    return response.data;
  },
};