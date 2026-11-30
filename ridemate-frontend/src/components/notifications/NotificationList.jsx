import React from 'react'; // React is needed to write JSX
import { useNavigate } from 'react-router-dom'; // Lets us send the user to the page a notification points to
import { Bell, BellOff, ChevronRight } from 'lucide-react'; // Row icon, empty-state icon and "opens a page" arrow
import { useNotifications } from '../../context/NotificationContext'; // Notifications, unread state and the actions
import { Button } from '../ui/button'; // Shared button
import { timeAgo } from '../../lib/format'; // "5m ago"

const NotificationList = () => {
  const { notifications, markAsRead, markAllAsRead } = useNotifications(); // Data and actions from the context
  const navigate = useNavigate(); // Function that changes the page
  const hasUnread = notifications.some((n) => !n.isRead); // Show "Mark all as read" only when it would do something

  // Clicking a notification marks it read and, when it carries a link, opens that page
  const handleClick = (notification) => {
    if (!notification.isRead) markAsRead(notification.id); // Clear the unread dot
    if (notification.link) navigate(notification.link); // e.g. "/my-rides?ride=5" for a new booking request
  };

  return (
    // rm-ui switches off the old global heading/paragraph rules for this page
    <div className="rm-ui mx-auto w-full max-w-[1200px] px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
      {/* Page header with the bulk action on the right */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="mb-1.5 text-[32px] font-bold leading-tight tracking-tight text-slate-900">Notifications</h1>
          <p className="text-base text-slate-600">Updates about your rides and bookings.</p>
        </div>
        {hasUnread && (
          <Button variant="outline" onClick={markAllAsRead}>
            Mark all as read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        // Friendly empty state
        <div className="flex max-w-3xl flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <BellOff className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mb-1 text-lg font-semibold text-slate-900">You are all caught up</h2>
          <p className="max-w-sm text-[15px] text-slate-600">New booking requests and replies will show up here.</p>
        </div>
      ) : (
        // One bordered card, rows separated by thin lines
        <ul className="max-w-3xl divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          {notifications.map((notification) => (
            <li key={notification.id}>
              {/* A real button, so keyboard users can open every notification too */}
              <button
                type="button"
                onClick={() => handleClick(notification)}
                className={`flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-600 ${
                  notification.isRead ? 'bg-white' : 'bg-indigo-50/60' // Unread rows are tinted
                }`}
              >
                {/* Round icon: indigo when unread, grey when read */}
                <span
                  className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                    notification.isRead ? 'bg-slate-100 text-slate-500' : 'bg-indigo-100 text-indigo-700'
                  }`}
                >
                  <Bell className="h-5 w-5" aria-hidden="true" />
                </span>

                {/* Title, message and age */}
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-slate-900">{notification.title}</span>
                  <span className="mt-0.5 block text-sm leading-relaxed text-slate-600">{notification.message}</span>
                  <span className="mt-1 block text-[13px] text-slate-500">{timeAgo(notification.createdAt)}</span>
                </span>

                {/* Right edge: unread dot (with hidden text for screen readers) and an arrow when the row opens a page */}
                <span className="flex shrink-0 items-center gap-2 self-center">
                  {!notification.isRead && (
                    <>
                      <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" aria-hidden="true" />
                      <span className="sr-only">Unread</span>
                    </>
                  )}
                  {notification.link && <ChevronRight className="h-5 w-5 text-slate-400" aria-hidden="true" />}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default NotificationList; // Used by the /notifications route
