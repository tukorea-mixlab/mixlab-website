import { useEffect, useSyncExternalStore } from 'react';
import BackIcon from './BackIcon';
import { safeImage, safeLink, type Entry } from './data';
import PublicationTable, { type PublicationKind } from './PublicationTable';
import './publications.css';

function subscribeToHash(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

export default function PublicationReader({ entries, onBack }: { entries: Entry[]; onBack: () => void }) {
  const hash = useSyncExternalStore(subscribeToHash, () => location.hash, () => '');
  const params = new URLSearchParams(hash.split('?')[1]);
  const query = params.get('q');
  const terms = (query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (kind:PublicationKind) => entries.some(row => row.kind === kind && row.status === 'published' &&
    terms.every(term => [row.title,row.summary,row.body,row.tags,kind].join(' ').toLowerCase().includes(term)));
  const defaultKind = terms.length && !matches('journal') && matches('conference') ? 'conference' : 'journal';
  const requested = params.get('list');
  const kind = requested === 'conference' || requested === 'journal' ? requested : defaultKind;
  function readerUrl(kind:PublicationKind) {
    const next = new URLSearchParams();
    if (query) next.set('q',query);
    if (kind === 'conference' || query) next.set('list',kind);
    const path = hash.split('?')[0] || '#archive/about/publications/read';
    return '/' + path + (next.size ? '?' + next : '');
  }
  const record = entries.find(row => row.kind === kind && row.status === 'published' && row.id === params.get('record'));
  const url = readerUrl(kind);
  function back() {
    if (!record) return onBack();
    location.replace(url);
  }
  useEffect(() => {
    if (!record) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || (event.target instanceof Element && event.target.closest('[role="search"]'))) return;
      event.preventDefault();
      location.replace(url);
    };
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [record, url]);
  return <article className="flat-detail publication-detail" aria-labelledby="flat-detail-title">
    <div className="flat-detail-inner">
      <button className="flat-detail-back" type="button" onClick={back}><BackIcon/> Back</button>
      <div className="flat-detail-titleblock"><h1 id="flat-detail-title" className={record ? undefined : 'publication-title'}>{record?.title || 'Publications'}</h1></div>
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
        <PublicationTable entries={entries} kind={kind}/>
      </>}
    </div>
  </article>;
}
