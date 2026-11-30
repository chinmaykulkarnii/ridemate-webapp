import React from 'react'; // React is needed to write JSX
import { formatTime } from '../../lib/format'; // "5:04 PM"

// One chat message: own messages are indigo and on the right, the other person's are grey on the left
const MessageBubble = ({ message, isOwn, onRetry }) => (
  <div className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}>
    <div
      className={`max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed sm:max-w-[70%] ${
        isOwn ? 'rounded-br-md bg-indigo-600 text-white' : 'rounded-bl-md bg-slate-100 text-slate-900'
      } ${message.pending ? 'opacity-70' : ''}`}
    >
      {message.content}
    </div>
    {/* Under the bubble: sending state, a retry button for a failed send, or the time */}
    {message.failed ? (
      <button type="button" onClick={() => onRetry(message)} className="mt-1 text-[12px] font-semibold text-red-700 hover:underline">
        Not sent. Tap to retry
      </button>
    ) : (
      <span className="mt-1 text-[12px] text-slate-500">{message.pending ? 'Sending…' : formatTime(message.createdAt)}</span>
    )}
  </div>
);

export default MessageBubble; // Used by ChatWindow
