import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'; // Core React hooks
import { useAuth } from './AuthContext'; // Who is logged in
import { messageService } from '../services/messageService'; // REST calls
import { websocketService, MESSAGES_DESTINATION } from '../services/websocketService'; // Live connection

const ChatContext = createContext({ // Safe defaults for screens rendered outside the provider (tests)
  conversations: [], loading: false, unreadTotal: 0, connected: false, reconnects: 0,
  refresh: () => {}, setActiveContact: () => {}, addMessageListener: () => () => {},
});

export const useChat = () => useContext(ChatContext);

// Keeps the conversation list, the unread count and the live connection for the whole app.
// An open chat registers a listener to receive new messages as they arrive.
export const ChatProvider = ({ children }) => {
  const { user } = useAuth(); // Logged-in user
  const [conversations, setConversations] = useState([]); // One entry per person you have chatted with, newest first
  const [loading, setLoading] = useState(true); // True until the first load finishes
  const [connected, setConnected] = useState(false); // Is the live connection up?
  const [reconnects, setReconnects] = useState(0); // Goes up each time the connection (re)opens, so open chats reload
  const activeRef = useRef(null); // Id of the person whose chat is open right now
  const conversationsRef = useRef([]); // Always the latest list, readable inside the live listener
  const listenersRef = useRef(new Set()); // Open chats waiting for live messages
  conversationsRef.current = conversations;

  // Loads the conversation list from the server
  const refresh = useCallback(async () => {
    try {
      setConversations(await messageService.getConversations());
    } catch (error) {
      console.error('Failed to load conversations:', error); // Keep the old list; the next refresh may work
    } finally {
      setLoading(false);
    }
  }, []);

  // Start and stop listening when the user logs in or out
  useEffect(() => {
    if (!user?.id) {
      setConversations([]); // Logged out: forget everything
      setLoading(false);
      return undefined;
    }
    const myId = Number(user.id); // OAuth logins keep the id as text, so compare as numbers
    setLoading(true);
    refresh(); // Initial list
    websocketService.connect(); // Open the shared connection (does nothing if already open)
    setConnected(websocketService.isConnected());

    // A message arrived live
    const onMessage = (message) => {
      listenersRef.current.forEach((listener) => listener(message)); // Let an open chat show it
      const mine = Number(message.senderId) === myId; // Did I send it (from another tab)?
      const contactId = mine ? message.receiverId : message.senderId; // The other person
      const known = conversationsRef.current.some((c) => c.otherUserId === contactId);
      if (!known) { // A brand-new contact: reload to get their name and photo
        refresh();
        return;
      }
      setConversations((previous) => {
        const existing = previous.find((c) => c.otherUserId === contactId);
        if (!existing) return previous;
        const isOpen = activeRef.current === contactId; // Their chat is open, so it counts as read
        const updated = {
          ...existing,
          lastMessage: message.content,
          lastMessageTime: message.createdAt,
          unreadCount: mine || isOpen ? existing.unreadCount : existing.unreadCount + 1,
        };
        return [updated, ...previous.filter((c) => c.otherUserId !== contactId)]; // Newest conversation first
      });
    };
    const stopListening = websocketService.subscribe(MESSAGES_DESTINATION, onMessage);

    // Connection went up or down
    const stopStatus = websocketService.onStatusChange((isUp) => {
      setConnected(isUp);
      if (isUp) {
        setReconnects((count) => count + 1); // Open chats reload what they may have missed
        refresh();
      }
    });
    return () => {
      stopListening();
      stopStatus();
    };
  }, [user?.id, refresh]);

  // Safety net: while the live connection is down, check for new messages every 15 seconds
  useEffect(() => {
    if (!user?.id || connected) return undefined;
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, [user?.id, connected, refresh]);

  // A chat tells us which person it shows (or null when closed); their unread count is cleared at once
  const setActiveContact = useCallback((contactId) => {
    activeRef.current = contactId;
    if (contactId != null) {
      setConversations((previous) => previous.map((c) => (c.otherUserId === contactId ? { ...c, unreadCount: 0 } : c)));
    }
  }, []);

  // An open chat registers here to receive live messages; returns a function that stops it
  const addMessageListener = useCallback((listener) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  const unreadTotal = conversations.reduce((total, c) => total + (c.unreadCount || 0), 0); // For the nav badge

  const value = { conversations, loading, unreadTotal, connected, reconnects, refresh, setActiveContact, addMessageListener };
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
};
