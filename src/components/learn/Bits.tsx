import { initials } from '@/lib/util';
import type { CourseVM } from '@/lib/catalog';

export function SpeakersBox({ speakers }: { speakers: CourseVM['speakers'] }) {
  if (!speakers.length) return null;
  return (
    <div className="boxed"><h3>Presented by</h3>
      {speakers.map(p => (
        <div className="speaker" key={p.id}><span className="avatar md">{initials(p.name)}</span>
          <div><b>{p.name}</b><span className="small muted">{p.credentials}<br />{p.role}</span></div></div>
      ))}
    </div>
  );
}
export function AudChip({ a }: { a: string }) {
  if (a === 'Veterinarians') return <span className="chip orange">Ideal for Veterinarians</span>;
  if (a === 'Vet Nurses/Technicians') return <span className="chip green">Ideal for Vet Nurses/Techs</span>;
  return <span className="chip">Ideal for Vets &amp; Nurses</span>;
}
export function backLink(c: Pick<CourseVM, 'type' | 'categories'>): [string, string] {
  switch (c.type) {
    case 'pathway': return ['On-Demand Courses', '/learning-pathways'];
    case 'procedure': return ['Procedural Videos', '/procedural-videos'];
    case 'journal': return ['Journal Library', '/journal-library'];
    case 'blog': return ['Blogs', '/scientia?tab=blog'];
    case 'podcast': return ['Podcast', '/scientia?tab=podcast'];
    case 'wfy': return ['Watched For You', '/scientia?tab=wfy'];
    case 'purrspective': return ['Vet Purrspectives', '/vet-purrspectives'];
    default: return c.categories.some(x => x.slug === 'connect26-highlights') ? ['Connect26 Highlights', '/connect26-highlights'] : ['Lecture Library', '/lecture-categories'];
  }
}
/** Rich text saved by staff in the admin editor (cleaned on save). */
export function RichText({ html }: { html: string }) {
  return <div className="rich" dangerouslySetInnerHTML={{ __html: html }} />;
}
