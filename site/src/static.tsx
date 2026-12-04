import {renderToString} from 'react-dom/server';
import OpticalApp from './OpticalApp';
import App,{pageInfo} from './App';
import {seed,aliases,routes} from './data';
export const paths=[...Object.keys(routes),...seed.filter(r=>r.status==='published').map(r=>'/'+r.id),...Object.keys(aliases),'/post'];
export function render(path:string){
 const page = path === '/' ? <>
  <div className="static-desktop-home"><OpticalApp/></div>
  <div className="static-mobile-home"><App mobile location="/"/></div>
 </> : <App location={path} responsive/>;
 return {html:renderToString(page),...pageInfo(path)};
}
