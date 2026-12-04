import {useRef} from 'react';
import {SiteSearch} from './Layout';
import type {Entry} from './data';

const links = [
  ['/aboutus','ABOUT US'], ['/people','PEOPLE'], ['/project','PROJECTS'],
  ['/publication_journal','PUBLICATIONS'], ['/qna','CONTACT']
];
function Brand() {
  return <a className="brand" href="/" aria-label="MIXLAB 홈"><img src="/media/logo.webp" alt="MIXLAB"/></a>;
}
function PeopleLinks() {
  return <><a href="/people">Lab Members</a><a href="/ms-student-current">Master’s Research</a></>;
}
export function LegacyMobileHeader({entries}:{entries:Entry[]}) {
  const drawer = useRef<HTMLDialogElement>(null);
  return <>
    <a className="skip" href="#content">본문 바로가기</a>
    <header className="legacy-mobile-head">
      <Brand/>
      <nav className="desktop" aria-label="주 메뉴">{links.map(([href,label]) =>
        href === '/people'
          ? <div className="people-menu" key={href}><a href={href}>{label}</a><div className="dropdown"><PeopleLinks/></div></div>
          : <a href={href} key={href}>{label}</a>
      )}</nav>
      <button className="hamb" aria-label="메뉴 열기" onClick={()=>drawer.current?.showModal()}><i/><i/><i/></button>
      <SiteSearch entries={entries} inHeader/>
    </header>
    <dialog className="drawer" ref={drawer} aria-label="주 메뉴" onClick={e=>{if(e.target===drawer.current)drawer.current.close()}}>
      <div className="drawer-inner"><Brand/><button className="close" aria-label="메뉴 닫기" onClick={()=>drawer.current?.close()}>×</button>
        {links.map(([href,label])=>href === '/people'
          ? <details key={href}><summary>{label}</summary><PeopleLinks/></details>
          : <a href={href} key={href}>{label}</a>)}
      </div>
    </dialog>
  </>;
}
