import { useRef,useState } from 'react';
import { categories, routes, url, type Entry } from './data';
const items=[['/aboutus','ABOUT US'],['/people','PEOPLE'],['/project','PROJECTS'],['/publication_journal','PUBLICATIONS'],['/qna','CONTACT']];
function Logo(){return <a className="brand" href="/" aria-label="MIXLAB 홈"><img src="/media/logo.webp" alt="MIXLAB"/></a>}
export function Header({entries}:{entries:Entry[]}){
  const menu=useRef<HTMLDialogElement>(null),search=useRef<HTMLDialogElement>(null);
  const [query,setQuery]=useState('');
  const q=query.trim().toLowerCase();
  const pages=Object.entries(routes).filter(([p,t])=>p!='/admin'&&p!='/'&&(!q||t.toLowerCase().includes(q)));
  const hits=q?entries.filter(r=>r.status==='published' && r.kind!=='settings' && [r.title,r.summary,r.tags,r.body].join(' ').toLowerCase().includes(q)):[];
  return <><a href="#content" className="skip">본문 바로가기</a><header><Logo/><nav className="desktop" aria-label="주 메뉴">{items.map(([path,title])=>path==='/people'?<div className="people-menu" key={path}><a href={path}>{title}</a><div className="dropdown"><a href="/people">Lab Members</a><a href="/ms-student-current">Master’s Research</a></div></div>:<a href={path} key={path}>{title}</a>)}</nav>
    <button className="hamb" aria-label="메뉴 열기" onClick={()=>menu.current?.showModal()}><i/><i/><i/></button>
    <button className="search-trigger" onClick={()=>{setQuery('');search.current?.showModal()}} aria-label="검색"><i className="magnify"/><span>검색</span></button></header>
    <dialog className="drawer" ref={menu} aria-label="주 메뉴" onClick={e=>{if(e.target===menu.current)menu.current.close()}}><div className="drawer-inner"><Logo/><button className="close" aria-label="메뉴 닫기" onClick={()=>menu.current?.close()}>×</button>{items.map(([p,t])=>p==='/people'?<details key={p}><summary>PEOPLE</summary><a href="/people">Lab Members</a><a href="/ms-student-current">Master’s Research</a></details>:<a key={p} href={p}>{t}</a>)}</div></dialog>
    <dialog className="search" ref={search} aria-label="사이트 검색"><div className="searchbar"><i className="magnify"/><input aria-label="검색어" placeholder="연구원, 프로젝트, 게시물 검색" value={query} onChange={e=>setQuery(e.target.value)}/><button aria-label="검색 닫기" onClick={()=>search.current?.close()}>×</button></div><div className="results">{pages.map(([p,t])=><a key={p} href={p}>{t}<small>페이지</small></a>)}{hits.map(r=><a key={r.id} href={url(r)}>{r.title}<small>{categories[r.kind]}</small></a>)}{!hits.length&&!pages.length&&<p>검색 결과가 없습니다.</p>}</div></dialog></>;
}
export function Footer(){return <footer><Logo/><p>우리는 디자인(Design)과 구현(Making)을 통해 인터랙티브 미디어에 의한 사용자 경험을 연구합니다.</p><small>237, Sangidaehak-ro, Siheung-si, Gyeonggi-do, 15073, Republic of Korea<br/>Copyright© 2025 MIXLAB. ALL RIGHTS RESERVED</small></footer>}

