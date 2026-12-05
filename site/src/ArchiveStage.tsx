import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { archiveGraphicScale,frameAccentStrength,frameStock } from './archiveContent';
import { createArchiveFocus } from './ArchiveFocus';
import { conveyorTrack, createHolder, createSlide, disposeArchiveModels, disposeSlide, guideProfile, setConveyorPosition, setSlideActive, setSlideLift, whenSlideReady } from './ArchiveModel';

type ArchiveItem = { id: string; title: string; image: string; color: string; label: string };
type IntroClock={current:number};
type IntroOrigin={x:number;y:number;width:number;height:number};
type StageProps = {
  items: ArchiveItem[];
  index: number;
  phase: 'enter' | 'browse' | 'extract' | 'filter-out' | 'filter-in';
  direction: number;
  introWidth?: number;
  introOrigin?: IntroOrigin;
  circular?: boolean;
  introTitle?: string;
  canOpen?: boolean;
  openableId?: string;
  suspended?: boolean;
  onMove: (delta: number) => void;
  onOpen: () => void;
  onReady: () => void;
  onExtractEnd: () => void;
  onFilterPhaseEnd: () => void;
};

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const mod = THREE.MathUtils.euclideanModulo;
const smooth = (t: number) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };

// Only a moving stage needs another frame. Events and completed assets wake a settled stage.
function stageFrames(draw:(now:number,dt:number)=>boolean, suspended:()=>boolean, resetPointer:()=>void) {
  let pending=0,last=0,closed=false;
  function wake(){
    if(closed)return;
    if(document.hidden||suspended()){
      cancelAnimationFrame(pending);pending=0;last=0;
      resetPointer();
    }else if(!pending)pending=requestAnimationFrame(frame);
  }
  function frame(now:number){
    pending=0;
    const dt=last?Math.min(.1,(now-last)/1000):1/60;
    last=now;
    if(draw(now,dt))wake();
    else last=0;
  }
  document.addEventListener('visibilitychange',wake);
  return {wake,dispose(){
    closed=true;
    cancelAnimationFrame(pending);
    document.removeEventListener('visibilitychange',wake);
  }};
}

function useStageWake(props:StageProps){
  const wake=useRef<(()=>void)|null>(null);
  useLayoutEffect(()=>{wake.current?.()},[props.items,props.index,props.phase,props.direction,props.canOpen,props.openableId,props.introOrigin,props.introWidth,props.suspended]);
  return wake;
}

function paperShadow() {
  const tile = document.createElement('canvas');
  tile.width = 256;
  tile.height = 256;
  const ctx = tile.getContext('2d')!;
  const gradient = ctx.createRadialGradient(128, 128, 4, 128, 128, 127);
  gradient.addColorStop(0, 'rgba(37,50,57,.70)');
  gradient.addColorStop(.48, 'rgba(37,50,57,.43)');
  gradient.addColorStop(1, 'rgba(37,50,57,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const stamp = new THREE.CanvasTexture(tile);
  stamp.colorSpace = THREE.SRGBColorSpace;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(6.3, 5.6), new THREE.MeshBasicMaterial({
    map: stamp, transparent: true, depthWrite: false, toneMapped: false
  }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -.827;
  return { shadow, stamp };
}

const CARD_WIDTH=4.48;
const CARD_HEIGHT=2.688;
const CARD_Y=1.522;
const PITCH=2.43;
const RAIL_FRONT=3.05,RAIL_REAR=-18.15;
const RAIL_CENTER=(RAIL_FRONT+RAIL_REAR)/2;
const guideFinish=['#768185','#aab4b9','#d2dadd','#b6c0c5','#849095','#aab4b9',
  '#788386','#505b62','#788386','#aab4b9','#bbc4c8','#849095'];
const INTRO_SECONDS=1.2;
const EXTRACT_SECONDS=.60;

// An idle stage has no animation clock. Advance only when it can actually draw,
// so shader compilation or a slow frame cannot skip the entire interaction.
function createStageMotionClock(initialPhase:StageProps['phase']){
  let last=initialPhase,elapsed=0,announced=false;
  return {step(phase:StageProps['phase'],dt:number){
    if(phase!==last){last=phase;elapsed=0;announced=false}
    const filtering=phase==='filter-out'||phase==='filter-in';
    const duration=phase==='extract' ? EXTRACT_SECONDS : phase==='filter-out' ? .48 : .56;
    elapsed+=Math.min(dt,.05);
    const progress=filtering?THREE.MathUtils.smootherstep(elapsed,0,duration):smooth(elapsed/duration);
    const finished=(filtering||phase==='extract')&&progress===1&&!announced;
    if(finished)announced=true;
    return {lift:filtering?(phase==='filter-out'?progress:1-progress):0,
      extract:phase==='extract'?progress:0,finished};
  }};
}

function createRailMotion(initial:number){
  let position=initial,from=initial,destination=initial,elapsed=0,duration=0;
  return {step(goal:number,dt:number,dragging:boolean):[number,boolean]{
    if(dragging){
      position=destination=goal;duration=0;
    }else{
      if(goal!==destination){
        from=position;destination=goal;elapsed=0;
        duration=clamp(.42*Math.sqrt(Math.abs(destination-from)),.16,.66);
      }
      elapsed+=Math.min(dt,.05);
      position=elapsed>=duration?destination:lerp(from,destination,smooth(elapsed/duration));
    }
    return [position,position!==goal];
  }};
}
const sweepBackground='radial-gradient(ellipse at center,#d5e0e4,#c6d6dd)';
const frameUrl=(stock:string)=>'/media/railphoto/'+stock+'.webp';

function physicalCount(n:number,circular:boolean){return circular&&n?Math.ceil(8/n)*n:n}
function openableSlot(state:StageProps,slot:number){
  if(slot<0)return false;
  return state.openableId ? state.items[slot%state.items.length]?.id===state.openableId : state.canOpen!==false;
}
const focusCoverage=(depth:number)=>clamp(1-Math.abs(depth),0,1);
const browseSpan=(aspect:number)=>Math.max(clamp(6.38/aspect,3.52,4.16),4.25/aspect);
// Leave enough clearance for the nearest plate at the oblique browsing angle.
const filterTravel=(aspect:number)=>browseSpan(aspect)+3;
function requestMove(state:StageProps,delta:number){
  if(state.items.length>1&&(state.circular||state.index+delta>=0&&state.index+delta<state.items.length))state.onMove(delta);
}
function poseCamera(camera:THREE.PerspectiveCamera,w:number,h:number,introWidth:number|undefined,origin:IntroOrigin|undefined,orbit:number,extract:number,activeZ:number){
  const aspect=w/h;
  const frontWidth=origin?.width||introWidth||Math.min(w*.72,h*.60*5/3);
  const frontSpan=CARD_WIDTH*h/frontWidth;
  const macroSpan=browseSpan(aspect);
  // Interpolate projected size so the first part of the move visibly enlarges the source card.
  const span=1/lerp(1/frontSpan,1/macroSpan,orbit)*(1-.34*extract);
  const distance=span/(2*Math.tan(THREE.MathUtils.degToRad(camera.fov/2)));
  const az=-.67*orbit+.048*extract,elev=.61*orbit-.09*extract;
  const x=(aspect<.78?-.12:-.39)*orbit*(1-extract);
  const y=CARD_Y+.31*orbit+2.25*extract;
  const z=(aspect<.78?-.12:-.35)*orbit+activeZ*extract;
  camera.position.set(x+Math.sin(az)*Math.cos(elev)*distance,y+Math.sin(elev)*distance,z+Math.cos(az)*Math.cos(elev)*distance);
  const sourceX=(origin?.x??w/2)-w/2,sourceY=(origin?.y??h/2)-h/2;
  const endX=-w*(aspect<.78?.035:.092)*(1-extract);
  camera.setViewOffset(w,h,-lerp(sourceX,endX,orbit),-sourceY*(1-orbit),w,h);
  camera.near=Math.max(.6,distance*.38);
  camera.far=distance+65;
  camera.updateProjectionMatrix();camera.lookAt(x,y,z);camera.updateMatrixWorld();
}

function slideDepth(i:number,position:number,count:number,orbit:number,circular:boolean){
  const slot=circular?mod(i-position+1.65,count)-1.65:i-position;
  // The first foreground carriage enters from outside the lens along its own rail.
  const approach=slot<0?22*(1-smooth((orbit-.35)/.65)):0;
  return {slot,z:-slot*PITCH+approach};
}

function updateSpring(lifts:Float32Array,velocities:Float32Array,i:number,goal:number,dt:number){
  const speed=12,damping=.76,omega=speed*Math.sqrt(1-damping*damping);
  const offset=lifts[i]-goal,v=velocities[i],decay=Math.exp(-speed*damping*dt);
  const c=Math.cos(omega*dt),s=Math.sin(omega*dt);
  lifts[i]=goal+decay*(offset*c+(v+speed*damping*offset)*s/omega);
  velocities[i]=decay*(v*c-(speed*damping*v+speed*speed*offset)*s/omega);
}

// The HTML menu face and image fallback use the same projective transform as the WebGL plate.
const localPlate=new THREE.Matrix4().makeScale(.01,-.01,.01);
const clipPlate=new THREE.Matrix4(),viewport=new THREE.Matrix4();
function plateTransform(camera:THREE.PerspectiveCamera,w:number,h:number,z:number){
  localPlate.setPosition(-CARD_WIDTH/2,CARD_Y+CARD_HEIGHT/2,z);
  clipPlate.multiplyMatrices(camera.matrixWorldInverse,localPlate).premultiply(camera.projectionMatrix);
  viewport.set(w/2,0,0,w/2, 0,-h/2,0,h/2, 0,0,1,0, 0,0,0,1);
  clipPlate.premultiply(viewport);
  return 'matrix3d('+clipPlate.elements.map(v=>v/clipPlate.elements[15]).join(',')+')';
}
function FrontCover({title,width,origin,started}:{title?:string;width?:number;origin?:IntroOrigin;started:IntroClock}){
  const face=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(!started.current)started.current=performance.now();
    const node=face.current,parent=node?.parentElement;
    if(!node||!parent)return;
    const w=parent.clientWidth,h=parent.clientHeight,camera=new THREE.PerspectiveCamera(13,1,.6,130);
    if(!w||!h)return;
    const frames=Array.from({length:33},(_,i)=>{
      const t=i/32,orbit=smooth(t);
      poseCamera(camera,w,h,width,origin,orbit,0,0);
      return {offset:t,transform:plateTransform(camera,w,h,.106*orbit)};
    });
    // Compositor motion continues while the first render compiles and photographic textures decode.
    const move=node.animate(frames,{duration:INTRO_SECONDS*1000,fill:'both'});
    move.currentTime=Math.max(0,performance.now()-started.current);
    return ()=>move.cancel();
  },[title,width,origin,started]);
  return <div data-front-cover="" aria-hidden="true" style={{position:'absolute',inset:0,background:sweepBackground,pointerEvents:'none',zIndex:1}}>
    {title&&<div ref={face} style={{position:'absolute',width:448,height:268.8,left:0,top:0,transformOrigin:'0 0',willChange:'transform'}}><div className="front-face">
      <span className="slide-window"><span className="slide-name">{title}</span></span><span className="front-skin" aria-hidden="true"/>
    </div></div>}
  </div>;
}

function showCover(cover:HTMLElement|null,amount:number){
  if(!cover)return;
  cover.style.opacity=String(Math.max(0,amount));
  cover.style.visibility=amount<=0?'hidden':'visible';
}

function StillStage(props: StageProps & {started:IntroClock}) {
  const host=useRef<HTMLDivElement>(null);
  const live=useRef(props);live.current=props;
  const wake=useStageWake(props);
  const press=useRef<{x:number;y:number;id:number;moved:boolean}|null>(null);
  const hover=useRef(-1),drag=useRef(0);
  const focusNeighbor=useRef<((offset:number)=>void)|null>(null);
  const atFocus=useRef(false);
  const circular=props.circular===true && props.items.length>1;
  const count=physicalCount(props.items.length,circular);
  const contentKey=JSON.stringify(props.items.map(i=>[i.id,i.image,i.color,i.label]));
  useEffect(()=>{
    const root=host.current;if(!root||!count)return;
    const camera=new THREE.PerspectiveCamera(13,1,.6,130);
    const cards=Array.from(root.querySelectorAll<HTMLDivElement>('[data-dom-slot]'));
    const rails=Array.from(root.querySelectorAll<SVGPolygonElement>('[data-rail]'),polygon=>{
      const face=Number(polygon.dataset.rail),side=Number(polygon.dataset.side);
      const belt=face===-1,cap=face===-2;
      const section=cap?guideProfile:belt?
        [[-conveyorTrack.width/2,conveyorTrack.topY],[conveyorTrack.width/2,conveyorTrack.topY]]:
        [guideProfile[face],guideProfile[face+1]];
      const setback=belt ? .20 : 0,front=RAIL_FRONT-setback,rear=RAIL_REAR+setback;
      const vertices=cap?section.map(p=>[...p,front]):
        [[...section[0],front],[...section[0],rear],[...section[1],rear],[...section[1],front]];
      return {polygon,points:vertices.map(([x,y,z])=>[side*(conveyorTrack.x+x),y,z])};
    });
    const belts=Array.from(root.querySelectorAll<SVGPathElement>('[data-belt]'));
    const optical=root.closest<HTMLElement>('.optical');
    const cover=root.querySelector<HTMLElement>('[data-front-cover]');
    const accents=cards.map(card=>card.querySelector<HTMLImageElement>('[data-accent]')!);
    const panels=cards.map(card=>card.querySelector<HTMLElement>('[data-panel]')!);
    const upperReflections=panels.map(panel=>panel.querySelector<HTMLElement>('.rail-reflection-top')!);
    const lowerReflections=panels.map(panel=>panel.querySelector<HTMLElement>('.rail-reflection-bottom')!);
    const lifts=new Float32Array(count),velocities=new Float32Array(count);
    let dead=false,prepared=false;
    let selected=live.current.index,target=selected,lastPhase=live.current.phase;
    const rail=createRailMotion(selected);
    const clock=createStageMotionClock(live.current.phase);
    let phaseStart=props.started.current||performance.now(),firstPaint=0,announced=false,lastExtract=-1;
    let guidePose='',beltPose='';
    const frames=stageFrames(tick,()=>!!live.current.suspended,()=>{
      const id=press.current?.id;
      press.current=null;hover.current=-1;drag.current=0;
      if(id!==undefined&&root.hasPointerCapture(id))root.releasePointerCapture(id);
    });
    wake.current=frames.wake;
    focusNeighbor.current=offset=>{
      target+=offset;selected=mod(target,live.current.items.length);hover.current=-1;atFocus.current=false;
      requestMove(live.current,offset);frames.wake();
    };
    const photo=live.current.items[selected];
    const sources=[frameUrl(frameStock(photo,true)),frameUrl(frameStock(photo,false)),photo.image].filter(Boolean);
    Promise.all(sources.map(src=>{const img=new Image();img.src=src;return img.decode().catch(()=>{})})).then(()=>{
      if(!dead){prepared=true;frames.wake()}
    });
    const point=new THREE.Vector3();
    function project(x:number,y:number,z:number,w:number,h:number){
      point.set(x,y,z).project(camera);
      return {x:(point.x+1)*w/2,y:(1-point.y)*h/2};
    }
    function tick(now:number,dt:number){
      if(!prepared||live.current.suspended)return false;
      const state=live.current,w=root!.clientWidth,h=root!.clientHeight;
      if(!w||!h)return false;
      if(state.phase!==lastPhase){lastPhase=state.phase;phaseStart=now}
      if(state.index!==selected){
        const d=mod(state.index-selected,state.items.length);
        target=circular?target+(state.direction<0?d-state.items.length:d):state.index;selected=state.index;hover.current=-1;
      }
      const elapsed=(now-phaseStart)/1000;
      const intro=state.phase==='enter';
      const orbit=intro?smooth(elapsed/INTRO_SECONDS):1;
      const {lift:filterLift,extract,finished}=clock.step(state.phase,dt);
      if(lastExtract!==extract){
        optical?.style.setProperty('--extract-progress',String(extract));lastExtract=extract;
      }
      const rawGoal=target+drag.current;
      const goal=circular?rawGoal:clamp(rawGoal,0,count-1);
      const [position,moving]=rail.step(goal,dt,!!press.current?.moved);
      atFocus.current=Math.abs(position-target)<.02;
      let springMoving=false;
      const active=circular?mod(target,count):target,activeZ=slideDepth(active,position,count,orbit,circular).z;
      poseCamera(camera,w,h,state.introWidth,state.introOrigin,orbit,extract,activeZ);
      if(!firstPaint)firstPaint=now;
      const coverOpacity=intro?1-smooth(Math.min(elapsed-.09,(now-firstPaint)/1000)/.23):0;
      showCover(cover,coverOpacity);
      const filterRise=filterLift*filterTravel(w/h)*100;
      cards.forEach((card,i)=>{
        const {slot,z}=slideDepth(i,position,count,orbit,circular);
        const frontHidden=slot<-.05&&orbit<.54;
        const visible=slot<=4&&slot>=-1.65&&!frontHidden;
        card.style.display=visible?'block':'none';
        if(!visible)return;
        const isActive=i===active;
        accents[i].style.opacity=String(focusCoverage(slot)*frameAccentStrength(state.items[i%state.items.length]));
        card.style.zIndex=String(Math.round(20-slot*2));
        card.style.transform=plateTransform(camera,w,h,z+.106);
        const offset=Math.round(slot+position-target);
        const accessible=state.phase==='browse'&&(offset!==0||openableSlot(state,i));
        const lift=isActive&&accessible&&hover.current===i&&!press.current?1:0;
        updateSpring(lifts,velocities,i,lift,dt);
        if(Math.abs(lifts[i]-lift)>.0001||Math.abs(velocities[i])>.001)springMoving=true;
        const raise=3.5*lifts[i]+(isActive?extract*249:0)+filterRise;
        panels[i].style.transform='translateY('+(-raise)+'px) rotate('+(1.35*lifts[i])+'deg)';
        // Slide the prepainted strips along each bevel as its viewing angle changes.
        const incidence=camera.position.x/Math.max(1,camera.position.z-z)-.08*lifts[i];
        const reflectionShift=clamp(incidence*23,-24,12);
        upperReflections[i].style.transform='translateX('+reflectionShift.toFixed(1)+'%)';
        lowerReflections[i].style.transform='translateX('+(-reflectionShift*.52).toFixed(1)+'%)';
        card.dataset.offset=String(offset);
        card.style.cursor=accessible?'pointer':'grab';
      });
      const nextGuidePose=[w,h,orbit,extract,activeZ*extract].join('/');
      if(nextGuidePose!==guidePose){
        guidePose=nextGuidePose;
        rails.forEach(({polygon,points})=>{
          polygon.setAttribute('points',points.map(([x,y,z])=>{const q=project(x,y,z,w,h);return q.x+','+q.y}).join(' '));
          polygon.style.opacity=String(smooth((orbit-.14)/.56));
        });
      }
      const nextBeltPose=[w,h,position,orbit,extract].join('/');
      if(nextBeltPose!==beltPose){
        beltPose=nextBeltPose;
        const spacing=.178,beltOffset=mod(position*PITCH,spacing);
        belts.forEach((belt,i)=>{
          const side=i===0?-1:1,marks:string[]=[];
          for(let z=RAIL_REAR+.2+beltOffset;z<RAIL_FRONT-.2;z+=spacing){
            const a=project(side*(conveyorTrack.x-conveyorTrack.width/2),conveyorTrack.topY,z,w,h);
            const b=project(side*(conveyorTrack.x+conveyorTrack.width/2),conveyorTrack.topY,z,w,h);
            marks.push('M'+a.x+','+a.y+'L'+b.x+','+b.y);
          }
          belt.setAttribute('d',marks.join(''));
          belt.style.opacity=String(smooth((orbit-.14)/.56));
        });
      }
      const ready=state.phase==='browse'||state.phase==='enter'&&elapsed>=INTRO_SECONDS&&coverOpacity===0;
      if(!announced&&ready){announced=true;state.onReady()}
      if(finished){
        if(state.phase==='extract')state.onExtractEnd();
        else if(state.phase==='filter-out'||state.phase==='filter-in')state.onFilterPhaseEnd();
      }
      return moving||springMoving||intro&&!announced||!finished&&(state.phase==='extract'||state.phase==='filter-out'||state.phase==='filter-in');
    }
    const observer=new ResizeObserver(frames.wake);
    observer.observe(root);
    return ()=>{dead=true;wake.current=null;focusNeighbor.current=null;frames.dispose();observer.disconnect()};
  },[count,contentKey,circular,props.started,wake]);
  if(!count)return null;
  return <div ref={host} data-archive-fallback="true" style={{position:'absolute',inset:0,background:sweepBackground,touchAction:'pan-y',overflow:'hidden',cursor:'grab'}}
    role={props.canOpen===false?'group':'button'} tabIndex={0} aria-label={props.canOpen===false?'소개 카드 좌우 탐색':props.items[props.index]?.title+' 열기'}
    onKeyDown={e=>{if(props.canOpen!==false&&props.phase==='browse'&&(e.key==='Enter'||e.key===' ')){e.preventDefault();props.onOpen()}}}
    onPointerDown={e=>{if(!e.isPrimary||e.button!==0||props.phase!=='browse')return;press.current={x:e.clientX,y:e.clientY,id:e.pointerId,moved:false};e.currentTarget.setPointerCapture(e.pointerId);wake.current?.()}}
    onPointerMove={e=>{const p=press.current;if(p&&p.id===e.pointerId){
      const dx=e.clientX-p.x;
      if(Math.hypot(dx,e.clientY-p.y)>=10)p.moved=true;
      drag.current=clamp(dx/Math.max(110,Math.min(230,e.currentTarget.clientWidth*.18)),-1,1);
      wake.current?.();
    }}}
    onLostPointerCapture={()=>{press.current=null;drag.current=0;wake.current?.()}}
    onPointerCancel={()=>{press.current=null;drag.current=0;wake.current?.()}}
    onPointerUp={e=>{const p=press.current;if(!p||e.pointerId!==p.id)return;press.current=null;drag.current=0;wake.current?.();
      if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(Math.abs(dx)>24&&Math.abs(dx)>Math.abs(dy)*.8)requestMove(props,dx>0?1:-1);
      else if(!p.moved&&Math.hypot(dx,dy)<10){const leaf=document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-dom-slot]');
        if(leaf&&e.currentTarget.contains(leaf)){
          const offset=Number(leaf.dataset.offset),slot=Number(leaf.dataset.domSlot);
          if(offset)focusNeighbor.current?.(offset);
          else if(atFocus.current&&slot%props.items.length===props.index&&openableSlot(props,slot))props.onOpen();
        }}}}>
    <svg aria-hidden="true" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>
      {[-1,1].map(side=>{
        const faces=guideFinish.map((_,i)=>i);
        if(side<0)faces.reverse();
        return <g key={side}>{faces.map(i=><g key={i}>
          <polygon data-rail={i} data-side={side} fill={guideFinish[i]}/>
          {i===7&&<><polygon data-rail={-1} data-side={side} fill="#657079"/>
            <path data-belt="" fill="none" stroke="#91a1ab" strokeWidth="1.5"/></>}
        </g>)}<polygon data-rail={-2} data-side={side} fill="#879498"/></g>;
      })}
    </svg>
    {Array.from({length:count},(_,i)=>{const item=props.items[i%props.items.length];
      const graphicScale=archiveGraphicScale(item.image);
      const printSize=(graphicScale??1)*100+'%';
      return <div key={i} data-dom-slot={i}
      onPointerEnter={()=>{hover.current=i;wake.current?.()}} onPointerLeave={()=>{if(hover.current===i){hover.current=-1;wake.current?.()}}}
      style={{display:'none',position:'absolute',left:0,top:0,width:448,height:268.8,transformOrigin:'0 0'}}>
      <div data-panel="" style={{position:'absolute',inset:0,transformOrigin:'100% 100%',filter:'drop-shadow(1px 2px 2px #273e5440)'}}>
        <div style={{position:'absolute',inset:'8.203125% 5.416667%',display:'grid',placeItems:'center',background:graphicScale?'#6b758b':item.image?'#eeefed':'linear-gradient(130deg,#817598,#c7cee1)',overflow:'hidden',borderRadius:4}}>
          {item.image?<img src={item.image} alt={item.title} draggable={false} onLoad={e=>{
            const img=e.currentTarget;
            if(/프로젝트|디자인 도구/.test(item.label)&&img.naturalWidth/img.naturalHeight>=1.4)img.style.objectFit='cover';
          }} style={{position:'absolute',left:'50%',top:'50%',transform:'translate(-50%,-50%)',width:printSize,height:printSize,objectFit:'contain'}}/>:<strong>{item.title}</strong>}
        </div><img data-skin="" src={frameUrl(frameStock(item,false))} alt="" draggable={false} style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}/>
        <img data-accent="" src={frameUrl(frameStock(item,true))} alt="" draggable={false} style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',opacity:0}}/>
        <span className="rail-reflection rail-reflection-top" aria-hidden="true"/>
        <span className="rail-reflection rail-reflection-bottom" aria-hidden="true"/>
      </div>{[4.91,86.16].map(x=><span key={x} style={{position:'absolute',left:x+'%',bottom:'-4.61%',width:'8.93%',height:'10.08%',background:'linear-gradient(90deg,#fff8,#49595d55), url(/media/railphoto/steel.png) center/cover',border:'1px solid #939e9f',borderRadius:2,pointerEvents:'none'}}/>)}
    </div>})}
    <div style={{position:'absolute',inset:0,zIndex:50,pointerEvents:'none'}}><FrontCover title={props.phase==='enter'?props.introTitle:undefined} width={props.introWidth} origin={props.introOrigin} started={props.started}/></div>
  </div>;
}


export default function ArchiveStage(props: StageProps) {
  const host = useRef<HTMLDivElement>(null);
  const started=useRef(0);
  const live = useRef(props);
  live.current = props;
  const wake=useStageWake(props);
  const [fallback, setFallback] = useState(false);
  const [startRenderer,setStartRenderer]=useState(false);
  useEffect(()=>{
    const surface=host.current;
    if(!surface||props.suspended||props.phase!=='browse'||props.items.length<2)return;
    let lastEvent=-Infinity,lastStep=-Infinity,lastDelta=0,travel=0,stepped=false;
    function wheel(e:WheelEvent){
      if(e.ctrlKey||e.metaKey||e.altKey||e.buttons||e.defaultPrevented||
        document.activeElement?.matches('input, textarea, select, [contenteditable="true"]'))return;
      const units=e.deltaMode;
      // A positive horizontal wheel delta moves the content left, like dragging left.
      const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?-e.deltaX:(e.shiftKey?-e.deltaY:e.deltaY);
      if(!delta)return;
      if(e.cancelable)e.preventDefault();
      const now=e.timeStamp;
      if(now-lastEvent>160||Math.sign(delta)!==Math.sign(lastDelta)){travel=0;stepped=false;}
      // A trackpad's decaying tail belongs to one swipe. Repeated mouse-wheel
      // notches can still advance without waiting for the entire wheel to stop.
      const notch=units!==WheelEvent.DOM_DELTA_PIXEL||(delta===lastDelta&&Number.isInteger(delta)&&Math.abs(delta)>=48);
      lastEvent=now;
      lastDelta=delta;
      if(stepped&&(!notch||now-lastStep<90))return;
      travel+=delta;
      if(Math.abs(travel)<(units===WheelEvent.DOM_DELTA_PIXEL?24:1))return;
      requestMove(live.current,Math.sign(travel));
      travel=0;stepped=true;lastStep=now;
    }
    surface.addEventListener('wheel',wheel,{passive:false});
    return ()=>surface.removeEventListener('wheel',wheel);
  },[props.items,props.phase,props.suspended]);
  useEffect(()=>{
    // Paint the button at its measured menu position before starting synchronous GPU setup.
    let frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>setStartRenderer(true))});
    return ()=>cancelAnimationFrame(frame);
  },[]);
  useEffect(() => {
    if (!startRenderer || fallback || !host.current || !live.current.items.length) return;
    const container=host.current;
    let items=live.current.items;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer=new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:'high-performance'});
    } catch {
      setFallback(true);
      return;
    }
    const canvas=renderer.domElement;
    canvas.setAttribute('aria-label','카드 아카이브. 스크롤하거나 좌우로 드래그해 탐색하세요. 이전·다음 카드 버튼도 사용할 수 있습니다.');
    canvas.style.cssText='width:100%;height:100%;display:block;touch-action:pan-y;cursor:grab';
    container.appendChild(canvas);
    const cover=container.querySelector<HTMLElement>('[data-front-cover]');
    renderer.toneMapping=THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.94;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    const scene=new THREE.Scene();
    scene.background=new THREE.Color('#d1dfe4');
    scene.fog=new THREE.FogExp2(0xd1dfe4,.0065);
    const camera=new THREE.PerspectiveCamera(13,1,.08,180);
    const envRoom=new RoomEnvironment();
    const pmrem=new THREE.PMREMGenerator(renderer);
    // Black studio flags interrupt the white room reflection, defining polished metal edges.
    const flagGeo=new THREE.BoxGeometry(1,1,1);
    const flagMat=new THREE.MeshBasicMaterial({color:0x101b22});
    for(const [x,y,z,sx,sy,sz] of [[-5,2,-3,.2,6,7],[4.8,1.5,2,.2,8,6],[-1,0,5.6,6,2.8,.2]]){
      const flag=new THREE.Mesh(flagGeo,flagMat);flag.position.set(x,y,z);flag.scale.set(sx,sy,sz);envRoom.add(flag);
    }
    const strip=new THREE.Mesh(flagGeo,new THREE.MeshBasicMaterial({color:new THREE.Color(4.4,4.1,3.8)}));
    strip.position.set(5.4,.25,6.1);strip.scale.set(1.3,5,.08);strip.lookAt(0,3.5,0);strip.rotateZ(.42);
    envRoom.add(strip);
    const env=pmrem.fromScene(envRoom,.035);
    scene.environment=env.texture;
    scene.environmentIntensity=.68;
    envRoom.dispose();pmrem.dispose();

    const fill=new THREE.HemisphereLight(0xecf7ff,0x94878b,.72);
    const key=new THREE.DirectionalLight(0xfff7ed,1.68);
    key.position.set(-3.4,8,4.8);
    key.castShadow=true;
    key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-5.2,right:5.2,top:5.5,bottom:-4.2,near:.8,far:20});
    key.shadow.normalBias=.028;
    key.shadow.bias=-.0003;
    const rim=new THREE.DirectionalLight(0xdbf1ff,1.0);
    rim.position.set(4.5,4,-6);
    scene.add(fill,key,rim);
    const sweep=document.createElement('canvas');sweep.width=sweep.height=256;
    const paint=sweep.getContext('2d')!;
    const pool=paint.createRadialGradient(127,132,2,127,132,41);
    pool.addColorStop(0,'#c1d8e1');pool.addColorStop(.48,'#b1ccd9');pool.addColorStop(1,'#a4bfce');
    paint.fillStyle=pool;paint.fillRect(0,0,256,256);
    const sweepTexture=new THREE.CanvasTexture(sweep);
    sweepTexture.colorSpace=THREE.SRGBColorSpace;
    const floorMat=new THREE.MeshStandardMaterial({map:sweepTexture,roughness:.92,metalness:.02,transparent:true,depthWrite:true,alphaTest:.005});
    // Dissolve the edge of the studio sweep into the backdrop during the low frontal shot.
    floorMat.onBeforeCompile=shader=>{
      shader.vertexShader='varying float sweepDistance;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n sweepDistance=length(position.xy);');
      shader.fragmentShader='varying float sweepDistance;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>','#include <alphamap_fragment>\n diffuseColor.a*=1.-smoothstep(17.,48.,sweepDistance);');
    };
    const floor=new THREE.Mesh(new THREE.PlaneGeometry(210,210,18,18),floorMat);
    floor.renderOrder=-2;
    floor.rotation.x=-Math.PI/2;
    floor.position.y=-.412;
    floor.receiveShadow=false;
    const {shadow,stamp}=paperShadow();
    shadow.position.set(0,-.410,RAIL_CENTER);
    shadow.scale.set(1.14,3.9,1);
    scene.add(floor,shadow);
    for(const x of [-1.99,1.99]){
      const contact=shadow.clone();
      contact.position.set(x,-.408,RAIL_CENTER);contact.scale.set(.19,4.5,1);scene.add(contact);
    }

    const holder=createHolder(RAIL_FRONT-RAIL_REAR);
    holder.position.z=RAIL_CENTER;
    scene.add(holder);
    let circular=live.current.circular===true && items.length>1;
    let total=physicalCount(items.length,circular);
    const leaves=new Map<number,THREE.Group>();
    const ray=new THREE.Raycaster();
    const mouse=new THREE.Vector2(3,3);

    const lens=createArchiveFocus(renderer);
    const focusPlane=new THREE.Vector3();
    let dirty=true,disposed=false,dragId:number|null=null,dragX=0,dragY=0,dragOffset=0,hoverSlot=-1;
    let pointerX=0,pointerY=0,needsPick=false;
    let dragStart=0,dragged=false;
    let lifts=new Float32Array(total),velocities=new Float32Array(total);
    let position=live.current.index,target=position,selected=live.current.index,activeSlot=-1;
    let rail=createRailMotion(position);
    const clock=createStageMotionClock(live.current.phase);
    const shell=container.closest<HTMLElement>('.optical');
    let lastPhase=live.current.phase,phaseStart=started.current||performance.now();
    let announced=false,prepared=false,firstPaint=0,frameW=0,frameH=0;
    const frames=stageFrames(tick,()=>!!live.current.suspended,()=>{
      const id=dragId;
      dragId=null;dragOffset=0;hoverSlot=-1;needsPick=false;dirty=true;
      if(id!==null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
      canvas.style.cursor='grab';
    });
    function invalidate(){dirty=true;frames.wake()}
    wake.current=invalidate;
    function ensureSlide(i:number){
      let group=leaves.get(i);
      if(!group){
        group=createSlide(items[i%items.length]);group.userData.archiveSlot=i;
        group.visible=false;scene.add(group);leaves.set(i,group);
        whenSlideReady(group).then(()=>{if(!disposed&&leaves.get(i)===group)invalidate()});
      }
      return group;
    }
    function prepareSlides(){
      const loading=items;
      activeSlot=selected;
      setSlideActive(ensureSlide(activeSlot),true);
      const ready:Promise<void>[]=[];
      for(let i=0;i<total;i++){
        const {slot}=slideDepth(i,selected,total,1,circular);
        if(slot>=-1.65&&slot<=5.1)ready.push(whenSlideReady(ensureSlide(i)));
      }
      prepared=false;
      Promise.all(ready).then(()=>{
        if(!disposed&&items===loading){prepared=true;invalidate()}
      });
    }
    function replaceSlides(state:StageProps){
      const previous=Array.from(leaves.values());
      leaves.clear();
      items=state.items;circular=state.circular===true&&items.length>1;total=physicalCount(items.length,circular);
      selected=state.index;target=position=selected;rail=createRailMotion(position);
      lifts=new Float32Array(total);velocities=new Float32Array(total);
      dragOffset=0;hoverSlot=-1;needsPick=false;
      prepareSlides();
      for(const group of previous){scene.remove(group);disposeSlide(group)}
      renderer.shadowMap.needsUpdate=true;
    }
    prepareSlides();
    function size(){
      const w=container.clientWidth,h=container.clientHeight;
      if(!w||!h||live.current.suspended)return;
      const nativeRatio=window.devicePixelRatio||1;
      const budget=Math.sqrt((3840*2160)/(w*h));
      const ratio=Math.min(nativeRatio,budget,renderer.capabilities.maxTextureSize/Math.max(w,h));
      if(w===frameW&&h===frameH&&ratio===renderer.getPixelRatio())return;
      frameW=w;frameH=h;
      renderer.setPixelRatio(ratio);
      renderer.setSize(frameW,frameH,false);
      lens.resize();
      camera.aspect=frameW/frameH;
      camera.clearViewOffset();
      camera.updateProjectionMatrix();
      invalidate();
    }
    const observer=new ResizeObserver(size);
    observer.observe(container);size();
    function pick(x:number,y:number){
      const bounds=canvas.getBoundingClientRect();
      mouse.set((x-bounds.left)/bounds.width*2-1,1-(y-bounds.top)/bounds.height*2);
      ray.setFromCamera(mouse,camera);
      const first=ray.intersectObjects(Array.from(leaves.values()).filter(l=>l.visible),true)[0];
      if(!first)return -1;
      let node: THREE.Object3D | null=first.object;
      while(node && node.userData.archiveSlot===undefined)node=node.parent;
      const slot=node?.userData.archiveSlot ?? -1;
      return slot;
    }
    function down(e:PointerEvent){
      if(!e.isPrimary || e.button!==0 || dragId!==null || live.current.phase!=='browse')return;
      dragId=e.pointerId;dragX=e.clientX;dragY=e.clientY;dragStart=position-target;dragOffset=dragStart;dragged=false;
      needsPick=false;invalidate();
      canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
    }
    function move(e:PointerEvent){
      if(dragId!==null && e.pointerId===dragId){
        const dx=e.clientX-dragX;
        if(Math.hypot(dx,e.clientY-dragY)>=10)dragged=true;
        if(dragged)dragOffset=dragStart+clamp(dx/Math.max(110,Math.min(230,frameW*.18)),-1,1);
        invalidate();
      } else if(e.isPrimary && live.current.phase==='browse'){
        pointerX=e.clientX;pointerY=e.clientY;needsPick=true;frames.wake();
      }
    }
    function release(e:PointerEvent){
      if(e.pointerId!==dragId)return;
      const dx=e.clientX-dragX,dy=e.clientY-dragY;
      dragId=null;dragOffset=0;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
      canvas.style.cursor='grab';invalidate();
      if(e.type!=='pointerup'||live.current.phase!=='browse')return;
      if(Math.abs(dx)>Math.max(22,frameW*.018)&&Math.abs(dx)>Math.abs(dy)*.8)requestMove(live.current,dx>0?1:-1);
      else if(!dragged&&Math.hypot(dx,dy)<10){
        const slot=pick(e.clientX,e.clientY);
        if(slot>=0){
          // Use the physical carriage under the pointer, including repeated copies
          // of a project in a short circular filter.
          const offset=Math.round(slideDepth(slot,position,total,1,circular).slot+position-target);
          if(offset){
            target+=offset;
            selected=mod(target,items.length);
            requestMove(live.current,offset);
          }else if(Math.abs(position-target)<.02&&live.current.index===selected&&openableSlot(live.current,slot))live.current.onOpen();
        }
      }
    }
    function leave(){needsPick=false;if(hoverSlot!==-1){hoverSlot=-1;invalidate()}}
    function contextLost(e:Event){e.preventDefault();setFallback(true)}
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
    canvas.addEventListener('lostpointercapture',release);
    canvas.addEventListener('pointerleave',leave);canvas.addEventListener('webglcontextlost',contextLost);
    function tick(now:number,dt:number){
      const state=live.current;
      if(state.suspended||!frameW||!frameH)return false;
      if(items!==state.items)replaceSlides(state);
      if(!prepared)return false;
      const {lift,extract,finished}=clock.step(state.phase,dt);
      const filterRise=lift*filterTravel(frameW/frameH);
      const extracting=state.phase==='extract',filtering=state.phase==='filter-out'||state.phase==='filter-in';
      if(needsPick){
        needsPick=false;
        const slot=pick(pointerX,pointerY);
        if(slot!==hoverSlot){hoverSlot=slot;dirty=true}
        canvas.style.cursor=slot>=0&&(slot!==activeSlot||openableSlot(state,slot))?'pointer':'grab';
      }
      if(lastPhase!==state.phase){
        lastPhase=state.phase;phaseStart=now;dirty=true;
        renderer.shadowMap.needsUpdate=true;
      }
      if(state.index!==selected){
        const d=mod(state.index-selected,items.length);
        const step=state.direction<0?d-items.length:state.direction>0?d:(d>items.length/2?d-items.length:d);
        target=circular?target+step:state.index;selected=state.index;hoverSlot=-1;dirty=true;
      }
      const rawGoal=target+dragOffset;
      const goal=circular?rawGoal:clamp(rawGoal,0,total-1);
      const old=position;
      [position]=rail.step(goal,dt,dragId!==null);
      let lifting=false;
      for(let i=0;i<lifts.length;i++){
        const next=state.phase==='browse'&&i===hoverSlot&&dragId===null&&(i!==activeSlot||openableSlot(state,i))?1:0;
        const before=lifts[i];
        updateSpring(lifts,velocities,i,next,dt);
        if(Math.abs(before-lifts[i])>.0001||Math.abs(velocities[i])>.001)lifting=true;
      }
      const time=(now-phaseStart)/1000;
      const intro=state.phase==='enter';
      const orbit=intro?smooth(time/INTRO_SECONDS):1;
      const pose=intro?(orbit===0?'front':'orbit'):state.phase;
      if(canvas.dataset.pose!==pose)canvas.dataset.pose=pose;
      const moving=dirty||intro||old!==position||lifting||extracting||filtering;
      if(!moving)return false;
      dirty=false;
      activeSlot=circular?mod(target,total):target;
      setConveyorPosition(holder,position*PITCH);
      for(let i=0;i<total;i++){
        // Finite sections retain one physical slot per item; projects circulate off-camera.
        const {slot:depth,z}=slideDepth(i,position,total,orbit,circular);
        const visible=depth>=-1.65&&depth<=5.1&&!(depth<-.05&&orbit<.54);
        let group=leaves.get(i);
        if(!group&&depth>=-2.65&&depth<=6.1)group=ensureSlide(i);
        if(!group)continue;
        if(group.visible!==visible)renderer.shadowMap.needsUpdate=true;
        group.visible=visible;
        const keep=(depth>=-3.65&&depth<=7.1)||(circular&&depth>=total-3.65);
        if(!keep&&i!==activeSlot){scene.remove(group);disposeSlide(group);leaves.delete(i);continue}
        if(!group.visible)continue;
        if(group.position.z!==z||lifting||extracting||filtering)renderer.shadowMap.needsUpdate=true;
        setSlideActive(group,focusCoverage(depth));
        group.position.z=z;
        setSlideLift(group,lifts[i]*.035+(i===activeSlot?extract*2.49:0)+filterRise,lifts[i]*.0235);
      }
      const activeZ=slideDepth(activeSlot,position,total,orbit,circular).z;
      poseCamera(camera,frameW,frameH,state.introWidth,state.introOrigin,orbit,extract,activeZ);
      focusPlane.set(0,CARD_Y,state.phase==='browse'?0:activeZ);
      lens.render(scene,camera,focusPlane,orbit);
      if(extracting)shell?.style.setProperty('--extract-progress',String(extract));
      if(!firstPaint)firstPaint=performance.now();
      const coverOpacity=intro?1-smooth(Math.min(time-.09,(now-firstPaint)/1000)/.23):0;
      showCover(cover,coverOpacity);
      if(!announced&&state.phase!=='extract'&&(!intro||time>=INTRO_SECONDS&&coverOpacity===0)){announced=true;state.onReady()}
      if(finished){if(extracting)state.onExtractEnd();else state.onFilterPhaseEnd()}
      return position!==goal||lifting||intro&&!announced||(extracting||filtering)&&!finished;
    }
    return ()=>{
      disposed=true;wake.current=null;frames.dispose();observer.disconnect();
      canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);
      canvas.removeEventListener('pointerup',release);canvas.removeEventListener('pointercancel',release);
      canvas.removeEventListener('lostpointercapture',release);
      canvas.removeEventListener('pointerleave',leave);canvas.removeEventListener('webglcontextlost',contextLost);
      lens.dispose();key.shadow.dispose();stamp.dispose();shadow.geometry.dispose();shadow.material.dispose();
      floor.geometry.dispose();floor.material.dispose();sweepTexture.dispose();disposeArchiveModels();env.dispose();renderer.dispose();canvas.remove();
    };
  },[fallback,started,startRenderer,wake]);
  return <div ref={host} data-archive-stage="true" style={{position:'absolute',inset:0,overflow:'hidden',background:sweepBackground}}>{fallback?<StillStage {...props} started={started}/>:<FrontCover title={props.phase==='enter'?props.introTitle:undefined} width={props.introWidth} origin={props.introOrigin} started={started}/>}</div>;
}

