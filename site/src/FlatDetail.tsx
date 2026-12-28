import { safeLink, type Entry } from './data';
import type { Slide } from './archiveContent';
import BackIcon from './BackIcon';
import ContactBody from './ContactBody';
import PublicationReader from './PublicationReader';
import './flat-detail.css';

type DetailProps = { item: Slide; section: string; onBack: () => void; entries: Entry[]; questionId?: string; backHref?: string };

const profileFields = new Set(['직위(직급)', '이메일', '학력', '전문분야', '주요경력', '연구실적']);
type TextGroup = { heading: string; lines: string[] };

function detailGroups(item: Slide) {
  const groups: TextGroup[] = [{heading: '', lines: []}];
  const email = item.link?.startsWith('mailto:') ? item.link.slice(7) : '';
  const skip = new Set([item.title, item.summary, item.label, email, item.link]);
  for (const raw of item.body.split('\n')) {
    const line = raw.replace(/\u3164/g, ' ').trim();
    if (profileFields.has(line)) {
      groups.push({heading: line, lines: []});
    } else if (line && !skip.has(line)) {
      groups[groups.length - 1].lines.push(line);
    }
  }
  return groups.filter(group => group.lines.length);
}

export default function FlatDetail({ item, section, onBack, entries, questionId, backHref }: DetailProps) {
  if (section === 'About' && item.id === 'publications') return <PublicationReader entries={entries} onBack={onBack}/>;
  const contact = section === 'Contact';
  const illustration = contact ? '' : item.image;
  const href = !contact && item.link ? safeLink(item.link) : '';
  const email = href.startsWith('mailto:');
  const faculty = section === 'People' && item.kind === 'director';
  const portfolio = section.toLowerCase().includes('people') || item.id.startsWith('director-') || /교수|연구원/.test(item.label);
  const hasLabel = !contact && !faculty && !!item.label && ![item.title, item.summary, section].some(text => text.toLowerCase() === item.label.toLowerCase());
  const label = hasLabel && <p className="flat-detail-label">{item.label}</p>;
  return (
    <article className={'flat-detail' + (contact ? ' contact-detail' : portfolio ? ' flat-detail-person' : item.projectTypes ? ' flat-detail-project' : '')}
      data-kind={item.kind} aria-labelledby="flat-detail-title">
      <div className="flat-detail-inner">
        <div className="spread-lead">
          {backHref?<a className="flat-detail-back" href={backHref}><BackIcon/> {section}</a>:<button className="flat-detail-back" type="button" onClick={onBack}><BackIcon/> Back</button>}
          {illustration && <figure className="flat-detail-illustration"><img src={illustration} alt={item.title} /></figure>}
        </div>
        <div className="spread-content">
          <div className="flat-detail-titleblock">
            {item.projectTypes && label}
            <h1 id="flat-detail-title">{item.title}</h1>
            {!item.projectTypes && label}
            {item.summary && item.summary !== item.title && <p className="flat-detail-summary">{item.summary}</p>}
            {faculty && email
              ? <p className="flat-detail-email">{href.slice(7)}</p>
              : href && <a className="flat-detail-link" href={href}>{email ? href.slice(7) : '관련 링크 열기'} <span aria-hidden="true">↗</span></a>}
          </div>
          {contact ? <ContactBody item={item} entries={entries} questionId={questionId} /> : <div className="flat-detail-copy">
          {detailGroups(item).map((group, i) => (
            <section key={i} className={'flat-detail-group' + (group.heading ? '' : ' flat-detail-prose')}>
              {group.heading && <h2>{group.heading}</h2>}
              <div>{group.lines.map((line, j) => <p key={j}>{line}</p>)}</div>
            </section>
          ))}
          </div>}
        </div>
      </div>
    </article>
  );
}
