import { useRef } from 'react';
import type { Entry } from './data';
import { HeaderSearch } from './SiteSearch';

const nav = [['About','/aboutus'],['People','/people'],['Projects','/project'],['Contact','/qna']] as const;
export function EditorialHeader({entries,current}:{entries:Entry[];current?:string}) {
  const menu = useRef<HTMLDetailsElement>(null);
  const links = nav.map(([label,href]) => <a key={href} href={href} aria-current={current===href?'page':undefined}>{label}</a>);
  return <header className="ed-header">
    <a className="ed-skip" href="#content">본문으로 이동</a>
    <div className="ed-bar">
      <a href="/" className="ed-brand" aria-label="MIXLAB 홈">
        <img src="/media/logo.webp" width="96" height="34" alt="MIX"/>
        <span>Interactive Media Lab<br/>Tech University of Korea</span>
      </a>
      <nav className="ed-primary" aria-label="주 메뉴">{links}</nav>
      <div className="ed-actions">
        <details className="ed-mobile-menu" ref={menu} onBlur={e=>{if(e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) e.currentTarget.open=false;}} onKeyDown={e=>{if(e.key==='Escape' && menu.current){menu.current.open=false;menu.current.querySelector('summary')?.focus();}}}>
          <summary aria-label="주 메뉴"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M3 8h18"/><path d="M3 16h18"/></svg></summary>
          <nav aria-label="모바일 주 메뉴">{links}</nav>
        </details>
        <HeaderSearch entries={entries}/>
      </div>
    </div>
  </header>;
}
export function EditorialFooter() {
  return <footer className="ed-footer">
    <a className="ed-footbrand" href="/" aria-label="MIXLAB 홈"><img src="/media/logo.webp" alt="MIX" width="86" height="30"/></a>
    <address>237, Sangidaehak-ro, Siheung-si, Gyeonggi-do, 15073, Republic of Korea</address>
    <small>Copyright© 2026 MIXLAB. ALL RIGHTS RESERVED</small>
  </footer>;
}
