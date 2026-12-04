import { useRef, useState } from 'react';
import { menus, type Section } from './archiveContent';
import { categories, routes, url, type Entry } from './data';

const classicMenu:Record<Section,string> = {about:'/aboutus', people:'/people', project:'/project', contact:'/qna'};
type HeaderProps = {section?:Section} & (
  {mode:'classic'; mobile?:boolean} |
  {mode:'archive'; onHome:()=>void; onSection:(section:Section)=>void; onToggle:()=>void}
);

export function Header(props:HeaderProps) {
  const interactive = props.mode === 'archive';
  const picture = <img src="/media/logo.webp" alt="MIXLAB"/>;
  return <>
    {!interactive && <a href="#content" className="skip">본문 바로가기</a>}
    <div role="banner" className={'op-head' + (interactive ? '' : ' classic-head')}>
      {interactive
        ? <button className="op-brand" type="button" onClick={props.onHome} aria-label="MIXLAB 아카이브 홈">{picture}</button>
        : <a className="op-brand" href="/" aria-label="MIXLAB 홈">{picture}</a>}
      {(!interactive || props.section) &&
        <nav className="op-nav" aria-label={interactive ? '아카이브 메뉴' : '주 메뉴'}>
          {menus.map(item => <a key={item.id} href={interactive ? '/#archive/'+item.id : classicMenu[item.id]}
            className={interactive ? 'glass' : undefined} aria-current={props.section===item.id ? 'page' : undefined}
            onClick={interactive ? e => {
              if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              props.onSection(item.id);
            } : undefined}>{item.id==='project' ? 'Project' : item.name}</a>)}
        </nav>}
      {(interactive || !props.mobile) &&
        <button type="button" role="switch" aria-label="3D 모드" aria-checked={interactive}
          className={'op-switch' + (interactive ? ' glass' : '')}
          onClick={interactive ? props.onToggle : () => window.dispatchEvent(new Event('mixlab-interactive-enable'))}>
          3D <span className="switch-track" aria-hidden="true"><i/></span>
        </button>}
    </div>
  </>;
}

export function SiteSearch({entries,inHeader=false}:{entries:Entry[];inHeader?:boolean}) {
  const dialog=useRef<HTMLDialogElement>(null);
  const [query,setQuery]=useState('');
  const q=query.trim().toLowerCase();
  const pages=Object.entries(routes).filter(([p,t])=>p!='/admin'&&p!='/'&&(!q||t.toLowerCase().includes(q)));
  const hits=q?entries.filter(r=>r.status==='published'&&r.kind!=='settings'&&[r.title,r.summary,r.tags,r.body].join(' ').toLowerCase().includes(q)):[];
  return <>
    <button type="button" className={inHeader?'search-trigger':'footer-search'} onClick={()=>{setQuery('');dialog.current?.showModal()}} aria-label={inHeader?'검색':'사이트 검색'}><i className="magnify"/><span>검색</span></button>
    <dialog className="search" ref={dialog} aria-label="사이트 검색">
      <div className="searchbar"><i className="magnify"/><input aria-label="검색어" placeholder="연구원, 프로젝트, 게시물 검색" value={query} onChange={e=>setQuery(e.target.value)}/>
        <button aria-label="검색 닫기" onClick={()=>dialog.current?.close()}>×</button></div>
      <div className="results">{pages.map(([p,t])=><a key={p} href={p}>{t}<small>페이지</small></a>)}
        {hits.map(r=><a key={r.id} href={url(r)}>{r.title}<small>{categories[r.kind]}</small></a>)}
        {!hits.length&&!pages.length&&<p>검색 결과가 없습니다.</p>}</div>
    </dialog>
  </>;
}

export function SiteCredit(){return <small lang="en">237, Sangidaehak-ro, Siheung-si, Gyeonggi-do, 15073, Republic of Korea<br/>Copyright© 2026 MIXLAB. ALL RIGHTS RESERVED</small>}
export function Footer({entries,mobile=false}:{entries:Entry[];mobile?:boolean}){return <footer>
  <a className="brand" href="/" aria-label="MIXLAB 홈"><img src="/media/logo.webp" alt="MIXLAB"/></a>
  <p>우리는 디자인(Design)과 구현(Making)을 통해 인터랙티브 미디어에 의한 사용자 경험을 연구합니다.</p>
  <SiteCredit/>{!mobile&&<div><SiteSearch entries={entries}/></div>}</footer>}
