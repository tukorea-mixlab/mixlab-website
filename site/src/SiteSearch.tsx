import {useEffect, useId, useRef, useState} from 'react';
import type {Slide} from './archiveContent';
import {categories, routes, url, type Entry} from './data';

const publications = '/#archive/about/publications/read';
const archivePages:Record<string,string> = {
  '/aboutus':'/#archive/about', '/people':'/#archive/people', '/project':'/#archive/project',
  '/design-tools':'/#archive/project?type=tools', '/qna':'/#archive/contact',
  '/publication_journal':publications, '/publication_conference':publications+'?list=conference'
};

function resultUrl(row:Entry, projects?:Slide[]) {
  if (projects) {
    if (row.kind==='director' || row.kind==='person') return '/#archive/people/'+row.id+'/read';
    if (row.kind==='project' || row.kind==='tool') {
      const card = projects.find(item=>item.id===row.id) || projects.find(item=>item.title.trim().toLowerCase()===row.title.trim().toLowerCase());
      if (card) return '/#archive/project/'+card.id+'/read';
    }
    if (row.kind==='faq') return '/#archive/contact/faq/read?question='+row.id;
    if (row.kind==='journal' || row.kind==='conference') return publications+'?list='+row.kind+'&record='+row.id;
  }
  return url(row);
}

type SearchProps = {entries:Entry[]; archiveProjects?:Slide[]};
function SearchResults({entries,archiveProjects,query}:SearchProps & {query:string}) {
  const q = query.trim().toLowerCase();
  const pages = Object.entries(routes).filter(([path,title])=>path!=='/admin' && path!=='/' && title.toLowerCase().includes(q));
  const hits = q ? entries.filter(row=>row.status==='published' && row.kind!=='settings' &&
    [row.title,row.summary,row.tags,row.body].join(' ').toLowerCase().includes(q)) : [];
  const records = new Map<string,Entry>();
  for (const row of hits) {
    const href = resultUrl(row,archiveProjects);
    if (!records.has(href)) records.set(href,row);
  }
  return <div className="results">
    {pages.map(([path,title])=><a key={path} href={(archiveProjects && archivePages[path]) || path}>{title}<small>페이지</small></a>)}
    {Array.from(records,([href,row])=><a key={href} href={href}>{row.title}<small>{categories[row.kind]}</small></a>)}
    {!records.size && !pages.length && <p role="status">검색 결과가 없습니다.</p>}
  </div>;
}

export function HeaderSearch({entries,archiveProjects}:SearchProps) {
  const [open,setOpen] = useState(false);
  const [query,setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const resultsId = useId();
  function close() {setOpen(false); setQuery('');}
  useEffect(()=>{
    if (!open) return;
    input.current?.focus();
    const outside = (e:PointerEvent)=>{if (!root.current?.contains(e.target as Node)) close();};
    window.addEventListener('pointerdown',outside);
    window.addEventListener('popstate',close);
    window.addEventListener('hashchange',close);
    return ()=>{
      window.removeEventListener('pointerdown',outside);
      window.removeEventListener('popstate',close);
      window.removeEventListener('hashchange',close);
    };
  },[open]);
  return <div role="search" aria-label="사이트 검색" ref={root} className={'op-search'+(open?' is-open':'')}
    onBlur={e=>{if (open && !e.currentTarget.contains(e.relatedTarget)) close();}}
    onKeyDown={e=>{
      if (!open) return;
      if (e.key==='Escape') {e.preventDefault(); e.stopPropagation(); close(); trigger.current?.focus();}
      if (e.key.startsWith('Arrow')) e.stopPropagation();
    }}>
    <div className={'op-search-field'+(archiveProjects?' glass':'')}>
      <button type="button" className="op-search-trigger" aria-label={open?'검색 닫기':'사이트 검색'} ref={trigger}
        aria-expanded={open} aria-controls={open?resultsId:undefined} onClick={()=>open?close():setOpen(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.75"/><path d="m16 16 4.5 4.5" strokeLinecap="round"/>
        </svg>
      </button>
      {open && <input ref={input} type="search" aria-label="검색어" placeholder="검색어 입력" value={query}
        onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
          if ((e.key==='ArrowDown' || e.key==='Enter') && !e.nativeEvent.isComposing) {
            const first = root.current?.querySelector<HTMLAnchorElement>('.results a');
            if (first) {e.preventDefault(); if (e.key==='Enter') first.click(); else first.focus();}
          }
        }}/>}
    </div>
    {open && <div id={resultsId} className="op-search-results" onClick={e=>{
      if ((e.target as Element).closest('a') && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) close();
    }}><SearchResults entries={entries} archiveProjects={archiveProjects} query={query}/></div>}
  </div>;
}

export function MobileSearch({entries}:{entries:Entry[]}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [query,setQuery] = useState('');
  return <>
    <button type="button" className="search-trigger" aria-label="검색" onClick={()=>{setQuery('');dialog.current?.showModal();}}>
      <i className="magnify" aria-hidden="true"/><span>검색</span></button>
    <dialog className="search" ref={dialog} aria-label="사이트 검색">
      <div className="searchbar"><i className="magnify" aria-hidden="true"/><input aria-label="검색어" placeholder="연구원, 프로젝트, 게시물 검색"
        value={query} onChange={e=>setQuery(e.target.value)}/><button type="button" aria-label="검색 닫기" onClick={()=>dialog.current?.close()}>×</button></div>
      <SearchResults entries={entries} query={query}/>
    </dialog>
  </>;
}
