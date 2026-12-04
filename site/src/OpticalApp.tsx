import {lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import Classic from './App';
import FlatDetail from './FlatDetail';
import BackIcon from './BackIcon';
import FieldFilter from './FieldFilter';
import {Header, SiteCredit} from './Layout';
import {makeArchive, menus, type Section} from './archiveContent';
import {readArchiveRoute, type ArchiveRoute as Route} from './archiveRoute';
import {readEntries, seed} from './data';
import './optical.css';

const loadStage = () => import('./ArchiveStage');
const Stage = lazy(loadStage);
const modeKey = 'mixlab.optical.mode';
const motionKey = 'mixlab.optical.motion';
type Phase = 'enter'|'browse'|'extract'|'filter-out'|'filter-in';
type Origin = {x:number; y:number; width:number; height:number; frameMix:string; ink:string};

function route():Route {
  return typeof window === 'undefined' ? {} : readArchiveRoute(location.hash);
}
function archiveUrl(view:Route) {
  if (!view.section) return '/#archive';
  return '/#archive/' + view.section + (view.id ? '/' + view.id : '') + (view.read ? '/read' : '')
    + (view.filter ? '?type=' + view.filter : view.questionId && view.read ? '?question=' + encodeURIComponent(view.questionId) : '');
}
function initialFlat() {
  try {
    if (location.hash.startsWith('#archive') || history.state?.optical) return false;
    return history.state?.flat === true || location.pathname !== '/' || localStorage.getItem(modeKey) === 'flat';
  } catch { return false; }
}
function persist(mode:string) {
  try { localStorage.setItem(modeKey, mode); } catch { /* Storage is optional. */ }
}
function reducedMotion() {
  return typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function TurnIcon({right=false}:{right?:boolean}) {
  const path = right ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7';
  return <svg viewBox="0 0 24 24" width="23" height="23" fill="none" aria-hidden="true">
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d={path} stroke="#536575" strokeOpacity=".82" strokeWidth="3.6"/>
      <path d={path} stroke="currentColor" strokeWidth="2"/>
    </g>
  </svg>;
}

export default function OpticalApp() {
  const [flat,setFlat] = useState(initialFlat);
  const [view,setView] = useState<Route>(route);
  const [phase,setPhase] = useState<Phase>('browse');
  const [dir,setDir] = useState(1);
  const [systemReduced,setSystemReduced] = useState(reducedMotion);
  const [fullMotion,setFullMotion] = useState(() => {
    try {return localStorage.getItem(motionKey)==='full';} catch {return false;}
  });
  const reduced = systemReduced && !fullMotion;
  const [origin,setOrigin] = useState<Origin>();
  const [hint,setHint] = useState(false);
  const [entries,setEntries] = useState(() => {try {return readEntries();} catch {return seed;}});
  const content = useMemo(() => makeArchive(entries), [entries]);
  const section = view.section;
  const menu = menus.find(m => m.id === section);
  const filter = view.filter;
  const list = useMemo(() => {
    if (!section) return [];
    return section === 'project' && filter ? content.project.filter(item => item.projectTypes?.includes(filter)) : content[section];
  }, [section,filter,content]);
  const oldQuestion = section === 'contact' && entries.some(r => r.kind === 'faq' && r.status === 'published' && r.id === view.id);
  let selectedId = view.id;
  if (section === 'contact') {
    if (view.id === 'master-apply' || view.id === 'undergraduate-apply') selectedId = 'apply';
    else if (view.id === 'lab-address') selectedId = 'directions';
    else if (oldQuestion) selectedId = 'faq';
  }
  const index = Math.max(0,list.findIndex(item => item.id === selectedId));
  const current = list[index];
  const reading = !!(view.read && current);
  const [retainedRail,setRetainedRail] = useState<Section>();
  useEffect(() => {
    if (flat || !section) setRetainedRail(undefined);
    else if (!reading) setRetainedRail(section);
    else setRetainedRail(previous => previous === section ? previous : undefined);
  },[flat,section,reading]);
  const pendingFilter = useRef<Route|undefined>(undefined);
  const archive = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const seenHint = useRef<Section|null>(null);
  const lastMenu = useRef<Section|null>(null);
  const backBtn = useRef<HTMLButtonElement>(null);
  const detailPane = useRef<HTMLDivElement>(null);
  const canOpen = section !== 'about' || current?.id === 'publications';
  const circular = section === 'project';
  const title = section === 'project' ? current?.title.split(/[:：]\s+/)[0] : current?.title;

  function clearToast() {
    clearTimeout(toastTimer.current);
    setHint(false);
  }
  function resetMotion() {
    pendingFilter.current = undefined;
    clearToast();
    setOrigin(undefined);
    setPhase('browse');
  }
  function write(next:Route, replace=false) {
    history[replace ? 'replaceState' : 'pushState']({optical:true,fromList:!!next.read},'',archiveUrl(next));
    setView(next);
  }
  function home() {
    if (section) lastMenu.current = section;
    resetMotion();
    seenHint.current = null;
    write({});
    window.scrollTo(0,0);
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-front="'+(lastMenu.current||'about')+'"]')?.focus({preventScroll:true}));
  }
  function switchOff() {
    resetMotion();
    seenHint.current = null;
    persist('flat');
    history.pushState({flat:true},'','/');
    setFlat(true);
    setView({});
    window.scrollTo(0,0);
  }
  useEffect(() => {
    if (flat || selectedId === view.id || current?.id !== selectedId) return;
    const next = {...view, id:selectedId, questionId:oldQuestion && view.read ? view.id : undefined};
    history.replaceState(history.state,'',archiveUrl(next));
    setView(next);
  },[flat,selectedId,current,view,oldQuestion]);
  useEffect(() => {
    if (!history.state?.optical && !history.state?.flat) history.replaceState(initialFlat()?{flat:true}:{optical:true},'');
    const change = () => {
      resetMotion();
      const next = route();
      if (!next.section) seenHint.current = null;
      setView(next);
      setFlat(initialFlat());
      window.scrollTo(0,0);
    };
    const enable = () => {
      persist('interactive');
      resetMotion();
      seenHint.current = null;
      write({});
      setFlat(false);
      window.scrollTo(0,0);
    };
    const refresh = () => {try {setEntries(readEntries());} catch {setEntries(seed);}};
    const mq = matchMedia('(prefers-reduced-motion: reduce)');
    const motion = () => setSystemReduced(mq.matches);
    window.addEventListener('popstate',change);
    window.addEventListener('hashchange',change);
    window.addEventListener('mixlab-interactive-enable',enable);
    window.addEventListener('storage',refresh);
    mq.addEventListener('change',motion);
    return () => {
      clearTimeout(toastTimer.current);
      window.removeEventListener('popstate',change);
      window.removeEventListener('hashchange',change);
      window.removeEventListener('mixlab-interactive-enable',enable);
      window.removeEventListener('storage',refresh);
      mq.removeEventListener('change',motion);
    };
  }, []);
  function toggleMotion() {
    const full = !fullMotion;
    setFullMotion(full);
    try {
      if (full) localStorage.setItem(motionKey,'full');
      else localStorage.removeItem(motionKey);
    } catch { /* The choice still applies for this visit. */ }
  }
  useEffect(() => {
    if (flat) return;
    document.title = (view.read && current ? current.title : menu?.name || 'Optical Archive')+' · MIXLAB';
  }, [flat,view.read,current,menu]);
  useEffect(() => {
    if (flat || section) return;
    const warm = () => { void loadStage(); };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(warm, {timeout:1500});
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(warm,250);
    return () => window.clearTimeout(id);
  },[flat,section]);

  function select(cat:Section, button?:HTMLButtonElement) {
    if (cat === section && !view.read) return;
    resetMotion();
    const card = button ?? (!section ? document.querySelector<HTMLButtonElement>('[data-front="'+cat+'"]') : null);
    const b = card?.getBoundingClientRect();
    if (b && card) {
      const skin = card.querySelector('.front-skin')!;
      const label = card.querySelector('.slide-name')!;
      setOrigin({x:b.x+b.width/2,y:b.y+b.height/2,width:b.width,height:b.height,
        frameMix:getComputedStyle(skin,'::after').opacity,ink:getComputedStyle(label).color});
    }
    lastMenu.current = cat;
    seenHint.current = null;
    setDir(1);
    setPhase(b && !reduced ? 'enter' : 'browse');
    const next = cat === section && view.read ? {section:cat,id:current?.id,filter} : {section:cat,id:content[cat][0]?.id};
    write(next);
    window.scrollTo(0,0);
    if (button) requestAnimationFrame(() => backBtn.current?.focus({preventScroll:true}));
  }
  function ready() {
    setPhase(p => p === 'enter' ? 'browse' : p);
    if (!section || seenHint.current === section || view.read) return;
    seenHint.current = section;
    setHint(true);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setHint(false),3500);
  }
  function move(delta:number) {
    if (!section || list.length < 2 || phase !== 'browse' || view.read) return;
    const n = circular ? ((index + delta) % list.length + list.length) % list.length : Math.max(0,Math.min(list.length-1,index+delta));
    if (n === index) return;
    setDir(Math.sign(delta));
    write({section,id:list[n].id,filter},true);
  }
  function setFilter(value:string) {
    if (section !== 'project' || phase !== 'browse') return;
    const next = value === 'research' || value === 'tools' ? value : undefined;
    if (next === filter) return;
    const first = content.project.find(item => !next || item.projectTypes?.includes(next));
    const item = current && (!next || current.projectTypes?.includes(next)) ? current : first;
    clearToast();
    const destination:Route = {section,id:item?.id,filter:next};
    if (reduced || !current || !item) {write(destination,true); return;}
    pendingFilter.current = destination;
    setPhase('filter-out');
  }
  function finishFilterPhase() {
    if (phase === 'filter-out' && pendingFilter.current) {
      const destination = pendingFilter.current;
      pendingFilter.current = undefined;
      write(destination,true);
      setPhase('filter-in');
    } else if (phase === 'filter-in') setPhase('browse');
  }
  function open() {
    if (!section || !current || phase !== 'browse' || view.read || !canOpen) return;
    clearToast();
    archive.current?.style.setProperty('--extract-progress','0');
    setPhase('extract');
  }
  function finishExtraction() {
    if (phase !== 'extract' || !section || !current || reading) return;
    write({section,id:current.id,read:true,filter});
    setPhase('browse');
    window.scrollTo(0,0);
    requestAnimationFrame(() => detailPane.current?.focus({preventScroll:true}));
  }
  function backFromDetail() {
    if (history.state?.fromList && history.length > 1) {history.back();return;}
    write({section,id:current?.id,filter},true);
    setPhase('browse');
    window.scrollTo(0,0);
    requestAnimationFrame(() => backBtn.current?.focus({preventScroll:true}));
  }
  useEffect(() => {
    if (flat || !section) return;
    const key = (e:KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || (e.target instanceof HTMLElement && e.target.closest('select, input, textarea'))) return;
      if (e.key === 'Escape') {e.preventDefault(); if (view.read) backFromDetail(); else home();}
      if (view.read) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {e.preventDefault();move(e.key === 'ArrowLeft' ? 1 : -1);}
    };
    window.addEventListener('keydown',key);
    return () => window.removeEventListener('keydown',key);
  });

  if (flat) return <Classic location={location.pathname+location.search}/>;
  return <div ref={archive} className={'optical '+(section ? view.read ? 'is-read' : 'is-stage' : 'is-index')} data-motion={reduced?'reduced':'full'} data-phase={section ? view.read ? 'read' : phase : 'menu'} data-section={section}
    style={phase==='enter' && origin ? {'--origin-frame':origin.frameMix,'--origin-ink':origin.ink} as CSSProperties : undefined}>
    <Header mode="archive" entries={entries} projects={content.project} section={section} reading={reading} onHome={home} onSection={select} onToggle={switchOff} reduced={reduced} onToggleMotion={systemReduced ? toggleMotion : undefined}/>
    {!section && <><main className="index-screen" aria-label="MIXLAB 아카이브">
      <div className="deck-menu">{menus.map(m =>
        <button key={m.id} data-front={m.id} className="front-card" onClick={e => select(m.id,e.currentTarget)} aria-label={m.name+' · '+m.ko}>
          <span className="front-face"><span className="slide-window"><span className="slide-name">{m.name}</span></span><span className="front-skin" aria-hidden="true"/></span>
        </button>
      )}</div>
    </main><footer className="index-credit"><SiteCredit/></footer></>}
    {reading && current && <div ref={detailPane} tabIndex={-1} className="reading-pane">
      <FlatDetail item={current} section={menu!.name} onBack={backFromDetail} entries={entries} questionId={view.questionId || (oldQuestion ? view.id : undefined)}/>
    </div>}
    {section && (!reading || retainedRail === section) && <main className="archive-screen" hidden={reading} aria-label={menu?.name+' 카드 아카이브'}>
      {list.length > 0 && <Suspense fallback={origin && phase==='enter' ? <div className="menu-loading-face" aria-hidden="true" style={{left:origin.x,top:origin.y,width:origin.width,height:origin.height}}>
        <div className="front-face"><span className="slide-window"><span className="slide-name">{menu!.name}</span></span><span className="front-skin"/></div></div> : null}>
        <Stage key={section} items={list} index={index} phase={phase} suspended={reading} direction={dir} reduced={reduced} onMove={move} onOpen={open} onReady={ready} onExtractEnd={finishExtraction} onFilterPhaseEnd={finishFilterPhase} canOpen={canOpen} openableId={section==='about'?'publications':undefined} circular={circular} introOrigin={origin} introTitle={menu!.name}/>
      </Suspense>}
      {!reading && <><div className="stage-top">
        <button ref={backBtn} className="stage-back glass" type="button" onClick={home} aria-label={menu!.name+' · 전체 카드로 돌아가기'}><BackIcon/>{menu!.name}</button>
        {section === 'project' && <FieldFilter value={filter} disabled={phase !== 'browse'} onChange={setFilter}/>}
      </div>
      {current ? <>
        <div className="stage-turns">
          <button className="turn glass" aria-label="다음 카드" disabled={phase !== 'browse' || list.length < 2 || (!circular && index === list.length-1)} onClick={() => move(1)}><TurnIcon/></button>
          <button className="turn glass" aria-label="이전 카드" disabled={phase !== 'browse' || list.length < 2 || (!circular && index === 0)} onClick={() => move(-1)}><TurnIcon right/></button>
        </div>
        {section === 'about' && !canOpen ? <div className="about-caption glass" aria-live="polite"><h1>{current.title}</h1><p>{current.body}</p></div> :
          <div className="stage-bottom">
            <div className="stage-caption" aria-live="polite" aria-atomic="true">
              {section !== 'about' && <span className="stage-count">{String(index+1).padStart(2,'0')} / {String(list.length).padStart(2,'0')}</span>}
              <h1 className="glass" title={title}><span>{title}</span></h1>
            </div>
            <button className="stage-view glass" onClick={() => open()} disabled={phase !== 'browse'}>View</button>
          </div>}
        {hint && phase === 'browse' && <div className="drag-toast glass" role="status">마우스로 드래그하여 넘기기</div>}
      </> : <p className="optical-loading">공개된 카드가 없습니다.</p>}</>}
    </main>}
    {phase === 'extract' && <div className="whiteout" aria-hidden="true"/>}
  </div>;
}
