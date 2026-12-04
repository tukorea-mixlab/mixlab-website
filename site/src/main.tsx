import {createRoot} from 'react-dom/client';
import {useLayoutEffect, useState, useSyncExternalStore} from 'react';
import './site.css';
import OpticalApp from './OpticalApp';
import Classic from './App';
import {classicArchivePath} from './archiveRoute';
import {readEntries, seed} from './data';
import './responsive-entry.css';

const mobileScreen = matchMedia('(max-width: 767px), (hover: none) and (pointer: coarse)');
function watchScreen(update:()=>void) {
  mobileScreen.addEventListener('change',update);
  return () => mobileScreen.removeEventListener('change',update);
}
function isArchiveLink() {return /^#archive(?:\/|$)/.test(location.hash);}
function mobileLocation() {
  if (!isArchiveLink()) return location.pathname + location.search + location.hash;
  let entries = seed;
  try {entries = readEntries();} catch { /* Use the published seed if device storage is unavailable. */ }
  return classicArchivePath(location.hash,entries);
}
function MobileSite() {
  const [path,setPath] = useState(mobileLocation);
  useLayoutEffect(() => {
    const sync = () => {
      const next = mobileLocation();
      if (isArchiveLink()) history.replaceState({flat:true},'',next);
      setPath(next);
    };
    sync();
    window.addEventListener('popstate',sync);
    window.addEventListener('hashchange',sync);
    return () => {
      window.removeEventListener('popstate',sync);
      window.removeEventListener('hashchange',sync);
    };
  },[]);
  useLayoutEffect(() => {
    const anchor = path.split('#')[1];
    if (anchor) document.getElementById(anchor)?.scrollIntoView();
  },[path]);
  return <Classic mobile location={path.split('#')[0]}/>;
}
function Site() {
  const mobile = useSyncExternalStore(watchScreen,() => mobileScreen.matches);
  return mobile ? <MobileSite/> : <OpticalApp/>;
}
createRoot(document.getElementById('root')!).render(<Site/>);
