import './classic-view.css';

export default function Hero() {
  return (
    <section className="archive-key" aria-labelledby="archive-key-title">
      <img className="archive-key-image" src="/media/optical-macro.png" alt="" />
      <div className="archive-key-copy">
        <h1 id="archive-key-title">MIX LAB</h1>
        <p>한국공학대학교 디자인공학부<br />인터랙티브 미디어 연구실</p>
      </div>
      <button
        className="archive-key-open"
        type="button"
        onClick={() => window.dispatchEvent(new Event('mixlab-interactive-enable'))}
        aria-label="MIXLAB 3D 아카이브 열기"
      >
        <span>3D 아카이브 열기 <span aria-hidden="true">↗</span></span>
      </button>
    </section>
  );
}

