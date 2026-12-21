import { useState } from 'react';
import Icon from './Icon.jsx';

// Common frame of every page: left rail, main area and the footer line.
// "links" go in the top of the rail and "bottom" goes at the end of it.
export default function Shell({ links, bottom, children }) {
  // The rail starts open on big screens and closed on phones
  const [open, setOpen] = useState(window.innerWidth >= 768);

  // On a phone the rail covers the page, so close it after a link is clicked
  function closeOnPhone() {
    if (window.innerWidth < 768) setOpen(false);
  }

  return (
    <div className={open ? 'shell' : 'shell rail-closed'}>
      <aside className="rail">
        <div className="rail-head">
          <span className="logo"><Icon name="logo" /> QuizCraft</span>
          <button className="icon-button" aria-label="Close menu" onClick={() => setOpen(false)}>
            <Icon name="panel" />
          </button>
        </div>
        <nav onClick={closeOnPhone}>{links}</nav>
        <div className="rail-bottom">{bottom}</div>
      </aside>

      <div className="main">
        {!open && (
          <button className="icon-button" aria-label="Open menu" onClick={() => setOpen(true)}>
            <Icon name="panel" />
          </button>
        )}
        <main>{children}</main>
        <footer>
          Questions are written by AI and reviewed by the instructor. They can still have mistakes.
        </footer>
      </div>
    </div>
  );
}
