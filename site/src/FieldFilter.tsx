import {useEffect, useRef, useState, type CSSProperties, type KeyboardEvent} from 'react';
import type {ProjectType} from './archiveContent';

const choices = [
  {value:'', label:'전체', short:'전체'},
  {value:'research', label:'연구 프로젝트', short:'연구'},
  {value:'tools', label:'디자인 도구', short:'도구'},
] as const;

type Props = {value?:ProjectType; disabled:boolean; onChange:(value:string)=>void};

export default function FieldFilter({value,disabled,onChange}:Props) {
  const [open,setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const options = useRef<(HTMLButtonElement|null)[]>([]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event:PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown',dismiss);
    return () => document.removeEventListener('pointerdown',dismiss);
  },[open]);

  function key(event:KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus();
      return;
    }
    if (!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    const index = options.current.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? choices.length - 1 : index < 0
      ? choices.findIndex(choice => choice.value === (value ?? ''))
      : (index + (['ArrowLeft','ArrowUp'].includes(event.key) ? -1 : 1) + choices.length) % choices.length;
    setOpen(true);
    requestAnimationFrame(() => options.current[next]?.focus());
  }

  return <div ref={root} className={'field-cluster'+(open?' is-open':'')}
    onKeyDown={key} onBlur={e => {if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);}}>
    <svg width="0" height="0" className="field-defs" aria-hidden="true"><defs>
      <filter id="field-liquid" x="-12%" y="-60%" width="124%" height="220%">
        <feGaussianBlur in="SourceGraphic" stdDeviation="3.2"/>
        <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -8"/>
      </filter>
    </defs></svg>
    <div className="field-ink" aria-hidden="true"><i className="ink-origin"/>
      <div className="ink-options">{choices.map((c,i)=><i key={c.value} style={{'--i':i} as CSSProperties}/>)}</div>
    </div>
    <button ref={trigger} className="field-trigger glass" type="button" aria-expanded={open}
      aria-controls="field-options" disabled={disabled} onClick={() => setOpen(v => !v)}>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M3 7h7m4 0h7M3 17h10m4 0h4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
        <circle cx="12" cy="7" r="2.3" stroke="currentColor" strokeWidth="1.8"/><circle cx="15" cy="17" r="2.3" stroke="currentColor" strokeWidth="1.8"/>
      </svg> Field
    </button>
    <div className="field-options" id="field-options" role="group" aria-label="프로젝트 분야" inert={!open} aria-hidden={!open}>
      {choices.map((choice,i) =>
        <button key={choice.value} type="button" className="field-option glass"
          style={{'--i':i} as CSSProperties} ref={el => {options.current[i]=el;}} aria-label={choice.label}
          aria-pressed={(value ?? '') === choice.value} onClick={() => {
            onChange(choice.value); setOpen(false); trigger.current?.focus();
          }}>
          <span className="field-full">{choice.label}</span><span className="field-short" aria-hidden="true">{choice.short}</span>
        </button>
      )}
    </div>
  </div>;
}
