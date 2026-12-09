import { useEffect, useRef } from 'react';

export default function Hero(){
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas=ref.current!, ctx=canvas.getContext('2d');
    if(!ctx)return;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let w=0,h=0,frame=0,visible=true,prev=0;
    let points:{x:number,y:number,vx:number,vy:number,phase:number}[]=[];
    let mouse:{x:number,y:number}|null=null;
    function render(t:number){
      const delta=motion.matches?0:Math.min((t-prev)/16.67,2);
      prev=t;ctx!.clearRect(0,0,w,h);
      for(const p of points){
        const dx=mouse?mouse.x-p.x:0,dy=mouse?mouse.y-p.y:0,d=Math.hypot(dx,dy);
        if(d>1 && d<350){const pull=(1-d/350)*0.2*delta;p.vx+=dx/d*pull;p.vy+=dy/d*pull}
        p.vx=Math.max(-2,Math.min(2,p.vx*.99));p.vy=Math.max(-2,Math.min(2,p.vy*.99));
        p.x+=(p.vx+Math.sin(t/2400+p.phase)*0.42)*delta;p.y+=(p.vy+Math.cos(t/3000+p.phase)*0.3)*delta;
        p.x=Math.max(44,Math.min(w-44,p.x));p.y=Math.max(44,Math.min(h-44,p.y));
      }
      points.forEach((p,i)=>{
        for(const q of points.slice(i+1)){
          const strength=1-Math.hypot(q.x-p.x,q.y-p.y)/350;
          if(strength<=0)continue;
          ctx!.beginPath();ctx!.moveTo(p.x,p.y);ctx!.quadraticCurveTo((p.x+q.x)/2,(p.y+q.y)/2+24,q.x,q.y);
          ctx!.strokeStyle='rgba(88,114,255,'+strength*.6+')';ctx!.lineWidth=Math.min(25,strength*35);ctx!.stroke();
        }
        const near=mouse && Math.hypot(mouse.x-p.x,mouse.y-p.y)<68;
        const r=near?51:45,gradient=ctx!.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
        gradient.addColorStop(0,near?'rgba(128,154,255,.92)':'rgba(88,114,255,.8)');gradient.addColorStop(.6,'rgba(88,114,255,.3)');gradient.addColorStop(1,'rgba(88,114,255,0)');
        ctx!.fillStyle=gradient;ctx!.fillRect(p.x-r,p.y-r,2*r,2*r);
      });
      if(visible&&!motion.matches&&!document.hidden)frame=requestAnimationFrame(render);
    }
    function restart(){cancelAnimationFrame(frame);prev=performance.now();render(prev)}
    function resize(){
      w=canvas.clientWidth;h=canvas.clientHeight;const scale=Math.min(devicePixelRatio,2);
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);ctx!.setTransform(scale,0,0,scale,0,0);
      const count=Math.min(Math.floor(w/400),5);
      points=Array.from({length:count},(_,i)=>({x:w*(i+1)/(count+1),y:h*.5+12*Math.sin(i+1),phase:(i+1)*2,vx:0,vy:0}));restart();
    }
    function move(e:PointerEvent){const b=canvas.getBoundingClientRect();mouse={x:e.clientX-b.left,y:e.clientY-b.top}}
    function leave(){mouse=null}
    const host=canvas.parentElement!, observer=new ResizeObserver(resize), onScreen=new IntersectionObserver(([e])=>{visible=e.isIntersecting;restart()});
    observer.observe(host);onScreen.observe(host);host.addEventListener('pointermove',move);host.addEventListener('pointerleave',leave);host.addEventListener('pointerup',leave);motion.addEventListener('change',restart);document.addEventListener('visibilitychange',restart);
    return ()=>{observer.disconnect();onScreen.disconnect();cancelAnimationFrame(frame);host.removeEventListener('pointermove',move);host.removeEventListener('pointerleave',leave);host.removeEventListener('pointerup',leave);motion.removeEventListener('change',restart);document.removeEventListener('visibilitychange',restart)};
  },[]);
  return <section className="hero"><div className="grid-space" aria-hidden="true"><div className="grid horizontal"/><div className="grid vertical"/></div><canvas ref={ref} aria-hidden="true"/><div className="hero-text"><h1>MIX LAB</h1><p>한국공학대학교 디자인공학부의 인터랙티브 미디어 Engineering House, MIX LAB<br/>” Make Intelligent eXperience ”</p></div></section>;
}

