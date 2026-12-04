import {useRef, useState, type ReactNode} from 'react';
import { categories,parent,publicEntries,safeImage,safeLink,url,type Entry } from './data';
import {projectImageCandidates,projectImageSource} from './projectImages';
import BackIcon from './BackIcon';
import Hero from './Hero';
import PublicationTable from './PublicationTable';
import ContactBody, { ApplicationEmails } from './ContactBody';
import { makeContactSlides, researchPositions } from './contactContent';
import { MapLinks } from './DirectionsMap';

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
function Block({title,children}:{title:string,children:ReactNode}){return <section className="block"><h3>{title}</h3>{children}</section>}
export function Shell({title,children}:{title:string,children:ReactNode}){return <article className="wrap"><h1 className="page-title">{title}</h1>{children}</article>}
function AboutSections({entries,home}:{entries:Entry[],home:boolean}){
 return <>{[identity,areas].map((list,i)=><Block key={i} title={i?'AREA':'IDENTITY'}><p className="intro">{i?areaDesc:publicEntries(entries,'settings').find(r=>r.id==='lab-intro')?.body}</p><div className={'value-grid '+(i?'areas':'identity')}>{list.map(([label,desc],n)=>{
  const file='/media/'+(i?'area-'+(n+1):'identity-'+(home?n+1:[4,3,1,2][n]))+'.svg';
  return <div className="value" key={label}><span className={'value-icon '+(!home?'blue':'')} style={{maskImage:'url('+file+')',WebkitMaskImage:'url('+file+')'}}/><div className="value-copy"><div className="short-line"/><div><h4>{label}</h4><p>{desc}</p></div></div></div>
 })}</div></Block>)}</>;
}
function Tags({value}:{value:string}){return value?<div className="tags">{value.split(',').map(t=><span key={t}>{t.trim()}</span>)}</div>:null}
function GalleryCard({row:r,featured=false}:{row:Entry;featured?:boolean}){
 const candidates=featured?undefined:projectImageCandidates(r.image);
 return <a className="tile" href={url(r)} aria-label={r.title}>
   {safeImage(r.image)&&<img loading="lazy" src={featured?projectImageSource(r.image):r.image}
     srcSet={candidates} sizes={candidates?'auto, (max-width:719px) 50vw, 340px':undefined} alt=""/>}
   <div className="tile-copy"><strong>{r.title}</strong>{r.summary&&<p>{r.summary}</p>}{r.kind==='person'&&<p>{r.body}</p>}<Tags value={r.tags}/></div>
 </a>;
}
export function Gallery({rows,style=''}:{rows:Entry[],style?:string}){
 if(!rows.length)return <p>공개된 게시물이 없습니다.</p>;
 return <div className={'gallery '+style}>{rows.map(r=><GalleryCard key={r.id} row={r} featured={style==='featured'}/>)}</div>;
}
function FeaturedCarousel({entries}:Props){
 const track=useRef<HTMLDivElement>(null);
 const [index,setIndex]=useState(0);
 const projects=publicEntries(entries,'project');
 const byTitle=new Map(projects.map(row=>[row.title.trim().toLowerCase(),row]));
 const cards=new Map<string,Entry>();
 for(const row of [...publicEntries(entries,'featured'),...projects]){
   const key=row.title.trim().toLowerCase();
   if(!cards.has(key))cards.set(key,{...row,id:byTitle.get(key)?.id ?? row.id});
 }
 const rows=Array.from(cards.values());
 if(rows.length<2)return <Gallery rows={rows} style="featured"/>;
 const last=rows.length-1;
 const current=Math.min(index,last);
 function go(next:number){
   const el=track.current;
   if(el)el.scrollTo({left:(el.scrollWidth-el.clientWidth)*next/last,behavior:'auto'});
 }
 return <div className="featured-carousel" role="region" aria-label="추천 프로젝트" aria-roledescription="캐러셀">
   <div className="featured-track" ref={track} onScroll={e=>{
     const el=e.currentTarget,travel=el.scrollWidth-el.clientWidth;
     if(travel>0)setIndex(Math.max(0,Math.min(last,Math.round(last*el.scrollLeft/travel))));
   }}>
     {rows.map(row=><GalleryCard key={row.id} row={row} featured/>)}
   </div>
   <div className="featured-paging">
     <button type="button" aria-label="이전 프로젝트" disabled={current===0} onClick={()=>go(current-1)}><BackIcon/></button>
     <span aria-live="polite" aria-atomic="true">{current+1} / {rows.length}</span>
     <button type="button" aria-label="다음 프로젝트" disabled={current===last} onClick={()=>go(current+1)}><BackIcon/></button>
   </div>
 </div>;
}
export function About({entries,home=false,mobile=false}:Props&{home?:boolean;mobile?:boolean}){
 const news=publicEntries(entries,'news');
 const LabHeading=mobile?'h1':'h2';
 return <>{home&&!mobile&&<Hero/>}<article className={'wrap '+(home?'home-body':'about-body')}>{home?<LabHeading className="lab-heading"><span className="accent">MIX</span>LAB</LabHeading>:<h1 className="sr">About us</h1>}<AboutSections entries={entries} home={home}/>
 {home&&<><h2>Activities</h2><Block title="FEATURED"><p>{areaDesc}</p>{mobile?<FeaturedCarousel entries={entries}/>:<Gallery rows={publicEntries(entries,'featured')} style="featured"/>}</Block></>}
 <section className="block"><h3><a href="/news">NEWS</a></h3>{!home&&<p>MIXLAB의 소식을 전합니다.</p>}<Gallery rows={home?news:news.slice(-2)} style="news"/></section>
 {!mobile&&<p className="section-link"><a href="/publication_journal">Publications <span aria-hidden="true">↗</span></a></p>}</article></>;
}
function Tabs({items,path}:{items:string[][],path:string}){return <nav className="tabs" aria-label="목록 구분">{items.map(([p,t])=><a key={p} href={p} aria-current={path===p?'page':undefined}>{t}</a>)}</nav>}
export function Projects({entries,path}:Props&{path:string}){
 const tools=path==='/design-tools';
 const rows=tools?publicEntries(entries,'tool'):publicEntries(entries,'project','featured');
 const projectTitles=new Set(rows.filter(row=>row.kind==='project').map(row=>row.title.trim().toLowerCase()));
 const visible=rows.filter(row=>row.kind!=='featured'||!projectTitles.has(row.title.trim().toLowerCase()));
 return <Shell title="Projects"><Tabs path={path} items={ [['/project','LAB PROJECT'],['/design-tools','DESIGN TOOLS']] }/><Block title={tools?'DESIGN TOOLS':'LAB PROJECTS'}><p>{tools?'MIXLAB의 디자인 도구를 소개합니다.':'MIXLAB이 진행한 다양한 프로젝트를 소개합니다.'}</p><Gallery rows={visible} style={tools?'tools':'projects'}/></Block></Shell>;
}
export function Publications({entries,path}:Props&{path:string}){
 const journal=path==='/publication_journal';
 return <Shell title="Publications"><Tabs path={path} items={ [['/publication_journal','JOURNAL'],['/publication_conference','CONFERENCE']] }/><Block title={journal?'JOURNAL PUBLICATIONS':'CONFERENCE PROCEEDINGS'}><PublicationTable entries={entries} kind={journal?'journal':'conference'}/></Block></Shell>;
}
export function People({entries}:Props){
 const members=publicEntries(entries,'person'),groups=Array.from(new Set(members.map(r=>r.group)));
 return <Shell title="People"><Block title="DIRECTORS">{publicEntries(entries,'director').map(r=>{
 const education=r.body.split(/학력[ㅤ\s]*/)[1]?.split('전문분야')[0]?.trim();
 const career=r.body.split('주요경력')[1]?.split('연구실적')[0].trim().split(/\r?\n/).filter(line=>line.trim())??[];
 return <section key={r.id} className="director">{r.image&&<a href={url(r)}><img src={r.image} alt={r.title}/></a>}<div><h3><a href={url(r)}>{r.title}</a></h3><dl>
  {[['직위(직급)',r.summary],['이메일',r.link.replace('mailto:','')],['학력',education],['전문분야',r.group]].map(([k,v])=>v&&<div key={k}><dt>{k}</dt><dd>{k==='이메일'?<a href={safeLink(r.link)}>{v}</a>:v}</dd></div>)}
  {career.length>0&&<div><dt>주요경력</dt><dd>{career.slice(0,4).join('\n')}
   {career.length>4&&<details className="career-disclosure">
    <summary className="minor"><span className="sr">{r.title} 주요경력 </span><span className="career-more">더보기</span><span className="career-close">닫기</span></summary>
    <div>{career.slice(4).join('\n')}</div>
   </details>}
  </dd></div>}
 </dl></div></section>;
 })}</Block>{groups.map(g=><Block key={g} title={g.toUpperCase()||'MEMBERS'}><Gallery rows={members.filter(r=>r.group===g)} style="members"/></Block>)}<Block title="ALUMNI"><Accordion rows={publicEntries(entries,'alumni')}/></Block></Shell>;
}
function Accordion({rows}:{rows:Entry[]}){return <div className="accordion">{rows.map(r=><details key={r.id}><summary>{r.title}</summary><p className="lines">{r.body}</p></details>)}</div>}
function LegacyContact({entries,staticPair}:Props&{staticPair:boolean}){
 const address=publicEntries(entries,'settings').find(row=>row.id==='lab-address');
 const prefix=staticPair?'mobile-contact-':'contact-';
 return <Shell title="Contact">
  <section><h2 id={prefix+'apply'}>Apply</h2><p>MIXLAB과 함께할 열정적인 MIXER를 모집합니다.</p>
   <div className="recruit">{researchPositions.map(position=><article key={position.title}>
    <div><span>{position.english}</span><h3>{position.title}</h3></div>
    <dl>{[['연구 활동','MIX LAB의 프로젝트에 참여하여 스터디와 연구를 진행합니다.'],['지원 시기','상시 모집'],['지원 자격',position.eligibility],['근무 형태',position.work]].map(([key,value])=>
     <div key={key}><dt>· {key}</dt><dd>{value}</dd></div>)}
     <div><dt>· 지원 이메일</dt><dd><ApplicationEmails/></dd></div>
    </dl></article>)}</div>
  </section>
  <section className="block"><h2 id={prefix+'faq'}>FAQ</h2><p>MIXLAB에 대해 학생들이 자주 궁금해하는 질문을 모아봤습니다.</p><Accordion rows={publicEntries(entries,'faq')}/></section>
  {address&&<section className="block"><h2 id={prefix+'directions'}>찾아오시는 길</h2><p>{address.body}</p>
   {address.link&&<a className="minor" href={safeLink(address.link)}>Google 지도에서 보기 ↗</a>}
   <MapLinks address={address.body}/>
  </section>}
 </Shell>;
}
export function Contact({entries,mobile=false,staticPair=false}:Props&{mobile?:boolean;staticPair?:boolean}){
 if(mobile) return <LegacyContact entries={entries} staticPair={staticPair}/>;
 return <Shell title="Contact">{makeContactSlides(entries).map(item =>
  <section className="block" key={item.id} aria-labelledby={'contact-'+item.id}>
   <h2 id={'contact-'+item.id}>{item.title}</h2>
   <ContactBody item={item} entries={entries}/>
  </section>
 )}</Shell>;
}
export function Detail({r,mobile=false}:{r:Entry;mobile?:boolean}){
 return <article className="wrap detail" data-kind={mobile?undefined:r.kind}><a className="back" href={parent[r.kind]}>{mobile?'← '+categories[r.kind]:<><BackIcon/> Back</>}</a><h1>{r.title}</h1>{r.demo&&<small className="sample">샘플 게시물</small>}<Tags value={r.tags}/>{r.image&&<img className={'detail-image '+(['director','person'].includes(r.kind)?'portrait':'')} src={projectImageSource(r.image)} alt={r.title}/>}
 {r.summary&&<p className="lines">{r.summary}</p>}<div className="lines prose">{r.body}</div>{r.link&&<a className="minor" href={safeLink(r.link)}>{r.link.startsWith('mailto:')?r.link.slice(7):'관련 링크 열기 ↗'}</a>}</article>;
}

