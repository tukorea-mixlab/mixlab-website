import {useEffect, useId, useRef, useState} from 'react';
import {categories, routes, url, type Entry} from './data';

type SearchProps = {entries:Entry[]; searchQuery?:string; onArchiveSearch?:(value:string)=>void};
export function SearchResults({entries,query}:{entries:Entry[]; query:string}) {
  const q = query.trim().toLowerCase();
  const pages = Object.entries(routes).filter(([path,title])=>path!=='/admin' && path!=='/' && title.toLowerCase().includes(q));
  const hits = q ? entries.filter(row=>row.status==='published' && row.kind!=='settings' &&
    [row.title,row.summary,row.tags,row.body,row.kind==='project'?row.group:''].join(' ').toLowerCase().includes(q)) : [];
  return <div className="results">
    {pages.map(([path,title])=><a key={path} href={path}>{title}<small>페이지</small></a>)}
    {hits.map(row=><a key={row.id} href={url(row)}>{row.title}<small>{row.kind==='project'&&row.group||categories[row.kind]}</small></a>)}
    {!hits.length && !pages.length && <p role="status">검색 결과가 없습니다.</p>}
  </div>;
}

export function HeaderSearch({entries,searchQuery='',onArchiveSearch}:SearchProps) {
  const [open,setOpen] = useState(false);
  const [draft,setDraft] = useState('');
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const expanded = open || !!searchQuery;
  const query = open ? draft : searchQuery;
  function edit() {
    if (!open) {setDraft(searchQuery);setOpen(true);}
  }
  function finish(value = input.current?.value || '') {
    const term = value.trim();
    setOpen(false);
    if (term !== searchQuery) onArchiveSearch?.(term);
  }
  useEffect(()=>{
    if (!open) return;
    input.current?.focus({preventScroll:true});
    const close = () => setOpen(false);
    const outside = (e:PointerEvent)=>{
      const focused = document.activeElement;
      if (!root.current?.contains(e.target as Node) && focused instanceof HTMLElement && root.current?.contains(focused)) focused.blur();
    };
    window.addEventListener('pointerdown',outside);
    window.addEventListener('popstate',close);
    window.addEventListener('hashchange',close);
    return ()=>{
      window.removeEventListener('pointerdown',outside);
      window.removeEventListener('popstate',close);
      window.removeEventListener('hashchange',close);
    };
  },[open]);
  return <div role="search" aria-label="사이트 검색" ref={root} className={'op-search'+(expanded?' is-open':'')}
    onBlur={e=>{if (open && !e.currentTarget.contains(e.relatedTarget)) finish();}}
    onKeyDown={e=>{
      if (!open) return;
      if (e.nativeEvent.isComposing || e.nativeEvent.keyCode===229) return;
      if (e.key==='Escape') {e.preventDefault(); e.stopPropagation(); setOpen(false); trigger.current?.focus();}
      if (e.key.startsWith('Arrow')) e.stopPropagation();
    }}>
    <div className={'op-search-field'+(onArchiveSearch?' glass':'')}>
      <input id={inputId} ref={input} type="search" aria-label="검색어" placeholder="검색어 입력" value={query}
        disabled={!expanded} onFocus={edit} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{
          if (e.nativeEvent.isComposing || e.nativeEvent.keyCode===229) return;
          if (e.key==='Enter' && onArchiveSearch) {
            e.preventDefault(); finish(); trigger.current?.focus(); return;
          }
          if (e.key==='Tab' && onArchiveSearch) {finish(); return;}
          if (!onArchiveSearch && (e.key==='ArrowDown' || e.key==='Enter')) {
            const first = root.current?.querySelector<HTMLAnchorElement>('.results a');
            if (first) {e.preventDefault(); if (e.key==='Enter') first.click(); else first.focus();}
          }
        }}/>
      {onArchiveSearch && expanded && query && <button type="button" className="op-search-clear" aria-label="검색어 지우기"
        onClick={()=>{finish('');trigger.current?.focus();}}>×</button>}
      <button type="button" className="op-search-trigger" aria-label={open?(onArchiveSearch?'검색 적용':'검색 닫기'):'사이트 검색'} ref={trigger}
        aria-expanded={expanded} aria-controls={inputId} onClick={()=>open?finish():edit()}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.75"/><path d="m16 16 4.5 4.5" strokeLinecap="round"/>
        </svg>
      </button>
    </div>
    {open && !onArchiveSearch && <div className="op-search-results" onClick={e=>{
      if ((e.target as Element).closest('a') && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) setOpen(false);
    }}><SearchResults entries={entries} query={query}/></div>}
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
