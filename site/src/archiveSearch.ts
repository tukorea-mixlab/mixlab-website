import {frameColors, menus, type ProjectType, type Section, type Slide} from './archiveContent';
import {researchPositions} from './contactContent';
import {categories, type Entry} from './data';

type Archive = Record<Section, Slide[]>;
type Filters = {section?:Section; filter?:ProjectType; query?:string};

export function archiveCardSection(archive:Archive, item:Slide) {
  return menus.find(menu => archive[menu.id].includes(item))?.id;
}

function entryText(row:Entry) {
  return [row.title, row.summary, row.body, row.group, row.tags, categories[row.kind]].join(' ');
}

export function searchArchiveCards(archive:Archive, entries:Entry[], {section, filter, query=''}:Filters):Slide[] {
  const terms = query.normalize('NFKC').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const cards = section ? archive[section] : menus.flatMap(menu => archive[menu.id]);
  const eligible = filter ? cards.filter(card => card.projectTypes?.includes(filter)) : cards;
  if (!terms.length) return eligible;

  const published = entries.filter(row => row.status === 'published');
  const byId = new Map(published.map(row => [row.id, row]));
  const extraText = new Map<string,string[]>();
  function addText(id:string, text:string) {
    const existing = extraText.get(id);
    if (existing) existing.push(text);
    else extraText.set(id,[text]);
  }
  // A FAQ question or a paper is read through its parent card.
  for (const row of published) {
    if (row.kind === 'faq') addText('faq',entryText(row));
    if (row.kind === 'conference' || row.kind === 'journal') addText('publications',entryText(row));
    if (row.kind === 'project' || row.kind === 'tool' || row.kind === 'featured') {
      const card = archive.project.find(card => card.title.trim().toLowerCase() === row.title.trim().toLowerCase());
      if (card && card.id !== row.id) addText(card.id,entryText(row));
    }
  }
  addText('apply',researchPositions.map(p => [p.title,p.english,p.eligibility,p.work].join(' ')).join(' ')+' 지원 시기 상시 모집 지원 자격 근무 형태');
  const standalone = !section && !filter ? published
    .filter(row => ['news','alumni','research'].includes(row.kind))
    .map(row => ({...row,label:categories[row.kind],color:frameColors.silver})) : [];
  return [...eligible,...standalone].filter(card => {
    const menu = menus.find(menu => archive[menu.id].includes(card));
    const row = byId.get(card.id);
    const text = [card.title, card.summary, card.body, card.label, menu?.name, menu?.ko,
      row?.group, row?.tags, row && categories[row.kind], ...(extraText.get(card.id) || [])]
      .join('\n').normalize('NFKC').toLowerCase().replace(/[^\S\n]+/g,'');
    return terms.every(term => text.includes(term));
  });
}
