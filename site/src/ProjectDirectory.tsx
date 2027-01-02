import {useEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {publicEntries,safeImage,url,type Entry} from './data';
import {projectImageCandidates} from './projectImages';
import './project-directory.css';

const mobileQuery='(max-width: 700px)';
function listenWidth(callback:()=>void) {
  const media=window.matchMedia(mobileQuery);
  media.addEventListener('change',callback);
  return ()=>media.removeEventListener('change',callback);
}
const isMobile=()=>window.matchMedia(mobileQuery).matches;

export function projectRows(entries:Entry[],kind:'project'|'tool',group?:string) {
  if(kind==='tool')return publicEntries(entries,'tool');
  const rows=publicEntries(entries,'project','featured');
  const canonical=new Set(rows.filter(row=>row.kind==='project').map(row=>row.title.trim().toLowerCase()));
  return rows.filter(row=>(!group||row.group===group)&&(row.kind==='project'||!canonical.has(row.title.trim().toLowerCase())));
}
function Arrow({back=false}:{back?:boolean}) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" className={back?'pd-back':undefined}>
    <path d="M3.5 12h16m-6.5-6.5L19.5 12 13 18.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}
function ProjectCover({row,sizes='(max-width:699px) 100vw, 33vw'}:{row:Entry;sizes?:string}) {
  const src=safeImage(row.image);
  const [failed,setFailed]=useState('');
  return <span className="pd-cover">
    {src&&src!==failed
      ?<img src={src} srcSet={projectImageCandidates(src)} sizes={sizes} alt="" loading="lazy" decoding="async" onError={()=>setFailed(src)}/>
      :<svg className="pd-placeholder" viewBox="0 0 240 135" preserveAspectRatio="xMidYMid slice" fill="none" aria-hidden="true">
        <circle cx="112" cy="67.5" r="38"/><circle cx="149" cy="67.5" r="38"/><path d="M-6 108 55 47l35 35 32-32h124"/>
      </svg>}
  </span>;
}
function activePageNumbers(current:number,total:number) {
  return [...new Set([1,current-1,current,current+1,total])].filter(n=>n>=1&&n<=total).sort((a,b)=>a-b);
}
function readPosition(compact:boolean) {
  const params = !compact && typeof window!=='undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();
  const page=Number(params.get('page'));
  return {query:params.get('q')||'',page:Number.isSafeInteger(page)&&page>0?page:1};
}
type DirectoryProps={entries:Entry[];kind?:'project'|'tool';group?:string;compact?:boolean;preview?:(row?:Entry)=>void};
export default function ProjectDirectory({entries,kind='project',group,compact=false,preview}:DirectoryProps) {
  const mobile=useSyncExternalStore(listenWidth,isMobile,()=>false);
  const [{query,page},setPosition]=useState(()=>readPosition(compact));
  const rows=useMemo(()=>projectRows(entries,kind,group),[entries,kind,group]);
  const results=useMemo(()=>{
    const term=query.trim().toLowerCase();
    return term ? rows.filter(row=>[row.title,row.tags,row.group,row.summary].join(' ').toLowerCase().includes(term)) : rows;
  },[rows,query]);
  const size=compact?(mobile?1:3):(mobile?6:9);
  const pages=Math.max(1,Math.ceil(results.length/size));
  const active=Math.min(page,pages);
  const start=(active-1)*size;
  const visible=results.slice(start,start+size);
  useEffect(()=>preview?.(results[start]),[preview,results,start]);
  const grid=useRef<HTMLDivElement>(null);
  const gesture=useRef<{x:number;y:number}|null>(null);
  const suppressClick=useRef(false);
  const subject=kind==='tool'?'디자인 도구':'프로젝트';

  useEffect(()=>{
    const track=grid.current;
    if(!compact||!mobile||!track)return;
    const claimSwipe=(event:TouchEvent)=>{
      if(!gesture.current||event.touches.length!==1)return;
      const dx=Math.abs(event.touches[0].clientX-gesture.current.x);
      const dy=Math.abs(event.touches[0].clientY-gesture.current.y);
      if(event.cancelable&&dx>12&&dx>dy*1.35)event.preventDefault();
    };
    // A passive touchmove lets Chrome treat the horizontal gesture as a fling
    // and consume the next tap, even with vertical-only touch-action.
    track.addEventListener('touchmove',claimSwipe,{passive:false});
    return ()=>track.removeEventListener('touchmove',claimSwipe);
  },[compact,mobile]);
  useEffect(()=>{
    if(compact)return;
    const restore=()=>setPosition(readPosition(false));
    window.addEventListener('popstate',restore);
    return ()=>window.removeEventListener('popstate',restore);
  },[compact]);
  useEffect(()=>{
    if(compact)return;
    let frame=0;
    function revealBookmark(){
      if(!window.location.hash.startsWith('#item-'))return;
      const id=window.location.hash.slice(6);
      const index=rows.findIndex(row=>row.id===id);
      if(index<0)return;
      setPosition({query:'',page:Math.floor(index/size)+1});
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>document.getElementById('item-'+id)?.scrollIntoView({block:'start'}));
    }
    revealBookmark();
    window.addEventListener('hashchange',revealBookmark);
    return ()=>{cancelAnimationFrame(frame);window.removeEventListener('hashchange',revealBookmark);};
  },[compact,rows,size]);
  function change(next:number,newQuery=query) {
    setPosition({page:next,query:newQuery});
    if(!compact) {
      const nextUrl=new URL(window.location.href);
      nextUrl.hash='';
      if(newQuery)nextUrl.searchParams.set('q',newQuery);else nextUrl.searchParams.delete('q');
      if(next>1)nextUrl.searchParams.set('page',String(next));else nextUrl.searchParams.delete('page');
      window.history.replaceState(window.history.state,'',nextUrl);
    }
  }
  function turn(next:number) {
    if(next===active||next<1||next>pages)return;
    change(next);
    if(!compact&&grid.current) {
      grid.current.focus({preventScroll:true});
      grid.current.scrollIntoView({block:'start'});
    }
  }
  return <div className={'pd-directory'+(compact?' pd-compact':' pd-full')} role="region" aria-label={subject+' 탐색'}>
    {!compact&&<div className="pd-toolbar">
      <span className="pd-count">{group||subject} {results.length}개</span>
      <label className="pd-search">
        <svg viewBox="0 0 24 24" aria-hidden="true" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg>
        <input type="search" aria-label={subject+' 목록 검색'} placeholder="제목 · 키워드 검색" value={query} onChange={e=>change(1,e.target.value)}/>
      </label>
    </div>}
    <div className="pd-grid" ref={grid} tabIndex={compact?0:-1} role="group" aria-label={subject+' 목록'}
      onKeyDown={e=>{
        if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
        const next=active+(e.key==='ArrowLeft'?-1:1);
        if(next<1||next>pages)return;
        e.preventDefault(); grid.current?.focus({preventScroll:true}); turn(next);
      }}
      onTouchStart={e=>{
        suppressClick.current=false;
        const touch=e.touches[0];
        gesture.current=compact&&mobile&&e.touches.length===1?{x:touch.clientX,y:touch.clientY}:null;
      }}
      onTouchCancel={()=>{gesture.current=null;}}
      onTouchEnd={e=>{
        const from=gesture.current;
        gesture.current=null;
        if(!from||e.touches.length)return;
        const dx=e.changedTouches[0].clientX-from.x;
        const dy=e.changedTouches[0].clientY-from.y;
        if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.35){
          suppressClick.current=true;
          if(e.cancelable)e.preventDefault();
          turn(active+(dx<0?1:-1));
        }
      }}
      onClickCapture={e=>{
        if(e.detail>0&&suppressClick.current){suppressClick.current=false;e.preventDefault();e.stopPropagation();}
      }}>
      {visible.map((row,i)=><a key={row.id} id={compact?undefined:'item-'+row.id} className="pd-item" href={url(row)}
        onFocus={()=>preview?.(row)} onPointerEnter={()=>preview?.(row)}>
        {!compact&&<span aria-hidden="true" className="pd-ordinal">{String(start+i+1).padStart(2,'0')}</span>}
        <ProjectCover row={row}/>
        <span className="pd-caption"><strong>{row.title}</strong><span className="pd-explore" aria-hidden="true">↗</span></span>
        {(row.tags||(!compact&&row.group))&&<span className="pd-tags">
          {!compact&&row.group&&<span className="pd-category">{row.group}</span>}
          {row.tags.split(',').map(tag=>tag.trim()).filter(Boolean).join(' · ')}
        </span>}
      </a>)}
    </div>
    {results.length===0&&<p role="status" className="pd-empty">{query?'일치하는 결과가 없습니다.':'아직 공개된 '+subject+'가 없습니다.'}
      {query&&<button type="button" onClick={()=>change(1,'')}>검색 초기화</button>}</p>}
    {pages>1&&<nav className="pd-pages" aria-label={subject+' 페이지'}>
      <button type="button" aria-label={'이전 '+subject+' 페이지'} disabled={active===1} onClick={()=>turn(active-1)}><Arrow back/></button>
      {compact?<span className="pd-location" aria-live="polite">{active} / {pages}</span>
        :<div className="pd-numbers">{activePageNumbers(active,pages).map((n,i,numbers)=><span key={n}>
          {i>0&&n-numbers[i-1]>1&&<span className="pd-gap" aria-hidden="true">…</span>}
          <button type="button" aria-current={n===active?'page':undefined} aria-label={n+'페이지'} onClick={()=>turn(n)}>{n}</button>
        </span>)}</div>}
      <button type="button" aria-label={'다음 '+subject+' 페이지'} disabled={active===pages} onClick={()=>turn(active+1)}><Arrow/></button>
    </nav>}
    {!compact&&results.length>0&&<span className="pd-sr" role="status">{results.length}개 중 {start+1}번부터 {start+visible.length}번까지 표시</span>}
  </div>;
}
