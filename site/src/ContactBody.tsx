import type { Slide } from './archiveContent';
import { applicationEmail } from './contactContent';
import { publicEntries, type Entry } from './data';
import DirectionsMap from './DirectionsMap';
import './contact-body.css';

type ContactBodyProps = { item: Slide; entries: Entry[]; questionId?: string };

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
      <div>
        <dt>학부생 인턴 / 프로젝트 연구원</dt>
        <dd><dl>
          <div><dt>지원 시기</dt><dd>상시 모집</dd></div>
          <div><dt>지원 자격</dt><dd>디자인공학부생 및 다양한 시너지를 낼 수 있는 타 학부생</dd></div>
          <div><dt>근무 형태</dt><dd>EH 상주 및 비상주 연구원으로 구분하여 모집</dd></div>
        </dl></dd>
      </div>
      <div>
        <dt>석사 연구원</dt>
        <dd><dl>
          <div><dt>지원 시기</dt><dd>모집 공고일</dd></div>
          <div><dt>지원 자격</dt><dd>디자인학사 학위자</dd></div>
        </dl></dd>
      </div>
    </dl>
    <div className="contact-apply-mail"><span>지원 이메일</span><a href={'mailto:' + applicationEmail}>{applicationEmail}</a></div>
  </div>;
}
