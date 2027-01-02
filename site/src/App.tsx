import { useEffect, useState } from 'react';
import { aliases,parent,publicEntries,readEntries,routes,seed,type Entry } from './data';
import { EditorialHeader,EditorialFooter } from './EditorialLayout';
import { About,Contact,Detail,Stories,People,Projects,Publications,Shell } from './Pages';
import { SearchResults } from './SiteSearch';
import PortraitHome,{scrollToProjectIndex} from './PortraitHome';
import Admin from './Admin';

export function pageInfo(input:string,entries:Entry[]=seed) {
  const [raw,query]=input.split('?');
  const cleaned=raw.replace(/\/+$/,'')||'/';
  const path=aliases[cleaned]||cleaned;
  const id=path==='/post'?new URLSearchParams(query).get('id'):path.slice(1);
  const entry=entries.find(row=>row.id===id&&row.status==='published');
  return {path,entry,title:path==='/search'?'Search':routes[path]||entry?.title||'페이지를 찾을 수 없습니다'};
}
const navSection:Record<string,string>={'/news':'/aboutus','/publication_journal':'/aboutus','/publication_conference':'/aboutus','/ms-student-current':'/people','/funded-projects':'/project','/student-projects':'/project','/design-tools':'/project'};
export default function App({location}:{location:string;mobile?:boolean;responsive?:boolean}) {
  const [entries,setEntries]=useState(seed),[error,setError]=useState('');
  function reload(){try{setEntries(readEntries());setError('');}catch{setEntries(seed);setError('브라우저 저장 자료를 읽지 못했습니다. 기본 자료를 표시합니다.');}}
  useEffect(()=>{reload();window.addEventListener('storage',reload);return()=>window.removeEventListener('storage',reload);},[]);
  const {path,entry,title}=pageInfo(location,entries);
  useEffect(()=>{document.title=path==='/'?title:title+' · MIXLAB';},[path,title]);
  useEffect(()=>{
    const anchor=window.location.hash.slice(1);
    if(anchor==='project-index')return scrollToProjectIndex();
    if(anchor && !anchor.startsWith('archive/')) document.getElementById(anchor)?.scrollIntoView();
  },[path]);
  const section=entry?parent[entry.kind]:path;
  let body;
  switch(path) {
    case '/': body=<PortraitHome entries={entries}/>;break;
    case '/aboutus':body=<About entries={entries}/>;break;
    case '/people':body=<People entries={entries}/>;break;
    case '/project':case '/funded-projects':case '/student-projects':case '/design-tools':body=<Projects entries={entries} path={path}/>;break;
    case '/publication_journal':case '/publication_conference':body=<Publications entries={entries} path={path}/>;break;
    case '/qna':body=<Contact entries={entries}/>;break;
    case '/news':case '/ms-student-current':body=<Stories title={title} rows={publicEntries(entries,path==='/news'?'news':'research')}/>;break;
    case '/search':{
      const query=new URLSearchParams(location.split('?')[1]).get('q')||'';
      body=<Shell title="Search"><form className="ed-search-page" action="/search" role="search"><input type="search" name="q" defaultValue={query} aria-label="검색어" placeholder="검색어 입력"/><button type="submit">검색</button></form><SearchResults entries={entries} query={query}/></Shell>;break;
    }
    case '/admin':body=<Admin entries={entries} reload={reload}/>;break;
    default:body=entry?<Detail r={entry}/>:<Shell title="페이지를 찾을 수 없습니다"><a className="minor" href="/">홈으로</a></Shell>;
  }
  return <div className="ed-site"><EditorialHeader entries={entries} current={navSection[section]||section}/><main id="content" tabIndex={-1} className={path==='/'?'ed-home':'ed-content'}>{error&&<p role="alert">{error}</p>}{body}</main><EditorialFooter/></div>;
}
