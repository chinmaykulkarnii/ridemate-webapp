import SockJS from 'sockjs-client'; // Browser WebSocket with fallbacks
import { Client } from '@stomp/stompjs'; // STOMP messaging on top of the socket

const WS_URL = process.env.REACT_APP_WS_URL || 'http://localhost:8080/ws'; // Backend WebSocket endpoint

// Per-user queues. The server sends to a user's email and the browser listens on /user/queue/...,
// so each person only receives their own messages and notifications.
export const MESSAGES_DESTINATION = '/user/queue/messages';
export const NOTIFICATIONS_DESTINATION = '/user/queue/notifications';

// One shared connection for the whole app. Screens call subscribe() and get a function that stops listening.
// Subscriptions made before the connection is ready are remembered and activated as soon as it is,
// and they are restored automatically after a dropped connection.
class WebSocketService {
  constructor() {
    this.client = null; // The STOMP client (null while disconnected on purpose)
    this.connected = false; // True while the connection is up
    this.listeners = new Map(); // destination -> set of callbacks waiting for messages
    this.subscriptions = new Map(); // destination -> the live STOMP subscription
    this.statusListeners = new Set(); // callbacks told when the connection goes up or down
  }

  isConnected() {
    return this.connected;
  }

  // Opens the connection. Safe to call many times: nothing happens if it is already open or opening.
  connect() {
    if (this.client) return; // Already connecting or connected
    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL), // SockJS carries the login session cookie
      reconnectDelay: 5000, // Try again every 5 seconds after a drop
      onConnect: () => {
        if (this.client !== client) return; // This client was replaced or closed meanwhile
        this.connected = true; // Connection is up
        this.resubscribeAll(); // Activate everything screens asked for
        this.notifyStatus(); // Tell the app
      },
      onWebSocketClose: () => {
        if (this.client !== client || !this.connected) return; // Ignore closes of old clients and failed attempts
        this.connected = false; // Connection dropped; the client will retry by itself
        this.subscriptions.clear(); // Old subscriptions died with the socket
        this.notifyStatus(); // Tell the app so it can fall back to refreshing
      },
      onStompError: (frame) => console.error('WebSocket error:', frame.headers?.message || frame),
    });
    this.client = client; // Remember it before starting, so repeated connect() calls do nothing
    client.activate(); // Start connecting
  }

  // Closes the connection (used when the user logs out)
  disconnect() {
    if (!this.client) return;
    const client = this.client;
    this.client = null; // From now on the old client's callbacks are ignored
    const wasConnected = this.connected;
    this.connected = false;
    this.subscriptions.clear();
    client.deactivate(); // Close the socket and stop reconnecting
    if (wasConnected) this.notifyStatus();
  }

  // Listens to a destination; returns a function that stops listening
  subscribe(destination, callback) {
    let callbacks = this.listeners.get(destination);
    if (!callbacks) {
      callbacks = new Set();
      this.listeners.set(destination, callbacks);
    }
    callbacks.add(callback); // Remember who is listening
    this.ensureSubscribed(destination); // Subscribe now if the connection is already up
    return () => {
      callbacks.delete(callback); // This listener is done
      if (callbacks.size === 0) { // Nobody is listening any more
        this.listeners.delete(destination);
        const subscription = this.subscriptions.get(destination);
        if (subscription) {
          try { subscription.unsubscribe(); } catch (error) { /* connection already closed */ }
          this.subscriptions.delete(destination);
        }
      }
    };
  }

  // Creates the STOMP subscription for a destination unless it exists or the connection is down
  ensureSubscribed(destination) {
    if (!this.connected || !this.client || this.subscriptions.has(destination)) return;
    const subscription = this.client.subscribe(destination, (frame) => {
      let body;
      try {
        body = JSON.parse(frame.body); // The server sends JSON
      } catch (error) {
        return; // Ignore anything unreadable
      }
      (this.listeners.get(destination) || []).forEach((callback) => {
        try { callback(body); } catch (error) { console.error('WebSocket listener failed:', error); } // One bad listener must not stop the others
      });
    });
    this.subscriptions.set(destination, subscription);
  }

  // After (re)connecting, activate every destination that has listeners
  resubscribeAll() {
    this.subscriptions.clear();
    this.listeners.forEach((_, destination) => this.ensureSubscribed(destination));
  }

  // Tells you when the connection goes up (true) or down (false); returns a function that stops listening
  onStatusChange(callback) {
    this.statusListeners.add(callback);
    return () => this.statusListeners.delete(callback);
  }

  notifyStatus() {
    this.statusListeners.forEach((callback) => callback(this.connected));
  }

  // Shortcuts kept for older callers; the user id is not needed any more because the server knows who you are
  subscribeToNotifications(userId, callback) {
    return this.subscribe(NOTIFICATIONS_DESTINATION, callback);
  }

  subscribeToMessages(userId, callback) {
    return this.subscribe(MESSAGES_DESTINATION, callback);
  }
}

export const websocketService = new WebSocketService(); // The single shared instance
