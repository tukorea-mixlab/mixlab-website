import {createRoot} from 'react-dom/client';
import App from './App';
import {classicArchivePath} from './archiveRoute';
import {readEntries,seed} from './data';
import './editorial.css';
import './portrait.css';
import './index-spread.css';

function resolveBookmark() {
  if (!/^#archive(?:\/|$)/.test(location.hash)) return;
  let entries=seed;
  try {entries=readEntries();} catch { /* Published records remain available offline. */ }
  window.location.replace(classicArchivePath(location.hash,entries));
}
resolveBookmark();
window.addEventListener('hashchange',resolveBookmark);
createRoot(document.getElementById('root')!).render(<App location={location.pathname+location.search}/>);
