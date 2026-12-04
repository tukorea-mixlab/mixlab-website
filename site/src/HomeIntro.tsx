import {useEffect, useRef} from 'react';

const version = '2';
const key = 'mixlab.archive.intro.seen.v' + version;
let seen = false;

export function shouldPlayHomeIntro() {
  if (typeof window === 'undefined' || seen) return false;
  try { return sessionStorage.getItem(key) !== '1'; }
  catch { return true; }
}

export default function HomeIntro({onFinish}:{onFinish:()=>void}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const player = video.current!;
    seen = true;
    try { sessionStorage.setItem(key,'1'); } catch { /* The in-memory flag lasts for this visit. */ }
    let active = true;
    let timer = window.setTimeout(onFinish,2200);
    let lastTime = 0;
    function progress() {
      if (lastTime === player.currentTime) return;
      lastTime = player.currentTime;
      clearTimeout(timer);
      timer = window.setTimeout(onFinish,1800);
    }
    function skip(event:KeyboardEvent) {
      if (event.key === 'Escape') onFinish();
    }
    player.addEventListener('timeupdate',progress);
    window.addEventListener('keydown',skip);
    player.play().catch(() => { if (active) onFinish(); });
    return () => {
      active = false;
      clearTimeout(timer);
      player.removeEventListener('timeupdate',progress);
      window.removeEventListener('keydown',skip);
      player.pause();
    };
  },[onFinish]);
  return <main className="optical home-intro" aria-label="MIXLAB 인트로">
    <video ref={video} src={'/media/mixlab-intro.mp4?v=' + version} muted playsInline preload="auto"
      disablePictureInPicture aria-label="흰 수면에 나타나는 MIX LAB 로고"
      onPlaying={event => { event.currentTarget.dataset.playing = 'true'; }} onEnded={onFinish} onError={onFinish}/>
    <button className="intro-skip" type="button" onClick={onFinish}>건너뛰기</button>
  </main>;
}
