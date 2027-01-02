import {useState,type ReactNode} from 'react';
import { categories,parent,publicEntries,safeImage,safeLink,url,type Entry } from './data';
import {projectImageCandidates,projectImageSource} from './projectImages';
import BackIcon from './BackIcon';
import ProjectDirectory,{projectRows} from './ProjectDirectory';
import {Spread,Preview,DotPrint} from './IndexSpread';
import PublicationTable from './PublicationTable';
import ContactBody from './ContactBody';
import { makeContactSlides } from './contactContent';
import FlatDetail from './FlatDetail';
import type { Slide } from './archiveContent';

type Props={entries:Entry[]};
const identity=[
 ['Exploration','사람을 탐구하고\n새로운 경험을 만들어 나갑니다.'],
 ['Enthusiasm','열정적인 MIXER들과\n함께합니다.'],
 ['Challenge','실패와 도전으로\n디자인의 경계를 넓혀 나갑니다.'],
 ['Combination','기술과 디자인의 결합을 통해\n혁신적 경험을 만들어냅니다.']
];
const areas=[
 ['Mobile&Web Service Design','시장/사용자 조사 기반, 제품 상용화를 위한 GUI 및 상호작용 디자인 수행'],
 ['AI&ML Utilized Design','인공지능·머신러닝 활용, 제품·서비스 적용 가능성 및 디자인 방법론 탐색'],
 ['AR&VR Service Design','AR/VR 상호작용 지점 탐구, 창의적 체감형 가상환경 제시 연구']
];
const areaDesc='MIX LAB은 모바일 및 웹, AI, 실감미디어 등 디지털 경험과 관련된 다양한 서비스를 디자인하고 구현합니다.';
function Block({id,title,children}:{id:string;title:string;children:ReactNode}){return <section id={id} className="block"><h2>{title}</h2>{children}</section>}
export function Shell({title,children}:{title:string,children:ReactNode}){return <article className="wrap"><h1 className="page-title">{title}</h1>{children}</article>}
const aboutChapters=[{id:'identity',title:'Identity'},{id:'research',title:'Research areas'},{id:'news',title:'News'},{id:'publications',title:'Publications',href:'/publication_journal'}];
function AboutSections({entries,highlight}:Props&{highlight:(mark:string)=>void}){
 return <>{[identity,areas].map((list,i)=><Block key={i} {...aboutChapters[i]}><p className="intro" id={i?undefined:'lab-intro'}>{i?areaDesc:publicEntries(entries,'settings').find(r=>r.id==='lab-intro')?.body}</p><div onPointerLeave={()=>highlight('')} className={'value-grid '+(i?'areas':'identity')}>{list.map(([label,desc],n)=>{
  const file='/media/'+(i?'area-'+(n+1):'identity-'+[4,3,1,2][n])+'.svg';
  return <div id={i?['mobile-web','ai-ml','ar-vr'][n]:label.toLowerCase()} className="value" key={label} onPointerEnter={()=>highlight(file)}><span className="value-icon" style={{maskImage:'url('+file+')',WebkitMaskImage:'url('+file+')'}}/><div className="value-copy"><h3>{label}</h3><p>{desc}</p></div></div>
 })}</div></Block>)}</>;
}
function Tags({value}:{value:string}){return value?<div className="tags">{value.split(',').map(t=><span key={t}>{t.trim()}</span>)}</div>:null}
function GalleryCard({row:r,preview}:{row:Entry;preview?:(row:Entry)=>void}){
 const candidates=projectImageCandidates(r.image);
 return <a className="tile" href={url(r)} aria-label={r.title} id={'item-'+r.id} onFocus={()=>preview?.(r)} onPointerEnter={()=>preview?.(r)}>
   {safeImage(r.image)&&<img loading="lazy" src={r.image}
     srcSet={candidates} sizes={candidates?'auto, (max-width:719px) 100vw, 43vw':undefined} alt=""/>}
   <div className="tile-copy"><strong>{r.title}</strong>{r.summary&&<p>{r.summary}</p>}{r.kind==='person'&&<p>{r.body}</p>}<Tags value={r.tags}/></div>
   <span className="tile-arrow" aria-hidden="true">↗</span>
 </a>;
}
function Gallery({rows,style='',preview}:{rows:Entry[],style?:string;preview?:(row:Entry)=>void}){
 if(!rows.length)return <p>공개된 게시물이 없습니다.</p>;
 return <div className={'gallery '+style}>{rows.map(r=><GalleryCard key={r.id} row={r} preview={preview}/>)}</div>;
}
export function Stories({title,rows}:{title:string;rows:Entry[]}){
 const [hover,setHover]=useState<Entry>();
 const row=hover||rows[0];
 return <Spread title={title} visual={<Preview row={row}/>}>
   <Gallery rows={rows} style="stories" preview={setHover}/>
 </Spread>
}
export function About({entries}:Props){
 const news=publicEntries(entries,'news');
 const [mark,setMark]=useState('');
 return <Spread title="About" chapters={aboutChapters} visual={<DotPrint mark={mark||'/media/logo.webp'}/>}>
   <AboutSections entries={entries} highlight={setMark}/>
   <section className="block" id="news"><h2><a href="/news">News <span aria-hidden="true">↗</span></a></h2><Gallery rows={news.slice(0,2)} style="news"/></section>
   <p className="section-link"><a href="/publication_journal">Publications <span aria-hidden="true">↗</span></a></p>
 </Spread>;
}
function Tabs({items,path}:{items:string[][],path:string}){return <nav className="tabs" aria-label="목록 구분">{items.map(([p,t])=><a key={p} href={p} aria-current={path===p?'page':undefined}>{t}</a>)}</nav>}
const projectTabs=[
 ['/project','All projects'],
 ['/funded-projects','Funded projects','산학·지원 과제'],
 ['/student-projects','Student projects','학생 프로젝트'],
 ['/design-tools','Design tools']
];
export function Projects({entries,path}:Props&{path:string}){
 const kind=path==='/design-tools'?'tool':'project';
 const group=projectTabs.find(([p])=>p===path)?.[2];
 const [row,preview]=useState<Entry|undefined>(()=>projectRows(entries,kind,group)[0]);
 return <Spread title="Projects" tools={<Tabs path={path} items={projectTabs}/>}
   visual={row?<Preview row={row}/>:<DotPrint mark="/media/logo.webp"/>}>
   <ProjectDirectory entries={entries} kind={kind} group={group} preview={preview}/>
 </Spread>;
}
export function Publications({entries,path}:Props&{path:string}){
 const kind=path==='/publication_journal'?'journal':'conference';
 const years=publicEntries(entries,kind).map(row=>row.group).filter(Boolean);
 return <Spread title="Publications" tools={<Tabs path={path} items={ [['/publication_journal','Journal'],['/publication_conference','Conference']] }/>}
   visual={<nav aria-label="발표 연도" className="spread-years">{[...new Set(years)].map(year=><a href={'#year-'+year} key={year}>{year}</a>)}</nav>}>
   <PublicationTable entries={entries} kind={kind}/>
 </Spread>;
}
export function People({entries}:Props){
 const members=publicEntries(entries,'person'),groups=Array.from(new Set(members.map(r=>r.group)));
 const directors=publicEntries(entries,'director');
 const sections=groups.map((g,i)=>({id:'members-'+i,title:/master/i.test(g)?'석사 연구원':/undergraduate/i.test(g)?'학부 연구원':g||'Members'}));
 return <Spread title="People" chapters={[{id:'directors',title:'Directors'},...sections,{id:'alumni',title:'Alumni'}]}>
 <Block id="directors" title="Directors">{directors.map(r=>{
 const education=r.body.split(/학력[ㅤ\s]*/)[1]?.split('전문분야')[0]?.trim();
 const career=r.body.split('주요경력')[1]?.split('연구실적')[0].trim().split(/\r?\n/).filter(line=>line.trim())??[];
 return <section key={r.id} id={'item-'+r.id} className="director">{r.image&&<a href={url(r)}><img src={r.image} alt={r.title}/></a>}<div><h3><a href={url(r)}>{r.title} <span aria-hidden="true">↗</span></a></h3><dl>
  {[['직위(직급)',r.summary],['이메일',r.link.replace('mailto:','')],['학력',education],['전문분야',r.group]].map(([k,v])=>v&&<div key={k}><dt>{k}</dt><dd>{k==='이메일'?<a href={safeLink(r.link)}>{v}</a>:v}</dd></div>)}
  {career.length>0&&<div><dt>주요경력</dt><dd>{career.slice(0,4).join('\n')}
   {career.length>4&&<details className="career-disclosure">
    <summary className="minor"><span className="sr">{r.title} 주요경력 </span><span className="career-more">더보기</span><span className="career-close">닫기</span></summary>
    <div>{career.slice(4).join('\n')}</div>
   </details>}
  </dd></div>}
 </dl></div></section>;
 })}</Block>{groups.map((g,i)=><Block key={g} {...sections[i]}><Gallery rows={members.filter(r=>r.group===g)} style="members"/></Block>)}<Block id="alumni" title="Alumni"><Accordion rows={publicEntries(entries,'alumni')}/></Block></Spread>;
}
function Accordion({rows}:{rows:Entry[]}){return <div className="accordion">{rows.map(r=><details key={r.id}><summary>{r.title}</summary><p className="lines">{r.body}</p></details>)}</div>}
export function Contact({entries}:Props){
 const sections=makeContactSlides(entries);
 const [id,setChapter]=useState('contact-apply');
 return <Spread title="Contact" chapters={sections.map(item=>({id:'contact-'+item.id,title:item.title}))} onChapter={setChapter}
   visual={<DotPrint mark={id==='contact-faq'?'?':id==='contact-directions'?'↗':'@'}/>}>{sections.map(item =>
  <section className="block" key={item.id} aria-labelledby={'contact-'+item.id}>
   <h2 id={'contact-'+item.id}>{item.title}</h2>
   <ContactBody item={item} entries={entries}/>
  </section>
 )}</Spread>;
}
export function Detail({r,mobile=false}:{r:Entry;mobile?:boolean}){
 const people=r.kind==='person'||r.kind==='director',project=['featured','project','tool'].includes(r.kind);
 if(people||project){
  const label=people?(r.kind==='director'?'지도교수':/master/i.test(r.group)?'석사 연구원':'학부 연구원'):(r.kind==='tool'?'디자인 도구':r.group||'연구 프로젝트');
  const item:Slide={...r,label,color:'',image:projectImageSource(r.image),projectTypes:project?[r.kind==='tool'?'tools':'research']:undefined};
  return <FlatDetail item={item} section={people?'People':'Projects'} entries={[]} backHref={parent[r.kind]} onBack={()=>window.location.assign(parent[r.kind])}/>;
 }
 return <article className="wrap spread detail" data-kind={mobile?undefined:r.kind}>
   <header className="spread-lead">
     <a className="back" href={parent[r.kind]}><BackIcon/> {categories[r.kind]}</a>
     {safeImage(r.image)?<img className="detail-image" src={projectImageSource(r.image)} alt={r.title}/>:<DotPrint mark={r.kind==='faq'?'?':'/media/logo.webp'}/>}
   </header>
   <div className="spread-content">
     <h1>{r.title}</h1>{r.demo&&<small className="sample">샘플 게시물</small>}<Tags value={r.tags}/>
     {r.summary&&<p className="lines">{r.summary}</p>}<div className="lines prose">{r.body}</div>
     {r.link&&<a className="minor" href={safeLink(r.link)}>{r.link.startsWith('mailto:')?r.link.slice(7):'관련 링크 열기 ↗'}</a>}
   </div>
 </article>;
}
