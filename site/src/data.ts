import raw from './seed.json';

export type Entry = (typeof raw)[number];
export const seed: Entry[] = raw;
export const categories: Record<string,string> = {news:'News',featured:'Featured',project:'Lab Projects',tool:'Design Tools',director:'Directors',person:'Lab Members',alumni:'Alumni',research:'Master’s Research',journal:'Journal',conference:'Conference',faq:'FAQ',settings:'연구실 정보'};
export const routes: Record<string,string> = {'/':'MIXLAB','/aboutus':'About us','/people':'People','/ms-student-current':'Master’s Research','/project':'Projects','/funded-projects':'Funded Projects','/student-projects':'Student Projects','/design-tools':'Design Tools','/publication_journal':'Journal Publications','/publication_conference':'Conference Proceedings','/qna':'Contact','/news':'News','/admin':'로컬 콘텐츠 관리'};
export const parent: Record<string,string> = {featured:'/project',project:'/project',tool:'/design-tools',director:'/people',person:'/people',alumni:'/people',research:'/ms-student-current',news:'/news',journal:'/publication_journal',conference:'/publication_conference',faq:'/qna',settings:'/aboutus'};
export const aliases: Record<string,string> = {'/206a1040-1408-80a2-b13a-d204cedba231':'/news','/271a1040-1408-802e-980f-f6bde94999f5':'/232a1040-1408-8070-803c-c4ac20eef0ef'};
const prefix='mixlab.local.v1.';
const originalIds = new Set(seed.map(r=>r.id));
export function url(r:Entry){return originalIds.has(r.id)?'/'+r.id:'/post/?id='+encodeURIComponent(r.id)}
export function safeLink(link:string){
  try { const u=new URL(link); return ['https:','http:','mailto:'].includes(u.protocol) ? link : '' } catch { return '' }
}
export function safeImage(src:string){return /^\/media\/[\w.-]+$/.test(src)||/^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(src)?src:''}
export function validEntry(v:unknown):v is Entry{
  if(!v||typeof v!=='object')return false;
  const e=v as Entry;
  return ['id','kind','title','summary','body','image','group','tags','link','status'].every(k=>typeof (v as Record<string,unknown>)[k]==='string') &&
    /^[a-zA-Z0-9_-]{1,100}$/.test(e.id) && Object.hasOwn(categories,e.kind) && e.title.trim().length>0 &&
    ['published','draft','archived'].includes(e.status) && Number.isFinite(e.order) && typeof e.demo==='boolean' &&
    (!e.image||!!safeImage(e.image)) && (!e.link||!!safeLink(e.link));
}
export function readEntries():Entry[]{
  const rows=new Map(seed.map(r=>[r.id,r]));
  for(let n=0;n<localStorage.length;n++){
    const key=localStorage.key(n);
    if(!key?.startsWith(prefix))continue;
    const entry:unknown=JSON.parse(localStorage.getItem(key)!);
    if(!validEntry(entry)||key!==prefix+entry.id)throw Error('저장된 자료의 형식을 확인해 주세요.');
    rows.set(entry.id,entry);
  }
  return Array.from(rows.values()).sort((a,b)=>a.order-b.order);
}
export function saveEntry(entry:Entry,previous?:Entry){
  if(!validEntry(entry))throw Error('제목, 링크, 이미지 형식을 확인해 주세요.');
  const current=readEntries().find(r=>r.id===entry.id);
  if(JSON.stringify(current)!==JSON.stringify(previous))throw Error('다른 탭에서 변경했습니다. 목록을 새로고침하고 다시 편집해 주세요.');
  localStorage.setItem(prefix+entry.id,JSON.stringify(entry));
}
export function newEntry(kind:string,order:number):Entry{return {kind,id:crypto.randomUUID(),title:'',summary:'',body:'',image:'',group:'',tags:'',link:'',status:'draft',order,demo:true}}
export function publicEntries(entries:Entry[],...kinds:string[]){return entries.filter(r=>r.status==='published'&&kinds.includes(r.kind)).sort((a,b)=>a.order-b.order)}

