import React, { useState } from 'react'; // useState holds who is selected
import { useLocation } from 'react-router-dom'; // Reads the state passed by "Message driver / passenger" buttons
import { MessageCircle } from 'lucide-react'; // Empty-state icon
import { useChat } from '../../context/ChatContext'; // Live conversation list
import { Avatar } from '../ui/avatar'; // Initials circle
import { fullName } from '../../lib/format'; // "Pia Passenger"
import { listTime } from '../../lib/chat'; // "5:04 PM" or "30 Nov"
import ChatWindow from './ChatWindow'; // The open conversation

// The Messages page: your conversations on the left, the open chat on the right (one at a time on phones)
const ChatList = () => {
  const { conversations, loading } = useChat(); // Updates by itself when messages arrive
  const location = useLocation(); // Current route, including any state sent along with the link
  const [selected, setSelected] = useState(location.state?.chatWith || null); // Open that person's chat straight away when asked to

  return (
    // rm-ui switches off the old global heading/paragraph rules for this page
    <div className="rm-ui mx-auto w-full max-w-[1200px] px-4 pb-10 pt-6 sm:px-8">
      <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-900">Messages</h1>

      <div className="mt-4 flex h-[calc(100vh-250px)] min-h-[520px] overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {/* Conversation list: hidden on phones while a chat is open */}
        <aside
          aria-label="Conversations"
          className={`${selected ? 'hidden md:flex' : 'flex'} w-full min-w-0 flex-col border-slate-200 md:w-[340px] md:shrink-0 md:border-r`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <div role="status" aria-label="Loading conversations" className="flex flex-col gap-1 p-3">
                {[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-xl bg-slate-100" />)}
              </div>
            ) : conversations.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
                <MessageCircle className="h-10 w-10 text-slate-400" aria-hidden="true" />
                <p className="text-[15px] font-semibold text-slate-900">No conversations yet</p>
                <p className="text-sm text-slate-600">Message a driver or passenger from your bookings to start chatting.</p>
              </div>
            ) : (
              <ul className="flex flex-col gap-1 p-2">
                {conversations.map((conversation) => {
                  const isSelected = selected?.id === conversation.otherUserId; // Is this chat open?
                  const unread = conversation.unreadCount > 0; // Anything new?
                  const name = fullName(conversation);
                  return (
                    <li key={conversation.otherUserId}>
                      <button
                        type="button"
                        aria-current={isSelected ? 'true' : undefined}
                        aria-label={unread ? `${name}, ${conversation.unreadCount} unread` : name}
                        onClick={() => setSelected({
                          id: conversation.otherUserId,
                          firstName: conversation.firstName,
                          lastName: conversation.lastName,
                          profilePicture: conversation.profilePicture,
                        })}
                        className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors ${isSelected ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}
                      >
                        <Avatar person={conversation} size="md" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className={`truncate text-[15px] text-slate-900 ${unread ? 'font-bold' : 'font-semibold'}`}>{name}</span>
                            <span className="shrink-0 text-[12px] text-slate-500">{listTime(conversation.lastMessageTime)}</span>
                          </span>
                          <span className="mt-0.5 flex items-center justify-between gap-2">
                            <span className={`truncate text-sm ${unread ? 'font-medium text-slate-900' : 'text-slate-600'}`}>{conversation.lastMessage}</span>
                            {unread && (
                              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[12px] font-semibold text-white">
                                {conversation.unreadCount}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        {/* Open chat: hidden on phones until someone is selected */}
        <section className={`${selected ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col`}>
          {selected ? (
            <ChatWindow key={selected.id} otherUser={selected} onBack={() => setSelected(null)} />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
              <MessageCircle className="h-12 w-12 text-slate-300" aria-hidden="true" />
              <p className="text-[15px] text-slate-600">Select a conversation to start chatting</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default ChatList; // Used by the /messages route
