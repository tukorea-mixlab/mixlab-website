import {useEffect, useMemo, useRef, useState} from 'react';
import {publicEntries,safeImage,url,type Entry} from './data';
import ProjectDirectory,{projectRows} from './ProjectDirectory';
import {DotPrint} from './IndexSpread';
import {mobilePortrait,usePortrait} from './usePortrait';

export function scrollToProjectIndex(){
  const list=document.getElementById('project-index');
  if(list)list.scrollIntoView({block:getComputedStyle(list).scrollSnapAlign==='end'?'end':'start'});
}

function Arrow({down=false}:{down?:boolean}){
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" className={down?'print-down':''}><path d="M5 19 19 5M5 5h14v14" stroke="currentColor" strokeWidth="1.65"/></svg>;
}
// Short index titles keep the full title available on the picture and detail page.
const projectLabels:Record<string,string>={
  '생성형 AI 활용 페르소나 제작 도구':'AI 페르소나',
  '목적기반 자율주행 차량에서 사용자 맞춤형 경험을 위한 인터페이스 제안':'PBV Interface',
  'Virtual Showroom Study':'Virtual Showroom',
  '디지털 환경에서 독서 몰입감을 높이기 위한 AI 및 시선추적 기반 온라인 서점 서비스':'AI 온라인 서점',
};
function Portrait({projects,people}:{projects:Entry[];people:Entry[]}){
  const [isPeople,switchList]=useState(!projects.length);
  const rows=isPeople?people:projects;
  const [active,select]=useState(-1);
  const touchStart=useRef({x:0,y:0});
  const sliding=useRef(false);
  const resetTimer=useRef<number>(0);
  const keepPreview=()=>window.clearTimeout(resetTimer.current);
  useEffect(()=>keepPreview,[]);
  const row=rows[active];
  const {canvas,photo}=usePortrait(row);
  const role=row?.kind==='director'?'지도교수':row?.group.toLowerCase().startsWith('master')?'석사 연구원':'학부 연구원';
  const collective=()=>select(-1);
  function leavePreview(){
    keepPreview();
    resetTimer.current=window.setTimeout(collective,300);
  }
  function changeList(next:boolean){
    if(next===isPeople)return;
    switchList(next);
    select(active<0?-1:0);
  }
  function preview(index:number){
    select(index);
    const stage=canvas.current;
    if(!stage||!matchMedia(mobilePortrait).matches)return;
    requestAnimationFrame(()=>{
      const top=stage.getBoundingClientRect().top;
      const header=document.querySelector('.ed-header')?.getBoundingClientRect().bottom??0;
      if(top<header)window.scrollBy({top:top-header-8});
    });
  }
  return <section className="portrait" aria-label="프로젝트와 연구실 구성원" onKeyDown={e=>{if(e.key==='Escape')collective()}}>
    <div className="print-hero">
      <div className="print-intro">
        <h1 lang="en"><span>M</span>ake<br/><span>I</span>ntelligent<br/>e<span>X</span>perience</h1>
        {isPeople?<a href="/people">People <Arrow/></a>:<a href="#work">Projects <Arrow down/></a>}
      </div>
      <figure className="print-object" onPointerEnter={keepPreview} onPointerLeave={e=>{if(e.pointerType==='mouse')leavePreview()}}>
        <a href={url(row||rows[0])} className="print-stage" data-portrait={!!row}
          aria-label={row?row.title+(isPeople?' 프로필':' 상세 보기'):rows[0].title+' 이미지로 입자 모으기'}
          draggable={false}
          onPointerDown={event=>{touchStart.current={x:event.clientX,y:event.clientY};sliding.current=false}}
          onPointerUp={event=>{
            if(event.pointerType!=='touch')return;
            const dx=event.clientX-touchStart.current.x;
            if(Math.abs(dx)<35||Math.abs(dx)<Math.abs(event.clientY-touchStart.current.y)*1.3)return;
            sliding.current=true;
            const next=dx<0?active+1:Math.max(active,0)-1;
            select((next+rows.length)%rows.length);
          }}
          onClick={event=>{
            if(sliding.current&&event.detail){event.preventDefault();return}
            if(!row){event.preventDefault();select(0)}
          }}>
          <canvas ref={canvas} aria-hidden="true"/>
          <img className="print-photo" ref={photo} alt="" draggable={false}
            onPointerEnter={keepPreview}
            onPointerLeave={e=>{if(e.pointerType==='mouse'&&e.relatedTarget===e.currentTarget.parentElement)leavePreview()}}/>
        </a>
        <figcaption aria-live="polite">
          {row?<a href={url(row)}><strong>{row.title}</strong>{isPeople&&<span>{role}</span>}<Arrow/></a>:
            <button type="button" onClick={()=>select(0)}><span className="print-dots" aria-hidden="true"/>입자나 {isPeople?'이름을':'프로젝트를'} 눌러 보세요</button>}
        </figcaption>
      </figure>
      <a className="print-jump" href="#project-index" onClick={event=>{
        if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
        event.preventDefault();
        if(isPeople&&projects.length)changeList(false);
        if(location.hash!==event.currentTarget.hash)history.pushState(null,'',event.currentTarget.hash);
        // Measure after switching from People, which has a different row count.
        requestAnimationFrame(scrollToProjectIndex);
      }}>
        {projects.length?'Projects':'People'} <Arrow down/>
      </a>
    </div>
    <div id="project-index" onPointerEnter={keepPreview} className={'print-index'+(isPeople?'':' print-projects')}>
      <div className="print-index-label" role="group" aria-label="입자 모아보기">
        {!!projects.length&&<button type="button" data-collection="project" aria-pressed={!isPeople} onClick={()=>changeList(false)}>Projects<sup>{projects.length}</sup></button>}
        {!!people.length&&<button type="button" data-collection="people" aria-pressed={isPeople} onClick={()=>changeList(true)}>People<sup>{people.length}</sup></button>}
      </div>
      <div className="print-list">
        <button className="print-all" type="button" aria-pressed={active===-1} onClick={()=>preview(-1)}>All</button>
        {rows.map((r,i)=><button type="button" key={r.id} data-index={i} aria-label={r.title}
          className={rows[i-1]?.kind!==r.kind||rows[i-1]?.group!==r.group&&r.kind==='person'?'print-break':''}
          aria-pressed={i===active}
          onClick={()=>preview(i)}>{isPeople?r.title:projectLabels[r.title]||r.title.split(':')[0]}</button>)}
      </div>
    </div>
  </section>
}
export default function PortraitHome({entries}:{entries:Entry[]}){
  const people=useMemo(()=>[...publicEntries(entries,'director'),...publicEntries(entries,'person')].filter(r=>safeImage(r.image)),[entries]);
  const projects=useMemo(()=>projectRows(entries,'project').filter(r=>safeImage(r.image)),[entries]);
  const news=publicEntries(entries,'news').slice(0,2);
  return <article className="print-home">
    {(projects.length>0||people.length>0)&&<Portrait projects={projects} people={people}/>}
    <section className="print-work" id="work">
      <header><h2>Projects</h2><a href="/project">전체 프로젝트 <Arrow/></a></header>
      <ProjectDirectory entries={entries} compact/>
    </section>
    <section className="print-news"><div><h2>Lab news</h2><a href="/news">전체 소식 <Arrow/></a></div>
      <div>{news.map(row=><a key={row.id} href={url(row)}>{row.title}<Arrow/></a>)}</div>
    </section>
    <nav className="print-links" aria-label="연구실 안내">
      <a href="/aboutus"><DotPrint mark="/media/logo.webp" letter="M"/>연구 분야 <Arrow/></a>
      <a href="/publication_journal"><DotPrint mark="/media/logo.webp" letter="I"/>연구 실적 <Arrow/></a>
      <a href="/qna"><DotPrint mark="/media/logo.webp" letter="X"/>지원 및 문의 <Arrow/></a>
    </nav>
  </article>
}
