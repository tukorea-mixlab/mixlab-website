import type { ReactNode } from 'react';
import { categories,parent,publicEntries,safeImage,safeLink,url,type Entry } from './data';
import BackIcon from './BackIcon';
import Hero from './Hero';
import PublicationTable from './PublicationTable';
import ContactBody from './ContactBody';
import { makeContactSlides } from './contactContent';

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
export function Gallery({rows,style=''}:{rows:Entry[],style?:string}){
 if(!rows.length)return <p>공개된 게시물이 없습니다.</p>;
 return <div className={'gallery '+style}>{rows.map(r=><a className="tile" href={url(r)} key={r.id} aria-label={r.title}>{safeImage(r.image)&&<img loading="lazy" src={r.image} alt=""/>}<div className="tile-copy"><strong>{r.title}</strong>{r.summary&&<p>{r.summary}</p>}{r.kind==='person'&&<p>{r.body}</p>}<Tags value={r.tags}/></div></a>)}</div>;
}
export function About({entries,home=false,mobile=false}:Props&{home?:boolean;mobile?:boolean}){
 const news=publicEntries(entries,'news');
 const LabHeading=mobile?'h1':'h2';
 return <>{home&&!mobile&&<Hero/>}<article className={'wrap '+(home?'home-body':'about-body')}>{home?<LabHeading className="lab-heading"><span className="accent">MIX</span>LAB</LabHeading>:<h1 className="sr">About us</h1>}<AboutSections entries={entries} home={home}/>
 {home&&<><h2>Activities</h2><Block title="FEATURED"><p>{areaDesc}</p><Gallery rows={publicEntries(entries,'featured')} style="featured"/></Block></>}
 <section className="block"><h3><a href="/news">NEWS</a></h3>{!home&&<p>MIXLAB의 소식을 전합니다.</p>}<Gallery rows={home?news:news.slice(-2)} style="news"/></section>
 {!mobile&&<p className="section-link"><a href="/publication_journal">Publications <span aria-hidden="true">↗</span></a></p>}</article></>;
}
function Tabs({items,path}:{items:string[][],path:string}){return <nav className="tabs" aria-label="목록 구분">{items.map(([p,t])=><a key={p} href={p} aria-current={path===p?'page':undefined}>{t}</a>)}</nav>}
export function Projects({entries,path}:Props&{path:string}){
 const tools=path==='/design-tools';
 return <Shell title="Projects"><Tabs path={path} items={ [['/project','LAB PROJECT'],['/design-tools','DESIGN TOOLS']] }/><Block title={tools?'DESIGN TOOLS':'LAB PROJECTS'}><p>{tools?'MIXLAB의 디자인 도구를 소개합니다.':'MIXLAB이 진행한 다양한 프로젝트를 소개합니다.'}</p><Gallery rows={publicEntries(entries,...(tools?['tool']:['project','featured']))} style={tools?'tools':'projects'}/></Block></Shell>;
}
export function Publications({entries,path}:Props&{path:string}){
 const journal=path==='/publication_journal';
 return <Shell title="Publications"><Tabs path={path} items={ [['/publication_journal','JOURNAL'],['/publication_conference','CONFERENCE']] }/><Block title={journal?'JOURNAL PUBLICATIONS':'CONFERENCE PROCEEDINGS'}><PublicationTable entries={entries} kind={journal?'journal':'conference'}/></Block></Shell>;
}
export function People({entries,mobile=false}:Props&{mobile?:boolean}){
 const members=publicEntries(entries,'person'),groups=Array.from(new Set(members.map(r=>r.group)));
 return <Shell title="People">{!mobile&&<p className="section-link people-research"><a href="/ms-student-current">Master’s Research <span aria-hidden="true">↗</span></a></p>}<Block title="DIRECTORS">{publicEntries(entries,'director').map(r=>{
 const education=r.body.split(/학력[ㅤ\s]*/)[1]?.split('전문분야')[0]?.trim();
 const career=r.body.split('주요경력')[1]?.split('연구실적')[0]?.trim();
 return <section key={r.id} className="director">{r.image&&<a href={url(r)}><img src={r.image} alt={r.title}/></a>}<div><h3><a href={url(r)}>{r.title}</a></h3><dl>{[['직위(직급)',r.summary],['이메일',r.link.replace('mailto:','')],['학력',education],['전문분야',r.group],['주요경력',career?.split('\n').slice(0,4).join('\n')]].map(([k,v])=>v&&<div key={k}><dt>{k}</dt><dd>{k==='이메일'?<a href={safeLink(r.link)}>{v}</a>:v}</dd></div>)}</dl><a className="minor" href={url(r)}>더보기</a></div></section>;
 })}</Block>{groups.map(g=><Block key={g} title={g.toUpperCase()||'MEMBERS'}><Gallery rows={members.filter(r=>r.group===g)} style="members"/></Block>)}<Block title="ALUMNI"><Accordion rows={publicEntries(entries,'alumni')}/></Block></Shell>;
}
function Accordion({rows}:{rows:Entry[]}){return <div className="accordion">{rows.map(r=><details key={r.id}><summary>{r.title}</summary><p className="lines">{r.body}</p></details>)}</div>}
function LegacyContact({entries,staticPair}:Props&{staticPair:boolean}){
 const address=publicEntries(entries,'settings').find(row=>row.id==='lab-address');
 const prefix=staticPair?'mobile-contact-':'contact-';
 return <Shell title="Contact">
  <section><h2 id={prefix+'apply'}>Apply</h2><p>MIXLAB과 함께할 열정적인 MIXER를 모집합니다.</p>
   <div className="recruit">{['학부생 인턴 / 프로젝트 연구원','석사 연구원'].map((title,index)=><article key={title}>
    <div><span>{index?'Master Student Researcher':'Undergraduate Student Researcher'}</span><h3>{title}</h3></div>
    <dl>{[['연구 활동','MIX LAB의 프로젝트에 참여하여 스터디와 연구를 진행합니다.'],['지원 시기',index?'모집 공고일':'상시 모집'],['지원 자격',index?'디자인학사 학위자':'디자인공학부생 및 다양한 시너지를 낼 수 있는 타 학부생'],['지원 방식','moonhwanlee@tukorea.ac.kr']].map(([key,value])=>
     <div key={key}><dt>· {key}</dt><dd>{key==='지원 방식'?<a href={'mailto:'+value}>{value}</a>:value}</dd></div>)}
     {!index&&<small>*EH 상주 및 비상주 연구원으로 구분하여 모집</small>}
    </dl></article>)}</div>
  </section>
  <section className="block"><h2 id={prefix+'faq'}>FAQ</h2><p>MIXLAB에 대해 학생들이 자주 궁금해하는 질문을 모아봤습니다.</p><Accordion rows={publicEntries(entries,'faq')}/></section>
  {address&&<section className="block"><h2 id={prefix+'directions'}>찾아오시는 길</h2><p>{address.body}</p>{address.link&&<a className="minor" href={safeLink(address.link)}>Google 지도에서 보기 ↗</a>}</section>}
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
 return <article className="wrap detail" data-kind={mobile?undefined:r.kind}><a className="back" href={parent[r.kind]}>{mobile?'← '+categories[r.kind]:<><BackIcon/> Back</>}</a><h1>{r.title}</h1>{r.demo&&<small className="sample">샘플 게시물</small>}<Tags value={r.tags}/>{r.image&&<img className={'detail-image '+(['director','person'].includes(r.kind)?'portrait':'')} src={r.image} alt={r.title}/>}
 {r.summary&&<p className="lines">{r.summary}</p>}<div className="lines prose">{r.body}</div>{r.link&&<a className="minor" href={safeLink(r.link)}>{r.link.startsWith('mailto:')?r.link.slice(7):'관련 링크 열기 ↗'}</a>}</article>;
}

