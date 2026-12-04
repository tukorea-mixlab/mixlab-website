import { useEffect, useState } from 'react';
import { safeLink } from './data';
import { isTipLocation, tipMapImage } from './tipLocation';
import './directions-map.css';

// Google Maps' public Share → Embed a map link for TU Korea's TIP building pin.
const googleEmbed = 'https://www.google.com/maps/embed?pb=!1m4!3m2!1m1!2zMzfCsDIwJzMwLjIiTiAxMjbCsDQzJzU1LjkiRQ!5e0!3m2!1sko!2skr!4v1796381504334!5m2!1sko!2skr';
const tipName = encodeURIComponent('한국공학대학교 기술혁신파크');
const tipRoutes = [
  { provider: 'kakao', name: '카카오맵', href: 'https://map.kakao.com/link/to/' + tipName + ',37.341731844,126.732184921' },
  // TMAP's shared pin uses its own grid coordinates (4562433, 1344201).
  { provider: 'tmap', name: '티맵', href: 'https://poi.tmobiweb.com/app/share/position?contents=dHlwZT0xJmNlbnRlclg9NDU2MjQzMyZjZW50ZXJZPTEzNDQyMDE%3D' },
  // Naver Map web directions use Web Mercator coordinates.
  { provider: 'naver', name: '네이버 지도', href: 'https://map.naver.com/p/directions/-/14107762.292525,4486847.447372,' + tipName + ',,/-/transit' }
];
const universityTransit = 'https://www.tukorea.ac.kr/AIC/8403/subview.do';

export function MapLinks({ address, mapUrl }: { address: string; mapUrl?: string }) {
  if (isTipLocation(address)) {
    return <div className="mix-directions-routes">{tipRoutes.map(route =>
      <a key={route.provider} className={'mix-directions-route ' + route.provider} href={route.href}>
        {route.name} 길찾기 <span aria-hidden="true">↗</span>
      </a>)}</div>;
  }
  const destination = safeLink(mapUrl || '');
  return destination ? <div className="mix-directions-routes">
    <a className="mix-directions-route" href={destination}>지도에서 보기 <span aria-hidden="true">↗</span></a>
  </div> : null;
}

export default function DirectionsMap({ address, mapUrl }: { address: string; mapUrl?: string }) {
  const [online, setOnline] = useState(false);
  const [showPlan, setShowPlan] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    function syncConnection() {
      setOnline(navigator.onLine);
      if (!navigator.onLine) setLoaded(false);
    }
    syncConnection();
    window.addEventListener('online', syncConnection);
    window.addEventListener('offline', syncConnection);
    return () => {
      window.removeEventListener('online', syncConnection);
      window.removeEventListener('offline', syncConnection);
    };
  }, []);

  const [street, ...room] = address.split('|').map(part => part.trim());
  const isTip = isTipLocation(address);
  const showGoogle = online && !showPlan;

  return <div className="mix-directions">
    {isTip && <figure className="mix-directions-figure">
      <div className="mix-directions-map">
        <img src={tipMapImage} alt="한국공학대학교 캠퍼스의 기술혁신파크 위치를 표시한 약도" width="3840" height="2160" />
        {showGoogle && <iframe
          className={loaded ? 'is-loaded' : undefined}
          title="한국공학대학교 기술혁신파크 위치 지도"
          src={googleEmbed} loading="lazy" allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => setLoaded(true)}
          onError={() => setShowPlan(true)}
        />}
      </div>
      <figcaption>
        <span>{showGoogle && loaded ? 'Google 지도' : <a href="https://www.openstreetmap.org/copyright">약도 © OpenStreetMap contributors</a>}</span>
        {online && <button type="button" onClick={() => { setLoaded(false); setShowPlan(!showPlan); }}>
          {showPlan ? 'Google 지도 보기' : '캠퍼스 약도 보기'}
        </button>}
      </figcaption>
    </figure>}
    <dl className="mix-directions-list">
      <div><dt>도로명 주소</dt><dd>{street}</dd></div>
      {room.length > 0 && <div><dt>연구실</dt><dd>{room.join(' · ').replace(/^TIP\s*/i, '기술혁신파크(TIP) ')}</dd></div>}
      {isTip && <div><dt>대중교통</dt><dd>4호선·수인분당선 정왕역 1번 출구에서 학교 셔틀버스를 이용할 수 있습니다. <a href={universityTransit}>학교 교통 안내 ↗</a></dd></div>}
    </dl>
    <MapLinks address={address} mapUrl={mapUrl}/>
  </div>;
}
