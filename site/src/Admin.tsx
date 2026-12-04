import { useState } from 'react';
import { categories,newEntry,saveEntry,type Entry } from './data';
import { Detail } from './Pages';

const statuses:Record<string,string>={published:'공개',draft:'임시저장',archived:'보관함'};
async function thumbnail(file:File){
  if(!['image/webp','image/jpeg','image/png'].includes(file.type)||file.size>8*1024*1024)throw Error('8MB 이하의 JPG, PNG, WebP 이미지를 선택해 주세요.');
  const bitmap=await createImageBitmap(file);
  try{
    const ratio=Math.min(1,1200/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*ratio));canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    const ctx=canvas.getContext('2d'); if(!ctx)throw Error('이미지를 처리할 수 없습니다.');
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/webp',.8);
  }finally{bitmap.close()}
}
export default function Admin({entries,reload}:{entries:Entry[],reload:()=>void}){
 const [kind,setKind]=useState('news'),[search,setSearch]=useState(''),[status,setStatus]=useState('all');
 const [edit,setEdit]=useState<Entry|null>(null),[original,setOriginal]=useState<Entry>(),[preview,setPreview]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const rows=entries.filter(r=>r.kind===kind&&(status==='all'||r.status===status)&&r.title.toLowerCase().includes(search.toLowerCase()));
 function begin(row:Entry,isNew=false){setEdit({...row});setOriginal(isNew?undefined:row);setMessage('');setPreview(false)}
 function change<K extends keyof Entry>(key:K,value:Entry[K]){setEdit(prev=>prev?{...prev,[key]:value}:null)}
 function save(row:Entry,old?:Entry){
   try{saveEntry({...row,title:row.title.trim(),link:row.link.trim()},old);reload();setEdit(null);setPreview(false);setMessage('저장했습니다.')}
   catch(err){setMessage(err instanceof DOMException&&err.name==='QuotaExceededError'?'브라우저 저장 공간이 부족합니다. 이미지를 줄인 뒤 다시 저장해 주세요.':err instanceof Error?err.message:'저장할 수 없습니다.')}
 }
 return <article className="wrap admin"><h1>콘텐츠 관리</h1><p>로컬 데모 · 변경 내용은 이 브라우저에 저장됩니다.</p><p role="status" className="notice">{message}</p>
 {edit?<><form onSubmit={e=>{e.preventDefault();save(edit,original)}}><h2>{categories[edit.kind]} 편집</h2><label>제목<input required value={edit.title} onChange={e=>change('title',e.target.value)}/></label><label>요약<textarea value={edit.summary} onChange={e=>change('summary',e.target.value)}/></label><label>본문<textarea rows={9} value={edit.body} onChange={e=>change('body',e.target.value)}/></label>
 <div className="form-row"><label>그룹 / 연도<input list="groups" value={edit.group} onChange={e=>change('group',e.target.value)}/><datalist id="groups">{Array.from(new Set(entries.filter(r=>r.kind===edit.kind&&r.group).map(r=>r.group))).map(v=><option key={v}>{v}</option>)}</datalist></label><label>태그 (쉼표로 구분)<input value={edit.tags} onChange={e=>change('tags',e.target.value)}/></label></div>
 <label>관련 링크 또는 이메일 주소 (mailto:)<input value={edit.link} onChange={e=>change('link',e.target.value)}/></label><label>대표 이미지<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async e=>{
   const f=e.target.files?.[0];if(!f)return;setBusy(true);
   try{change('image',await thumbnail(f));setMessage('이미지를 선택했습니다. 저장하면 반영됩니다.')}catch(err){setMessage(err instanceof Error?err.message:'이미지를 읽을 수 없습니다.')}finally{setBusy(false)}
 }}/></label>{edit.image&&<div className="image-edit"><img src={edit.image} alt="대표 이미지 미리보기"/><button type="button" onClick={()=>change('image','')}>이미지 제거</button></div>}
 <div className="form-row"><label>공개 상태<select aria-label="공개 상태" value={edit.status} onChange={e=>change('status',e.target.value)}>{Object.entries(statuses).map(([k,v])=><option value={k} key={k}>{v}</option>)}</select></label><label>표시 순서<input required type="number" value={edit.order} onChange={e=>change('order',e.currentTarget.valueAsNumber||0)}/></label></div>
 <label className="check"><input type="checkbox" checked={edit.demo} onChange={e=>change('demo',e.target.checked)}/>샘플 게시물 표시</label>
 <div className="actions"><button type="submit" className="primary" disabled={busy}>저장</button><button type="button" onClick={()=>setPreview(!preview)}>{preview?'미리보기 닫기':'미리보기'}</button><button type="button" disabled={busy} onClick={()=>{if(JSON.stringify(edit)===JSON.stringify(original)||window.confirm('작성 중인 변경을 닫을까요?')){setEdit(null);setMessage('')}}}>취소</button></div></form>{preview&&<section className="preview"><Detail r={edit}/></section>}</>
 :<><div className="admin-stats">{Object.entries(statuses).map(([k,v])=><span key={k}>{v} <strong>{entries.filter(r=>r.status===k).length}</strong></span>)}</div>
 <div className="filters"><label>콘텐츠<select value={kind} onChange={e=>setKind(e.target.value)}>{Object.entries(categories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>상태<select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">전체</option>{Object.entries(statuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label><label>제목 검색<input value={search} onChange={e=>setSearch(e.target.value)}/></label>{kind!=='settings'&&<button className="primary" onClick={()=>begin(newEntry(kind,Math.max(0,...entries.filter(r=>r.kind===kind).map(r=>r.order))+1),true)}>새 글</button>}</div>
 <ul className="manage-list">{rows.map(r=><li key={r.id}><div><small>{statuses[r.status]}</small><strong>{r.title}</strong></div><button onClick={()=>begin(r)}>편집</button>{r.status!=='archived'&&r.kind!=='settings'&&<button onClick={()=>{if(window.confirm('이 글을 보관함으로 옮길까요?'))save({...r,status:'archived'},r)}}>보관</button>}</li>)}</ul>{!rows.length&&<p>해당하는 글이 없습니다.</p>}</>}</article>;
}

