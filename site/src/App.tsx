import { useEffect,useState, type ReactNode } from 'react';
import { aliases,parent,publicEntries,readEntries,routes,seed,type Entry } from './data';
import type { Section } from './archiveContent';
import { Footer,Header } from './Layout';
import { LegacyMobileHeader } from './LegacyMobileLayout';
import { About,Contact,Detail,Gallery,People,Projects,Publications,Shell } from './Pages';
import Admin from './Admin';
export function pageInfo(input:string, entries:Entry[]=seed){
 const [raw,query]=input.split('?'),path=aliases[raw.replace(/\/+$/,'')]||raw.replace(/\/+$/,'')||'/';
 const id=path==='/post'?new URLSearchParams(query).get('id'):path.slice(1);
 const entry=entries.find(r=>r.id===id&&r.status==='published');
 return {path,entry,title:routes[path]||entry?.title||'페이지를 찾을 수 없습니다'};
}
const menuSections:Record<string,Section> = {
 '/':'about','/aboutus':'about','/news':'about','/publication_journal':'about','/publication_conference':'about',
 '/people':'people','/ms-student-current':'people','/project':'project','/design-tools':'project','/qna':'contact'
};
export default function App({location,mobile=false,responsive=false}:{location:string;mobile?:boolean;responsive?:boolean}){
 const [entries,setEntries]=useState(seed),[error,setError]=useState('');
 const {path,entry,title}=pageInfo(location,entries);
 function reload(){try{setEntries(readEntries());setError('')}catch{setError('브라우저 저장 자료를 읽지 못했습니다. 기본 자료를 표시합니다.');setEntries(seed)}}
 useEffect(()=>{reload();window.addEventListener('storage',reload);return()=>window.removeEventListener('storage',reload)},[]);
 useEffect(()=>{document.title=title==='MIXLAB'?title:title+' · MIXLAB'},[title]);
 function byDevice(view:(isMobile:boolean)=>ReactNode){
  if (!responsive) return view(mobile);
  return <><div className="static-desktop-home">{view(false)}</div><div className="static-mobile-home">{view(true)}</div></>;
 }
 let body;
 switch(path){
 case '/':case '/aboutus':body=byDevice(isMobile=><About entries={entries} home={path==='/'} mobile={isMobile}/>);break;
 case '/people':body=byDevice(isMobile=><People entries={entries} mobile={isMobile}/>);break;
 case '/project':case '/design-tools':body=<Projects entries={entries} path={path}/>;break;
 case '/publication_journal':case '/publication_conference':body=<Publications entries={entries} path={path}/>;break;
 case '/news':case '/ms-student-current':body=<Shell title={title}><Gallery rows={publicEntries(entries,path==='/news'?'news':'research')} style={path==='/news'?'news':''}/></Shell>;break;
 case '/qna':body=byDevice(isMobile=><Contact entries={entries} mobile={isMobile} staticPair={responsive}/>);break;
 case '/admin':body=<Admin entries={entries} reload={reload}/>;break;
 default:body=entry?byDevice(isMobile=><Detail r={entry} mobile={isMobile}/>):<Shell title="페이지를 찾을 수 없습니다"><p>주소 또는 게시물의 공개 상태를 확인해 주세요.</p><a className="minor" href="/">홈으로</a></Shell>;
 }
 return <>{byDevice(isMobile=>isMobile?<LegacyMobileHeader entries={entries}/>:<Header mode="classic" section={menuSections[entry?parent[entry.kind]:path]} reading={!!entry}/>)}<main id="content">{error&&<p role="alert">{error}</p>}{body}</main>{byDevice(isMobile=><Footer entries={entries} mobile={isMobile}/>)}</>;
}

