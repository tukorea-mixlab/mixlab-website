import {useEffect,useRef} from 'react';
import {safeImage,type Entry} from './data';
import {createField} from './particleField';
import {projectImageSource} from './projectImages';

export const mobilePortrait='(max-width:700px), (pointer:coarse)';

export function usePortrait(row?:Entry){
  const canvas=useRef<HTMLCanvasElement>(null);
  const photo=useRef<HTMLImageElement>(null);
  const change=useRef<(next?:Entry)=>void>(()=>{});
  useEffect(()=>{
    const surface=canvas.current!,still=photo.current!,stage=surface.parentElement!,figure=stage.parentElement!;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const pointer={x:0,y:0,amount:0};
    let frame=0,last=0,time=0,x=0,y=0,strength=0;
    let showing:HTMLImageElement|null=null,wanted:HTMLImageElement|null=null,phase=0,visible=true;
    let previous:HTMLImageElement|null=null,transfer=1,ready=false;
    let field:ReturnType<typeof createField>;
    const logo=new Image();
    logo.onload=resize;
    logo.src='/media/logo.webp';
    function request(){
      if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(draw);
    }
    function fit(image:HTMLImageElement){
      // Keep the actual image, the hit area and the shader sample in the same frame.
      const ratio=image.dataset.cover?16/9:image.naturalWidth/image.naturalHeight;
      const aspect=stage.clientWidth/stage.clientHeight;
      const width=Math.min(1,ratio/aspect),height=Math.min(1,aspect/ratio);
      return {width,height};
    }
    function upload(image:HTMLImageElement){
      const {width,height}=fit(image);
      field?.setPhoto(image,width,height);
    }
    function setPicture(image:HTMLImageElement){
      const {width,height}=fit(image);
      figure.style.setProperty('--photo-w',width*100+'%');
      figure.style.setProperty('--photo-h',height*100+'%');
      if(still.src!==image.src)still.src=image.src;
    }
    function resize(){
      const w=stage.clientWidth,h=stage.clientHeight;
      if(!w||!h||!logo.naturalWidth)return;
      const ratio=Math.min(devicePixelRatio,2,1900/Math.max(w,h));
      surface.width=Math.round(w*ratio);
      surface.height=Math.round(h*ratio);
      field?.dispose();
      field=createField(surface,logo);
      if(previous)upload(previous);
      if(showing){
        upload(showing);
        setPicture(previous&&transfer<.5?previous:showing);
      }
      request();
    }
    function draw(now:number){
      frame=0;
      if(!visible||document.hidden)return;
      const dt=Math.min(.05,(now-last)/1000);
      last=now;
      const moving=!reduced.matches&&!!field;
      // Only All / leaving the preview reverses the original M animation.
      if(!wanted&&!previous){
        phase=moving?Math.max(0,phase-dt/.68):0;
        if(!phase)showing=null;
      }else if(showing){
        phase=moving?Math.min(1,phase+dt/(showing===wanted?1.08:.32)):1;
      }
      if(!previous&&wanted&&ready&&showing!==wanted&&(!showing||phase===1)){
        if(showing&&showing.src!==wanted.src&&!reduced.matches){
          previous=showing;
          transfer=0;
        }else setPicture(wanted);
        showing=wanted;
        upload(showing);
        if(!moving)phase=1;
      }
      let fade=phase===1?1:Math.max(0,(phase-.79)/.21);
      if(previous&&showing){
        // Finish a running transfer faster on repeated taps, then take the latest choice.
        const next=moving?Math.min(1,transfer+dt/(wanted===showing ? .82 : .24)):1;
        if(transfer<.5&&next>=.5)setPicture(showing);
        transfer=next;
        fade=Math.max(0,1-Math.min(transfer,1-transfer)/.19);
        if(transfer===1)previous=null;
      }
      still.style.opacity=String(fade*fade*(3-2*fade));
      surface.style.opacity=String(1-fade*fade);
      figure.toggleAttribute('data-framed',phase===1&&transfer===1&&showing===wanted);
      if(phase===1&&transfer===1){
        if(showing!==wanted&&(!wanted||ready))request();
        return;
      }
      const follow=1-Math.exp(-dt*9);
      strength+=((moving?pointer.amount:0)-strength)*follow;
      x+=((pointer.amount?pointer.x:0)-x)*follow;
      y+=((pointer.amount?pointer.y:0)-y)*follow;
      if(moving)time+=dt;
      field?.draw(time,phase,x,y,strength,moving?Math.min(1,scrollY/innerHeight):0,transfer);
      if(moving&&(field?.continuous||phase>0||showing))request();
    }
    function move(event:PointerEvent){
      const b=stage.getBoundingClientRect(),side=Math.min(b.width,b.height);
      pointer.x=(event.clientX-b.left-b.width*.5)*2/side;
      pointer.y=(b.top+b.height*.5-event.clientY)*2/side;
      pointer.amount=1;
    }
    function leave(){pointer.amount=0}
    function lost(e:Event){
      e.preventDefault();
      field=undefined;
      stage.classList.add('print-offline');
      request();
    }
    function restored(){stage.classList.remove('print-offline');resize()}
    const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()});
    const size=new ResizeObserver(resize);
    observer.observe(surface);
    size.observe(stage);
    change.current=next=>{
      if(wanted)wanted.onload=wanted.onerror=null;
      wanted=null;
      ready=false;
      const src=safeImage(next?.image||'');
      if(src){
        const image=new Image();
        if(next?.kind==='project'||next?.kind==='featured')image.dataset.cover='true';
        wanted=image;
        image.onload=async()=>{
          try{await image.decode()}catch{if(!image.naturalWidth)return}
          if(wanted===image){ready=true;request()}
        };
        image.onerror=()=>{
          if(image.getAttribute('src')!==src)image.src=src;
          else {wanted=null;request()}
        };
        image.src=projectImageSource(src);
      }
      request();
    };
    stage.addEventListener('pointermove',move);
    stage.addEventListener('pointerleave',leave);
    surface.addEventListener('webglcontextlost',lost);
    surface.addEventListener('webglcontextrestored',restored);
    document.addEventListener('visibilitychange',request);
    reduced.addEventListener('change',request);
    return ()=>{
      size.disconnect();observer.disconnect();cancelAnimationFrame(frame);field?.dispose();
      stage.removeEventListener('pointermove',move);
      stage.removeEventListener('pointerleave',leave);
      surface.removeEventListener('webglcontextlost',lost);
      surface.removeEventListener('webglcontextrestored',restored);
      document.removeEventListener('visibilitychange',request);
      reduced.removeEventListener('change',request);
      logo.onload=null;
      if(wanted)wanted.onload=wanted.onerror=null;
    };
  },[]);
  useEffect(()=>change.current(row),[row]);
  return {canvas,photo};
}
