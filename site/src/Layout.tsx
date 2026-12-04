import { menus, type Section, type Slide } from './archiveContent';
import { type Entry } from './data';
import { HeaderSearch } from './SiteSearch';

const classicMenu:Record<Section,string> = {about:'/aboutus', people:'/people', project:'/project', contact:'/qna'};
type HeaderProps = {section?:Section; reading:boolean; entries:Entry[]} & (
  {mode:'classic'} |
  {mode:'archive'; projects:Slide[]; onHome:()=>void; onSection:(section:Section)=>void; onToggle:()=>void; reduced:boolean; onToggleMotion?:()=>void}
);

export function Header(props:HeaderProps) {
  const interactive = props.mode === 'archive';
  const picture = <img src="/media/logo.webp" alt="MIXLAB"/>;
  return <>
    {!interactive && <a href="#content" className="skip">본문 바로가기</a>}
    <div role="banner" className={'op-head' + (interactive ? '' : ' classic-head')}>
      {interactive
        ? <button className="op-brand" type="button" onClick={props.onHome} aria-label="MIXLAB 아카이브 홈">{picture}</button>
        : <a className="op-brand" href="/" aria-label="MIXLAB 홈">{picture}</a>}
      {(!interactive || props.section) &&
        <nav className="op-nav" aria-label={interactive ? '아카이브 메뉴' : '주 메뉴'}>
          {menus.map(item => <a key={item.id} href={interactive ? '/#archive/'+item.id : classicMenu[item.id]}
            className={interactive ? 'glass' : undefined} aria-current={props.section===item.id ? 'page' : undefined}
            onClick={interactive ? e => {
              if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              props.onSection(item.id);
            } : undefined}>{item.id==='project' ? 'Project' : item.name}</a>)}
        </nav>}
      <div className="op-head-tools">
        {interactive && !props.reading && props.onToggleMotion &&
          <button className="op-motion glass" type="button" onClick={props.onToggleMotion}>
            {props.reduced?'모션 켜기':'모션 줄이기'}
          </button>}
        <HeaderSearch entries={props.entries} archiveProjects={interactive ? props.projects : undefined}/>
        {!props.reading &&
        <button type="button" role="switch" aria-label="3D 모드" aria-checked={interactive}
          className={'op-switch' + (interactive ? ' glass' : '')}
          onClick={interactive ? props.onToggle : () => window.dispatchEvent(new Event('mixlab-interactive-enable'))}>
          3D <span className="switch-track" aria-hidden="true"><i/></span>
        </button>}
      </div>
    </div>
  </>;
}

export function SiteCredit(){return <small lang="en">237, Sangidaehak-ro, Siheung-si, Gyeonggi-do, 15073, Republic of Korea<br/>Copyright© 2026 MIXLAB. ALL RIGHTS RESERVED</small>}
export function Footer(){return <footer>
  <a className="brand" href="/" aria-label="MIXLAB 홈"><img src="/media/logo.webp" alt="MIXLAB"/></a>
  <p>우리는 디자인(Design)과 구현(Making)을 통해 인터랙티브 미디어에 의한 사용자 경험을 연구합니다.</p>
  <SiteCredit/></footer>}
