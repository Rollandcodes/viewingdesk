'use client';
import {useEffect, useState} from 'react';
import {ArrowRight, Menu, X} from 'lucide-react';

const links = [
  ['Product', '#product'],
  ['Features', '#features'],
  ['How it works', '#how'],
  ['Pricing', '#pricing'],
  ['FAQ', '#faq'],
] as const;

export function Logo({light = false}: {light?: boolean}) {
  return (
    <a className={'vd3-logo' + (light ? ' light' : '')} href="/" aria-label="ViewingDesk home">
      <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill="#0f1b2d" />
        <path d="M9 11.5 16 21l7-9.5" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="16" cy="21" r="2.4" fill="#f2b233" />
      </svg>
      <span>
        <b>ViewingDesk</b>
        <small>by NorthStay Studio</small>
      </span>
    </a>
  );
}

export default function Nav({walkthrough}: {walkthrough: string}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener('scroll', on, {passive: true});
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <header className={'vd3-nav' + (scrolled ? ' scrolled' : '')}>
      <div className="vd3-nav-in">
        <Logo />
        <nav className="vd3-nav-links" aria-label="Primary">
          {links.map(([l, h]) => (
            <a key={h} href={h}>{l}</a>
          ))}
        </nav>
        <div className="vd3-nav-cta">
          <a className="vd3-link" href="/login">Login</a>
          <a className="vd3-btn sm" href={walkthrough} target="_blank" rel="noreferrer">
            Book a walkthrough <ArrowRight size={15} aria-hidden="true" />
          </a>
        </div>
        <button
          className="vd3-burger"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="vd3-mobile"
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      <div id="vd3-mobile" className={'vd3-mobile' + (open ? ' open' : '')} hidden={!open}>
        {links.map(([l, h]) => (
          <a key={h} href={h} onClick={() => setOpen(false)}>{l}</a>
        ))}
        <a href="/login" onClick={() => setOpen(false)}>Login</a>
        <a className="vd3-btn block" href={walkthrough} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>
          Book a walkthrough <ArrowRight size={15} aria-hidden="true" />
        </a>
      </div>
    </header>
  );
}
