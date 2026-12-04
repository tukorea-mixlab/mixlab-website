import type { Slide } from './archiveContent';
import { publicEntries, type Entry } from './data';
import { isTipLocation, tipMapImage } from './tipLocation';

export const researchPositions = [
  { title: '학부생 인턴 / 프로젝트 연구원', english: 'Undergraduate Student Researcher',
    eligibility: '디자인공학부생 및 다양한 시너지를 낼 수 있는 타 학부생', work: 'EH 상주 및 비상주 연구원으로 구분하여 모집' },
  { title: '석사 연구원', english: 'Master Student Researcher',
    eligibility: '디자인학사 학위자', work: 'EH 상주' }
];

export function makeContactSlides(entries: Entry[]): Slide[] {
  const address = publicEntries(entries, 'settings').find(row => row.id === 'lab-address');
  const cards: Slide[] = [{
    id: 'apply', title: '연구원 지원', label: '지원 안내', image: '/media/contact-apply.webp',
    color: '#bdb6e4', summary: '', body: 'MIX LAB의 프로젝트에 참여하여 스터디와 연구를 진행합니다.'
  }];
  if (address) {
    cards.push({
      id: 'directions', title: '찾아오시는 길', label: '위치', image: isTipLocation(address.body) ? tipMapImage : '',
      color: '#e5e7eb', summary: '', body: address.body, link: address.link
    });
  }
  cards.push({
    id: 'faq', title: 'FAQ', label: '자주 묻는 질문', image: '/media/contact-faq.webp',
    color: '#e5e7eb', summary: '', body: ''
  });
  return cards;
}
