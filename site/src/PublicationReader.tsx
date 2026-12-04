import { useEffect, useRef, useSyncExternalStore } from 'react';
import BackIcon from './BackIcon';
import { safeImage, safeLink, type Entry } from './data';
import PublicationTable, { type PublicationKind } from './PublicationTable';
import './publications.css';

const readerPath = '/#archive/about/publications/read';
function readerUrl(kind: PublicationKind, id?: string) {
  const params = new URLSearchParams();
  if (kind === 'conference') params.set('list', kind);
  if (id) params.set('record', id);
  return readerPath + (params.size ? '?' + params.toString() : '');
}
function subscribeToHash(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

export default function PublicationReader({ entries, onBack }: { entries: Entry[]; onBack: () => void }) {
  const hash = useSyncExternalStore(subscribeToHash, () => location.hash, () => '');
  const params = new URLSearchParams(hash.split('?')[1]);
  const kind = params.get('list') === 'conference' ? 'conference' : 'journal';
  const record = entries.find(row => row.kind === kind && row.status === 'published' && row.id === params.get('record'));
  const listRef = useRef<string>('');
  const url = readerUrl(kind);
  function back() {
    if (!record) return onBack();
    if (listRef.current === url) history.back();
    else location.replace(url);
  }
  useEffect(() => {
    if (!record) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      if (listRef.current === url) history.back();
      else location.replace(url);
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [record, url]);
  return <article className="flat-detail publication-detail" aria-labelledby="flat-detail-title">
    <div className="flat-detail-inner">
      <button className="flat-detail-back" type="button" onClick={back}><BackIcon/> Back</button>
      <div className="flat-detail-titleblock"><h1 id="flat-detail-title">{record?.title || 'Publications'}</h1></div>
      {record ? <div className="publication-record">
        {safeImage(record.image) && <img src={record.image} alt=""/>}
        {record.summary && <p>{record.summary}</p>}
        {record.demo && <small>샘플 게시물</small>}
        {record.body && <p>{record.body}</p>}
        {safeLink(record.link) && <a href={safeLink(record.link)}>관련 링크 열기 ↗</a>}
      </div> : <>
        <nav className="publication-tabs" aria-label="논문 구분">
          <a href={readerUrl('journal')} aria-current={kind === 'journal' ? 'page' : undefined}>Journal</a>
          <a href={readerUrl('conference')} aria-current={kind === 'conference' ? 'page' : undefined}>Conference</a>
        </nav>
        <div onClick={() => {listRef.current = url;}}>
          <PublicationTable entries={entries} kind={kind} hrefForEntry={row => readerUrl(kind, row.id)}/>
        </div>
      </>}
    </div>
  </article>;
}
