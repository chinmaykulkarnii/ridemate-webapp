import React, { useState } from 'react'; // useState remembers whether the mobile menu is open
import { Link, NavLink, useNavigate } from 'react-router-dom'; // NavLink knows which page is active
import { Bell, LogOut, Menu, User, X } from 'lucide-react'; // Icons used in the bar
import { useAuth } from '../../context/AuthContext'; // Gives us the logged-in user and logout()
import { useNotifications } from '../../context/NotificationContext'; // Gives us the unread count for the bell
import { useChat } from '../../context/ChatContext'; // Gives us the unread message count
import { Button } from '../ui/button'; // Shared button styles for Log in / Sign up

// Main navigation entries, in the order shown in the design
const NAV_LINKS = [
  { to: '/search', label: 'Search' },
  { to: '/rides/create', label: 'Post a ride' },
  { to: '/my-rides', label: 'My rides' },
  { to: '/bookings', label: 'Bookings' },
  { to: '/messages', label: 'Messages' },
];

// Class names for a nav link: highlighted pill when active, quiet grey otherwise
const navLinkClass = ({ isActive }) =>
  `whitespace-nowrap rounded-[10px] px-4 py-3 text-[15px] transition-colors ${  // nowrap keeps "Post a ride" on one line
    isActive
      ? 'bg-indigo-50 font-semibold text-indigo-800' // Current page
      : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900' // Other pages
  }`;

// Small indigo pill with the number of unread messages, shown next to the Messages link
const MessageCount = ({ count }) => (
  <span
    aria-label={`${count} unread messages`}
    className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-indigo-600 px-1.5 text-[12px] font-semibold text-white"
  >
    {count > 99 ? '99+' : count}
  </span>
);

// RideMate logo mark: indigo rounded square with a curved route between two stops
const LogoMark = () => (
  <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="9" fill="#4F46E5" />
    <path d="M9 22c0-6 14-4 14-10" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="9" cy="22" r="2.6" fill="#fff" />
    <circle cx="23" cy="10" r="2.6" fill="#fff" />
  </svg>
);

const Navbar = () => {
  const { logout, isAuthenticated } = useAuth(); // Login state and the logout action
  const { unreadCount } = useNotifications(); // How many notifications are unread
  const { unreadTotal } = useChat(); // How many chat messages are unread
  const navigate = useNavigate(); // Lets us redirect after logout
  const [menuOpen, setMenuOpen] = useState(false); // Mobile menu visibility

  // Log the user out and send them to the login page
  const handleLogout = () => {
    setMenuOpen(false); // Close the mobile menu first
    logout(); // Clear the session
    navigate('/login'); // Go to the login screen
  };

  return (
    // rm-ui switches off the old global heading/paragraph rules; sticky keeps the bar visible while scrolling
    <header className="rm-ui sticky top-0 z-30 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-8">
        {/* Logo: always links back to the home (search) page */}
        <Link
          to="/"
          aria-label="RideMate home"
          className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-slate-900"
        >
          <LogoMark />
          RideMate
        </Link>

        {isAuthenticated ? (
          <>
            {/* Desktop navigation: hidden on small screens (the hamburger menu replaces it) */}
            <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
              {NAV_LINKS.map((link) => (
                <NavLink key={link.to} to={link.to} className={navLinkClass}>
                  {link.label}
                  {link.to === '/messages' && unreadTotal > 0 && <MessageCount count={unreadTotal} />}
                </NavLink>
              ))}
            </nav>

            {/* Right side: notifications bell, profile, logout and the mobile menu toggle */}
            <div className="flex items-center gap-3">
              {/* Bell with unread count badge */}
              <Link
                to="/notifications"
                aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
                className="relative flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
              >
                <Bell className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[11px] font-bold leading-none text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              {/* Profile shortcut */}
              <Link
                to="/profile"
                aria-label="Your profile"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-100 text-indigo-800 transition-colors hover:bg-indigo-200"
              >
                <User className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden="true" />
              </Link>

              {/* Logout: icon button on desktop (the mobile menu has its own text button) */}
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Log out"
                title="Log out"
                className="hidden h-11 w-11 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:flex"
              >
                <LogOut className="h-[22px] w-[22px]" strokeWidth={1.8} aria-hidden="true" />
              </button>

              {/* Hamburger: only shown on small screens */}
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                aria-label={menuOpen ? 'Close menu' : 'Open menu'}
                aria-expanded={menuOpen}
                className="flex h-11 w-11 items-center justify-center rounded-full text-slate-700 transition-colors hover:bg-slate-100 lg:hidden"
              >
                {menuOpen ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
              </button>
            </div>
          </>
        ) : (
          // Logged-out visitors only see Log in and Sign up
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link to="/login">Log in</Link>
            </Button>
            <Button asChild>
              <Link to="/signup">Sign up</Link>
            </Button>
          </div>
        )}
      </div>

      {/* Mobile menu panel: stacked links under the bar, closes after a tap */}
      {isAuthenticated && menuOpen && (
        <nav aria-label="Mobile" className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} className={navLinkClass} onClick={() => setMenuOpen(false)}>
                {link.label}
                {link.to === '/messages' && unreadTotal > 0 && <MessageCount count={unreadTotal} />}
              </NavLink>
            ))}
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-[10px] px-4 py-3 text-left text-[15px] font-medium text-red-700 transition-colors hover:bg-red-50"
            >
              Log out
            </button>
          </div>
        </nav>
      )}
    </header>
  );
};

export default Navbar; // Used by the layout in App.js
