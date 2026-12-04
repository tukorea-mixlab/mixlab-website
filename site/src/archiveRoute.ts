import {menus, type ProjectType, type Section} from './archiveContent';
import {url, type Entry} from './data';

export type ArchiveRoute = {section?:Section; id?:string; read?:boolean; filter?:ProjectType; questionId?:string};

export function readArchiveRoute(hash:string):ArchiveRoute {
  const [path, query] = hash.slice(1).split('?');
  const [prefix, cat, id, action] = path.split('/');
  if (prefix !== 'archive' || !menus.some(m => m.id === cat)) return {};
  const params = new URLSearchParams(query);
  const requested = params.get('type');
  const filter = cat === 'project' && (requested === 'research' || requested === 'tools') ? requested : undefined;
  const read = action === 'read' && (cat !== 'about' || id === 'publications');
  const questionId = cat === 'contact' && id === 'faq' && read ? params.get('question') || undefined : undefined;
  return {section:cat as Section, id, read, filter, questionId};
}

// Archive bookmarks should lead to the same material in the mobile, two-dimensional site.
export function classicArchivePath(hash:string, entries:Entry[]) {
  const {section,id,read,filter,questionId} = readArchiveRoute(hash);
  const published = (key?:string) => entries.find(row => row.id === key && row.status === 'published');
  if (section === 'about') {
    if (id !== 'publications') return '/aboutus/';
    const params = new URLSearchParams(hash.split('?')[1]);
    const record = published(params.get('record') || undefined);
    if (read && record && (record.kind === 'conference' || record.kind === 'journal')) return url(record);
    return params.get('list') === 'conference' ? '/publication_conference/' : '/publication_journal/';
  }
  const record = published(id);
  if (section === 'contact') {
    const question = published(questionId) || record;
    if (read && question?.kind === 'faq') return url(question);
    if (id === 'faq' || record?.kind === 'faq') return '/qna/#contact-faq';
    if (id === 'directions' || id === 'lab-address') return '/qna/#contact-directions';
    if (id === 'apply' || id === 'undergraduate-apply' || id === 'master-apply') return '/qna/#contact-apply';
    return '/qna/';
  }
  if (section === 'project') {
    if (read && record && (record.kind === 'project' || record.kind === 'tool')) return url(record);
    return filter === 'tools' ? '/design-tools/' : '/project/';
  }
  if (section === 'people') {
    if (read && record && (record.kind === 'director' || record.kind === 'person')) return url(record);
    return '/people/';
  }
  return '/';
}
