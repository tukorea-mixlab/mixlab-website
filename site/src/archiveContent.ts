import {publicEntries,type Entry} from './data';
import {makeContactSlides} from './contactContent';
import {projectImageSource} from './projectImages';

export const menus=[
  {id:'about',name:'About',ko:'연구실 소개'},
  {id:'people',name:'People',ko:'연구진'},
  {id:'project',name:'Projects',ko:'프로젝트'},
  {id:'contact',name:'Contact',ko:'지원 · 문의'}
] as const;
export type Section=typeof menus[number]['id'];
export type ProjectType='research'|'tools';
export type Slide={id:string;kind?:Entry['kind'];title:string;image:string;color:string;label:string;summary:string;body:string;link?:string;projectTypes?:ProjectType[]};
export const frameColors={blue:'#5872ff',sky:'#9acdf7',silver:'#e5e7eb',lilac:'#bdb6e4'} as const;
const {blue,sky,silver}=frameColors;
// Fraction of the card window occupied by a graphic. Photos use their natural framing.
export function archiveGraphicScale(src:string){
  const standard = 0.68;
  if (/^\/media\/(?:identity|area)-\d+\.svg(?:[?#]|$)/i.test(src)) return standard * 0.7;
  if (/\/logo\./i.test(src) || (/\.svg(?:[?#]|$)/i.test(src) && !src.startsWith('/media/portrait-'))) return standard;
}
const undergraduateLabel='학부 연구원';
type FrameItem=Pick<Slide,'color'|'label'>;
export function frameStock(item:FrameItem,active:false):keyof typeof frameColors;
export function frameStock(item:FrameItem,active:true):'blue'|'menu-blue';
export function frameStock(item:FrameItem,active:boolean):keyof typeof frameColors|'menu-blue';
export function frameStock(item:FrameItem,active:boolean){
  const project=item.label==='연구 프로젝트'||item.label==='디자인 도구';
  if(active)return !project&&item.color===blue?'menu-blue':'blue';
  if(project)return 'silver';
  if(item.color===blue)return 'blue';
  if(item.color===sky)return 'sky';
  if(item.color===frameColors.lilac)return 'lilac';
  return 'silver';
}
// Role colours remain legible while the selection accent moves along the rail.
export function frameAccentStrength(item:FrameItem){
  if(item.label===undergraduateLabel)return .18;
  if(item.label==='석사 연구원')return .32;
  return 1;
}
function slide(id:string,title:string,label:string,body:string,image='',color:string=silver,summary='',link=''):Slide{
  return {id,title,label,body,image,color,summary,link};
}
export function makeArchive(entries:Entry[]):Record<Section,Slide[]>{
  const published=(...k:string[])=>publicEntries(entries,...k);
  const settings=published('settings');
  const about=settings.find(r=>r.id==='lab-intro');
  const from=(r:Entry,label:string,color:string):Slide=>({...r,label,color});
  const people=[...published('director'),...published('person')].map(r=>{
    const director=r.kind==='director', master=/master/i.test(r.group);
    return from(r,director?'지도교수':master?'석사 연구원':undergraduateLabel,director?blue:master?sky:silver);
  });
  const projects=new Map<string,Slide>();
  for(const entry of [...published('project'),...published('tool')]){
    const key=entry.title.trim().toLowerCase();
    const type:ProjectType=entry.kind==='tool'?'tools':'research';
    const existing=projects.get(key);
    if(existing){
      if(!existing.projectTypes!.includes(type))existing.projectTypes!.push(type);
    }else{
      projects.set(key,{...from(entry,type==='tools'?'디자인 도구':'연구 프로젝트',blue),image:projectImageSource(entry.image),projectTypes:[type]});
    }
  }
  return {
    people,
    project:Array.from(projects.values()),
    about:[
      ...(about?[slide(about.id,'MIXLAB','연구실 소개',about.body,'/media/logo.webp',blue)]:[]),
      ...[
        ['exploration','Exploration','사람을 탐구하고 새로운 경험을 만들어 나갑니다.','identity-4'],
        ['enthusiasm','Enthusiasm','열정적인 MIXER들과 함께합니다.','identity-3'],
        ['challenge','Challenge','실패와 도전으로 디자인의 경계를 넓혀 나갑니다.','identity-1'],
        ['combination','Combination','기술과 디자인의 결합을 통해 혁신적 경험을 만들어냅니다.','identity-2'],
        ['mobile-web','Mobile & Web','시장과 사용자를 조사하고, 제품에 적용할 GUI와 상호작용을 디자인합니다.','area-1'],
        ['ai-ml','AI & ML','인공지능과 머신러닝을 제품·서비스에 적용하는 방법과 디자인 방법론을 탐색합니다.','area-2'],
        ['ar-vr','AR & VR','AR·VR에서 사용자가 상호작용하는 지점을 연구하고 체감형 가상환경을 설계합니다.','area-3']
      ].map(([id,title,body,icon],i)=>slide(id,title,i<4?'연구실 가치':'연구 분야',body,'/media/'+icon+'.svg',silver)),
      slide('publications','Publications','연구 출판물','학술지 논문과 학회 발표를 모았습니다.','/media/about-publications.webp',silver)
    ],
    contact:makeContactSlides(entries)
  };
}

