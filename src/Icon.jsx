// Common outline paths follow Lucide's ISC-licensed icon set. See public/NOTICE.md.
const paths = {
  search: <><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></>,
  calendar: <><path d="M8 2v4m8-4v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/></>,
  clock: <><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/><circle cx="9" cy="7" r="4"/></>,
  plus: <path d="M5 12h14m-7-7v14"/>,
  arrow: <path d="M7 17 17 7M7 7h10v10"/>,
  left: <path d="m12 19-7-7 7-7m-7 7h14"/>,
  chevron: <path d="m9 18 6-6-6-6"/>,
  play: <path d="M6 4.9a1 1 0 0 1 1.5-.87l12 7.1a1 1 0 0 1 0 1.74l-12 7.1A1 1 0 0 1 6 19.1Z" fill="currentColor"/>,
  pause: <><rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/></>,
  rewind: <><path d="M3 12a9 9 0 1 1 2.7 6.4M3 5v7h7"/></>,
  forward: <><path d="M21 12a9 9 0 1 0-2.7 6.4M21 5v7h-7"/></>,
  waveform: <path d="M2 12h2l3-8 3 16 4-16 3 16 3-8h2"/>,
  file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8m-8 4h6"/></>,
  sparkle: <><path d="M9.9 2 12 8l6 2.1-6 2.1-2.1 6-2.1-6-6-2.1 6-2.1L9.9 2ZM19 12v8m-4-4h8"/></>,
  bookmark: <path d="M6 20V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v14l-6-4Z"/>,
  check: <path d="m20 6-11 11-5-5"/>,
  list: <><path d="M9 6h11M9 12h11M9 18h11m-16-12h.01M4 12h.01M4 18h.01"/></>,
  link: <><path d="M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-1.7 1.7m2.7 5.8a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></>,
  close: <path d="m18 6-12 12M6 6l12 12"/>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  archive: <><rect x="3" y="3" width="18" height="4" rx="1"/><path d="M5 7v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7m-9 5h4"/></>,
  upload: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4m9 1V3m-5 5 5-5 5 5"/></>,
  alert: <><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/></>,
};

export function Icon({ name, size = 18, className }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    {paths[name]}
  </svg>;
}

export function Brand() {
  return <span className="brand">
    <span className="brand-mark"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 10v4m5-8v12m6-15v18m5-13v8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round"/>
    </svg></span>
    Relaynote
  </span>;
}
