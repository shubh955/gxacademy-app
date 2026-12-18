'use client';
import Link from 'next/link';
import { useState } from 'react';

// "Latest CPD:" tabs on the home page. The cards are rendered on the server and passed in.
export default function PillTabs({ tabs }: { tabs: { label: string; url: string; content: React.ReactNode }[] }) {
  const [i, setI] = useState(0);
  return (<>
    <div className="pills" role="tablist">
      {tabs.map((t, j) => <button key={t.label} role="tab" aria-selected={i === j} className={'pill' + (i === j ? ' on' : '')} onClick={() => setI(j)}>{t.label}</button>)}
    </div>
    <div id="hometab">
      <div className="cards-scroller">{tabs[i].content}</div>
      <div className="right" style={{ textAlign: 'right', marginTop: 10 }}><Link href={tabs[i].url} className="btn btn-ghost">View all {tabs[i].label} ›</Link></div>
    </div>
  </>);
}
