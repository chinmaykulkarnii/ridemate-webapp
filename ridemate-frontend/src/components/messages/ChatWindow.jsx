import React, { useCallback, useEffect, useRef, useState } from 'react'; // Core React hooks
import { ArrowLeft, Loader2, Send } from 'lucide-react'; // Icons
import { useAuth } from '../../context/AuthContext'; // Logged-in user
import { useChat } from '../../context/ChatContext'; // Live messages and connection state
import { useToast } from '../../context/ToastContext'; // Error pop-ups
import { messageService } from '../../services/messageService'; // REST calls
import { Avatar } from '../ui/avatar'; // Initials circle
import { Button } from '../ui/button'; // Shared button
import { formatDay, fullName } from '../../lib/format'; // Display helpers
import { dayDivider, mergeMessage } from '../../lib/chat'; // Chat helpers
import MessageBubble from './MessageBubble'; // One message

const MAX_LENGTH = 1000; // Same limit as the server

// The open conversation with one person: history, live messages and the box to type in
const ChatWindow = ({ otherUser, onBack }) => {
  const { user } = useAuth(); // Logged-in user
  const toast = useToast(); // Pop-up messages
  const { connected, reconnects, setActiveContact, addMessageListener } = useChat(); // Live updates
  const myId = Number(user.id); // OAuth logins keep the id as text, so compare as numbers
  const otherId = otherUser.id; // The other person
  const [messages, setMessages] = useState([]); // The conversation, oldest first
  const [loading, setLoading] = useState(true); // True until the history has loaded
  const [text, setText] = useState(''); // What is being typed
  const endRef = useRef(null); // Marks the bottom of the list, for auto-scroll
  const counter = useRef(0); // Makes unique ids for messages that are still sending

  // Loads the history, keeping any message that is still on its way
  const loadMessages = useCallback(async () => {
    try {
      const history = await messageService.getConversation(otherId);
      setMessages((previous) => [...history, ...previous.filter((m) => m.pending || m.failed)]); // Server copy plus unsent ones
      if (history.some((m) => m.senderId === otherId && !m.isRead)) {
        messageService.markConversationRead(otherId).catch(console.error); // Opening the chat reads it
      }
    } catch (error) {
      console.error('Failed to load messages:', error); // Keep what we have
    } finally {
      setLoading(false);
    }
  }, [otherId]);

  // Tell the context which chat is open, so its unread count stays at zero
  useEffect(() => {
    setActiveContact(otherId);
    return () => setActiveContact(null);
  }, [otherId, setActiveContact]);

  // Load the history when the chat opens, and again after every reconnect (to catch up on missed messages)
  useEffect(() => {
    loadMessages();
  }, [loadMessages, reconnects]);

  // Live messages for this conversation
  useEffect(() => addMessageListener((message) => {
    const involvesThem = message.senderId === otherId || message.receiverId === otherId; // Belongs to this chat?
    if (!involvesThem) return;
    setMessages((previous) => mergeMessage(previous, message));
    if (message.senderId === otherId) {
      messageService.markConversationRead(otherId).catch(console.error); // It is on screen, so it is read
    }
  }), [addMessageListener, otherId]);

  // Safety net: while the live connection is down, check for new messages every 8 seconds
  useEffect(() => {
    if (connected) return undefined;
    const timer = setInterval(loadMessages, 8000);
    return () => clearInterval(timer);
  }, [connected, loadMessages]);

  // Keep the newest message in view
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages]);

  // Sends one message (also used to retry a failed one)
  const deliver = async (content, existingId) => {
    const tempId = existingId || `pending-${Date.now()}-${counter.current++}`; // Placeholder id until the server answers
    const placeholder = { id: tempId, senderId: myId, receiverId: otherId, content, createdAt: new Date().toISOString(), pending: true };
    setMessages((previous) => (existingId
      ? previous.map((m) => (m.id === existingId ? placeholder : m)) // Retry: reuse the same bubble
      : [...previous, placeholder])); // New message: show it at once
    try {
      const saved = await messageService.send(otherId, content);
      setMessages((previous) => mergeMessage(previous, saved, tempId)); // Replace the placeholder with the saved message
    } catch (error) {
      setMessages((previous) => previous.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
      toast.error(error.response?.data?.message || 'Message not sent'); // Say why
    }
  };

  const handleSend = (e) => {
    e.preventDefault(); // Stop the browser from reloading the page
    const content = text.trim(); // Ignore stray spaces
    if (!content) return;
    setText(''); // Clear the box at once
    deliver(content);
  };

  const retry = (message) => deliver(message.content, message.id); // Send a failed message again

  // Group the messages by day, with a divider whenever the day changes
  const rows = [];
  let lastDay = '';
  messages.forEach((message) => {
    const day = new Date(message.createdAt).toDateString();
    if (day !== lastDay) {
      rows.push({ type: 'day', key: `day-${day}`, label: dayDivider(message.createdAt, formatDay) });
      lastDay = day;
    }
    rows.push({ type: 'message', key: message.id, message });
  });

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header: who you are talking to */}
      <header className="flex items-center gap-3 border-b border-slate-200 px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to conversations"
          className="flex h-10 w-10 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100 md:hidden"
        >
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <Avatar person={otherUser} size="md" />
        <div className="min-w-0">
          <div className="truncate text-base font-semibold text-slate-900">{fullName(otherUser)}</div>
          {!connected && <div className="text-[12px] text-slate-500">Reconnecting…</div>}
        </div>
      </header>

      {/* Messages */}
      <div role="log" aria-live="polite" aria-label={`Conversation with ${fullName(otherUser)}`} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
        {loading ? (
          <div role="status" className="flex flex-1 items-center justify-center text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin" aria-label="Loading messages" />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-1 items-center justify-center text-center text-[15px] text-slate-500">
            No messages yet. Say hello to {otherUser.firstName}.
          </div>
        ) : (
          rows.map((row) => (row.type === 'day' ? (
            <div key={row.key} className="self-center rounded-full bg-slate-100 px-3 py-1 text-[12px] font-medium text-slate-600">{row.label}</div>
          ) : (
            <MessageBubble key={row.key} message={row.message} isOwn={Number(row.message.senderId) === myId} onRetry={retry} />
          )))
        )}
        <div ref={endRef} />
      </div>

      {/* Typing box */}
      <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-slate-200 p-3">
        <label htmlFor="chat-text" className="sr-only">Type a message</label>
        <input
          id="chat-text"
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type a message"
          maxLength={MAX_LENGTH}
          autoComplete="off"
          className="h-12 min-w-0 flex-1 rounded-[10px] border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus-visible:border-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600/30"
        />
        <Button type="submit" size="icon" aria-label="Send message" disabled={!text.trim()} className="h-12 w-12">
          <Send className="h-5 w-5" aria-hidden="true" />
        </Button>
      </form>
    </div>
  );
};

export default ChatWindow; // Used by ChatList
