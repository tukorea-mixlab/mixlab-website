import {useEffect,useRef,useState,type ReactNode} from 'react';
import {safeImage,url,type Entry} from './data';
import {projectImageCandidates} from './projectImages';

export type Chapter={id:string;title:string;href?:string};

export function Spread({title,children,tools,visual,chapters=[],onChapter}:{
  title:string;children:ReactNode;tools?:ReactNode;visual?:ReactNode;chapters?:Chapter[];onChapter?:(id:string)=>void;
}){
  const [current,setCurrent]=useState(chapters[0]?.id);
  const ids=chapters.filter(c=>!c.href).map(c=>c.id).join(' ');
  useEffect(()=>{
    if(!ids)return;
    const sections=ids.split(' ').map(id=>document.getElementById(id)).filter((el):el is HTMLElement=>!!el);
    const read=()=>{
      const line=Math.max(120,innerHeight*.29);
      const end=innerHeight+scrollY>=document.documentElement.scrollHeight-2;
      const active=sections.filter(s=>end||s.getBoundingClientRect().top<=line).pop()||sections[0];
      if(active){setCurrent(active.id);onChapter?.(active.id)}
    };
    read();
    window.addEventListener('scroll',read,{passive:true});
    window.addEventListener('resize',read);
    return ()=>{window.removeEventListener('scroll',read);window.removeEventListener('resize',read)};
  },[ids,onChapter]);
  return <article className="wrap spread">
    <header className="spread-lead">
      <h1 className="page-title">{title}</h1>
      {chapters.length>0&&<nav className="spread-nav" aria-label={title+' 목차'}>
        {chapters.map(c=><a key={c.id} href={c.href||'#'+c.id} aria-current={c.id===current?'location':undefined}>
          {c.title}{c.href&&<span aria-hidden="true"> ↗</span>}
        </a>)}
      </nav>}
      {tools}
      {visual}
    </header>
    <div className="spread-content">{children}</div>
  </article>
}

export function Preview({row}:{row?:Entry}){
  if(!row||!safeImage(row.image))return null;
  const person=row.kind==='director'||row.kind==='person';
  return <a className={'spread-plate'+(person?' is-profile':'')} href={url(row)} aria-label={row.title+' 상세 보기'}>
    <img key={row.image} src={row.image} srcSet={projectImageCandidates(row.image)} sizes="36vw" alt=""/>
  </a>;
}

// A dot screen drawn from the real MIX logo, research icons or a type glyph.
// Interpolate dot sizes in place when the reader points at another topic.
export function DotPrint({mark,letter='M'}:{mark:string;letter?:'M'|'I'|'X'}){
  const surface=useRef<HTMLCanvasElement>(null);
  const [cells,setCells]=useState(53);
  const radii=useRef(new Float32Array(53*53));
  useEffect(()=>{
    const observer=new ResizeObserver(([box])=>setCells(box.contentRect.width<100?17:53));
    observer.observe(surface.current!);
    return ()=>observer.disconnect();
  },[]);
  useEffect(()=>{
    const canvas=surface.current!,ctx=canvas.getContext('2d');
    if(!ctx)return;
    const source=document.createElement('canvas');
    source.width=source.height=cells;
    const ink=source.getContext('2d');
    if(!ink)return;
    const img=new Image();
    let frame=0;
    function print(){
      const mask=ink!.getImageData(0,0,cells,cells).data;
      const from=radii.current.slice(0,cells*cells),step=canvas.width/cells;
      const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:420;
      const start=performance.now();
      const draw=(now:number)=>{
        const t=duration?Math.min(1,Math.max(0,(now-start)/duration)):1;
        ctx!.clearRect(0,0,canvas.width,canvas.height);
        ctx!.fillStyle='#526cff';
        ctx!.beginPath();
        for(let i=0;i<from.length;i++){
          const x=i%cells,y=Math.floor(i/cells);
          const p=Math.max(0,Math.min(1,t*1.35-.35*x/(cells-1)));
          const target=mask[i*4+3]/255*(.385+.094*Math.sin(.11*x+.17*y));
          radii.current[i]=from[i]+(target-from[i])*p*p*(3-2*p);
          const r=step*radii.current[i];
          if(r<.15)continue;
          ctx!.moveTo((x+.5)*step+r,(y+.5)*step);
          ctx!.arc((x+.5)*step,(y+.5)*step,r,0,Math.PI*2);
        }
        ctx!.fill();
        if(t<1)frame=requestAnimationFrame(draw);
      };
      frame=requestAnimationFrame(draw);
    }
    if(mark.startsWith('/media/')){
      img.onload=()=>{
        if(mark.endsWith('/logo.webp')){
          const [left,width]={M:[21,138],I:[183,44],X:[251,128]}[letter];
          const w=(cells-2)*width/138;
          ink.drawImage(img,left,17,width,126,(cells-w)/2,cells*.06,w,cells*.88);
        }
        else ink.drawImage(img,0,0,cells,cells);
        print();
      };
      img.src=mark;
    }else{
      ink.font='bold 52px Arial';
      const metrics=ink.measureText(mark);
      const height=metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent;
      const s=(cells-2)/Math.max(height,metrics.width);
      ink.translate((cells-metrics.width*s)/2,(cells-height*s)/2);
      ink.scale(s,s);
      ink.fillText(mark,0,metrics.actualBoundingBoxAscent);
      print();
    }
    return ()=>{img.onload=null;cancelAnimationFrame(frame)};
  },[mark,cells,letter]);
  const size=cells===17?102:848;
  return <canvas ref={surface} width={size} height={size} aria-hidden="true" className="dot-print"/>;
}
