// Small pure helpers for the chat screens

// Adds a message to the list without ever showing it twice.
// A message can reach the screen twice (the live push and the reply to our own send), and a "pending"
// placeholder is shown while sending, so this decides which copy wins.
export const mergeMessage = (list, incoming, tempId) => {
  const placeholderIndex = tempId ? list.findIndex((m) => m.id === tempId) : -1; // Our own placeholder, if we know it
  if (list.some((m) => m.id === incoming.id)) {
    // The real copy is already here (the live push came first): just drop the placeholder
    return placeholderIndex >= 0 ? list.filter((_, i) => i !== placeholderIndex) : list;
  }
  if (placeholderIndex >= 0) {
    return list.map((m, i) => (i === placeholderIndex ? incoming : m)); // Replace the placeholder in place
  }
  // The live copy of our own message may arrive before the reply: match it to a waiting placeholder
  const waitingIndex = list.findIndex(
    (m) => m.pending && m.senderId === incoming.senderId && m.receiverId === incoming.receiverId && m.content === incoming.content
  );
  if (waitingIndex >= 0) return list.map((m, i) => (i === waitingIndex ? incoming : m));
  return [...list, incoming]; // A genuinely new message goes to the end
};

// "Today", "Yesterday" or "Mon, 30 Nov" for the day dividers inside a chat
export const dayDivider = (iso, formatDay) => {
  const date = new Date(iso); // The message time
  const today = new Date(); // Now
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1); // One day back
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return formatDay(iso); // Older days use the usual short label
};

// Time for the conversation list: clock time today, otherwise "30 Nov"
export const listTime = (iso) => {
  if (!iso) return '';
  const date = new Date(iso);
  if (date.toDateString() === new Date().toDateString()) {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }); // "5:04 PM"
  }
  return `${date.getDate()} ${date.toLocaleDateString('en-GB', { month: 'short' })}`; // "30 Nov"
};
