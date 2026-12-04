import type { Slide } from './archiveContent';
import { researchPositions } from './contactContent';
import { publicEntries, type Entry } from './data';
import DirectionsMap from './DirectionsMap';
import './contact-body.css';

type ContactBodyProps = { item: Slide; entries: Entry[]; questionId?: string };

export function ApplicationEmails() {
  return <span className="application-emails">
    {['moonhwanlee@tukorea.ac.kr', 'hanjongkim@tukorea.ac.kr'].map(email =>
      <a key={email} href={'mailto:' + email}>{email}</a>)}
  </span>;
}

export default function ContactBody({ item, entries, questionId }: ContactBodyProps) {
  if (item.id === 'directions') return <DirectionsMap address={item.body} mapUrl={item.link} />;
  if (item.id === 'faq') {
    const questions = publicEntries(entries, 'faq');
    return <div className="contact-questions" key={questionId}>
      {questions.length ? questions.map(question => (
        <details key={question.id} open={question.id === questionId || undefined}>
          <summary>{question.title}</summary>
          <div className="contact-answer">{question.body.split(/\n\s*\n/).map((paragraph, i) => <p key={i}>{paragraph}</p>)}</div>
        </details>
      )) : <p>등록된 질문이 없습니다.</p>}
    </div>;
  }
  return <div className="contact-apply">
    <p className="contact-apply-intro">{item.body}</p>
    <dl className="contact-positions">
      {researchPositions.map(position => <div key={position.title}>
        <dt>{position.title}</dt>
        <dd><dl>
          <div><dt>지원 시기</dt><dd>상시 모집</dd></div>
          <div><dt>지원 자격</dt><dd>{position.eligibility}</dd></div>
          <div><dt>근무 형태</dt><dd>{position.work}</dd></div>
        </dl></dd>
      </div>)}
    </dl>
    <div className="contact-apply-mail"><span>지원 이메일</span><ApplicationEmails/></div>
  </div>;
}
