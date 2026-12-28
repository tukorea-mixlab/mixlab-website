import {renderToString} from 'react-dom/server';
import App,{pageInfo} from './App';
import {seed,aliases,routes} from './data';
export const paths=[...Object.keys(routes),...seed.filter(r=>r.status==='published').map(r=>'/'+r.id),...Object.keys(aliases),'/post','/search'];
export function render(path:string){ return {html:renderToString(<App location={path}/>),...pageInfo(path)}; }
