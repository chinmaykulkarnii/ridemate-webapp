import React from 'react'; // React is needed to write JSX

// Footer links; the pages behind them do not exist yet, so they keep their plain hrefs
const FOOTER_LINKS = [
  { href: '/about', label: 'About' },
  { href: '/terms', label: 'Terms' },
  { href: '/privacy', label: 'Privacy' },
  { href: '/contact', label: 'Contact' },
];

const Footer = () => {
  return (
    // rm-ui switches off the old global paragraph rules inside the footer
    <footer className="rm-ui border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-5 text-sm text-slate-500 sm:px-8">
        {/* Copyright line: the year updates itself */}
        <span>&copy; {new Date().getFullYear()} RideMate. All rights reserved.</span>
        {/* Footer links with generous vertical padding so they are easy to tap */}
        <nav aria-label="Footer" className="flex flex-wrap gap-x-5 gap-y-2">
          {FOOTER_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="py-2.5 text-slate-600 transition-colors hover:text-slate-900">
              {link.label}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
};

export default Footer; // Used by the layout in App.js
