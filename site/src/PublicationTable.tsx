import { publicEntries, url, type Entry } from './data';

export type PublicationKind = 'journal' | 'conference';

type TableProps = {
  entries: Entry[];
  kind: PublicationKind;
  hrefForEntry?: (record: Entry) => string;
};

export default function PublicationTable({ entries, kind, hrefForEntry = url }: TableProps) {
  const rows = publicEntries(entries, kind);
  if (!rows.length) return <p>공개된 논문이 없습니다.</p>;
  return <table className="publication-table" aria-label={kind === 'journal' ? '학술지 논문' : '학회 발표'}>
    <thead><tr><th scope="col">날짜</th><th scope="col">콘텐츠</th></tr></thead>
    <tbody>{rows.map(record => <tr key={record.id}>
      <th scope="row"><a href={hrefForEntry(record)}>{record.title}</a></th>
      <td className="lines">{record.summary}</td>
    </tr>)}</tbody>
  </table>;
}
