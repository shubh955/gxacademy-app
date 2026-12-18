'use client';
// Course editor: details, body, image, categories, speakers, lessons/topics (with live CE points),
// lecture notes and quizzes. Saves the whole course in one request.
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm, Field, OtherErrors, useAct, confirmBox, Pill } from '@/components/admin/form';
import { Card } from '@/components/admin/Page';
import RichText from '@/components/admin/RichText';
import ImagePicker from '@/components/admin/ImagePicker';
import { pointsForCourse, pointsLabel } from '@/lib/ce';
import { slugify, isReading, TYPE_LABELS, mins } from '@/lib/util';
import { api, toast } from '@/lib/client';

type Item = { id?: number; key: string; title: string; slug: string; videoProvider: string; videoUrl: string; vimeoId: string; durationMinutes: number | string; body: string; learners?: number };
type Course = Record<string, any> & { id: number; items: (Omit<Item, 'key'>)[]; deleted: boolean };
type Opt = { id: number; label: string };

const TYPES = ['lecture', 'procedure', 'pathway', 'journal', 'blog', 'podcast', 'wfy', 'purrspective'].map(t => ({ value: t, label: TYPE_LABELS[t] }));
const IDEAL = ['Both', 'Veterinarians', 'Vet Nurses/Technicians'].map(v => ({ value: v, label: v }));
let keySeq = 0;
const newKey = () => 'k' + ++keySeq;

export default function CourseEditor({ course, quizzes, files, categories, speakers, images, canEdit }: {
  course: Course | null; quizzes: { id: number; title: string; itemId: number | null; questions: number; attempts: number }[];
  files: { id: number; title: string; path: string; downloads: number }[]; categories: Opt[]; speakers: Opt[]; images: string[]; canEdit: boolean;
}) {
  const router = useRouter();
  const { act, busy } = useAct();
  const [slugTouched, setSlugTouched] = useState(!!course);
  const f = useForm({
    title: course?.title || '', slug: course?.slug || '', type: course?.type || 'lecture', status: course?.status || 'draft', series: course?.series || '',
    summary: course?.summary || '', body: course?.body || '', image: course?.image || '', idealFor: course?.idealFor || 'Both', topic: course?.topic || '',
    year: course?.year || new Date().getFullYear(), tags: course?.tags || '', audioUrl: course?.audioUrl || '', externalQuizUrl: course?.externalQuizUrl || '',
    featured: !!course?.featured, categoryIds: (course?.categoryIds || []) as number[], speakerIds: (course?.speakerIds || []) as number[],
    items: (course?.items || []).map(i => ({ ...i, key: newKey() })) as Item[],
  });
  const v = f.v;
  const reading = isReading(v.type);
  const itemWord = v.type === 'pathway' ? 'topic' : 'lesson';
  const ce = pointsForCourse({ type: v.type, itemSeconds: v.items.map(i => Math.round((Number(i.durationMinutes) || 0) * 60)), hasQuiz: quizzes.length > 0 });
  const totalSec = v.items.reduce((s, i) => s + (Number(i.durationMinutes) || 0) * 60, 0);

  const setItem = (n: number, k: keyof Item, val: unknown) => f.set('items', v.items.map((it, i) => (i === n ? { ...it, [k]: val } : it)));
  const move = (n: number, d: number) => {
    const a = [...v.items]; const t = a[n + d]; if (!t) return;
    a[n + d] = a[n]; a[n] = t; f.set('items', a);
  };
  async function removeItem(n: number) {
    const it = v.items[n];
    const msg = it.learners ? `${it.learners} learner(s) have progress on this ${itemWord}. Their progress for it is removed when you save.` : `Remove “${it.title || 'untitled'}”? It is removed when you save.`;
    if (await confirmBox({ title: `Remove ${itemWord}?`, message: msg, ok: 'Remove', danger: true }) !== false) f.set('items', v.items.filter((_, i) => i !== n));
  }
  const ie = (n: number, k: string) => f.errors[`items.${n}.${k}`];

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    const payload = { ...v, year: Number(v.year), items: v.items.map(({ key: _k, learners: _l, ...i }) => ({ ...i, durationMinutes: Number(i.durationMinutes) || 0 })) };
    if (course) {
      const r = await f.submit(`/api/admin/courses/${course.id}`, 'PATCH', payload, 'Course saved');
      if (r) router.refresh();
    } else {
      const r = await f.submit<{ course: { id: number } }>('/api/admin/courses', 'POST', payload, 'Course created');
      if (r) router.push(`/admin/courses/${r.course.id}`);
    }
  }
  async function addQuiz(itemId: number | null, title: string) {
    try {
      const r = await api<{ quiz: { id: number } }>('/api/admin/quizzes', { body: { courseId: course!.id, itemId, title } });
      toast('Quiz added'); router.push(`/admin/quizzes/${r.quiz.id}`);
    } catch (e) { toast('Not done', e instanceof Error ? e.message : ''); }
  }

  const shown = ['title', 'slug', 'type', 'status', 'series', 'summary', 'body', 'image', 'idealFor', 'topic', 'year', 'tags', 'audioUrl', 'externalQuizUrl', 'featured', 'categoryIds', 'speakerIds'];
  const itemShown = v.items.flatMap((_, n) => ['title', 'slug', 'videoUrl', 'vimeoId', 'durationMinutes', 'body', 'videoProvider'].map(k => `items.${n}.${k}`));

  return (
    <form onSubmit={save}>
      <OtherErrors f={f} shown={[...shown, ...itemShown]} />
      <fieldset disabled={!canEdit} style={{ border: 0, padding: 0, margin: 0 }}>
        <div className="a-cols">
          <div>
            <Card title="Details">
              <div className="a-form-grid">
                <div className="a-span2">
                  <Field f={{ ...f, set: (k, val) => { f.set(k, val); if (!slugTouched) f.set('slug', slugify(String(val))); } } as typeof f} name="title" label="Title" required />
                </div>
                <Field f={{ ...f, set: (k, val) => { setSlugTouched(true); f.set(k, val); } } as typeof f} name="slug" label="Slug (web address)" help="Made from the title. Lower-case letters, numbers and dashes." />
                <Field f={f} name="type" label="Type" type="select" options={TYPES} />
                <Field f={f} name="series" label="Series" />
                <Field f={f} name="topic" label="Topic" />
                <Field f={f} name="idealFor" label="Ideal for" type="select" options={IDEAL} />
                <Field f={f} name="year" label="Year" type="number" min={2000} max={2100} />
                <Field f={f} name="tags" label="Tags" help="Separate with commas." className="a-span2" />
                <Field f={f} name="summary" label="Summary" type="textarea" rows={3} className="a-span2" />
                {v.type === 'podcast' && <Field f={f} name="audioUrl" label="Audio URL" className="a-span2" />}
                <Field f={f} name="externalQuizUrl" label="External quiz URL (optional)" className="a-span2" />
              </div>
              <RichText id="course-body" label="Body" value={v.body} onChange={h => f.set('body', h)} error={f.errors.body} />
            </Card>

            {!reading && (
              <Card title={v.type === 'pathway' ? 'Topics' : 'Lessons'} actions={<span className="a-muted a-small">{v.items.length} {itemWord}(s) · {mins(totalSec)}</span>}>
                <div className="a-ce-live">
                  <span>CE points with these lengths{quizzes.length ? ' (has a quiz)' : ' (no quiz yet)'}:</span>
                  <b>{pointsLabel(ce)}</b><span className="a-small" style={{ opacity: .8 }}>{ce.rule}</span>
                </div>
                <div className="a-items">
                  {v.items.map((it, n) => (
                    <div className="a-item" key={it.key}>
                      <div className="a-item-head">
                        <span className="a-item-no">{n + 1}</span>
                        <b className="a-grow">{it.title || `New ${itemWord}`}</b>
                        {it.learners ? <Pill kind="blue">{it.learners} learner(s)</Pill> : null}
                        <button type="button" className="a-btn-link" disabled={n === 0} onClick={() => move(n, -1)} aria-label="Move up">↑</button>
                        <button type="button" className="a-btn-link" disabled={n === v.items.length - 1} onClick={() => move(n, 1)} aria-label="Move down">↓</button>
                        <button type="button" className="a-btn-link danger" onClick={() => removeItem(n)}>Remove</button>
                      </div>
                      <div className="a-form-grid3">
                        <ItemField label="Title" value={it.title} err={ie(n, 'title')} onChange={x => setItem(n, 'title', x)} className="a-span2" />
                        <ItemField label="Slug" value={it.slug} err={ie(n, 'slug')} onChange={x => setItem(n, 'slug', x)} placeholder="Made from the title" />
                        <div className="a-field"><label>Video from</label>
                          <select className="a-input" value={it.videoProvider} onChange={e => setItem(n, 'videoProvider', e.target.value)}><option value="file">Video file (URL)</option><option value="vimeo">Vimeo</option></select></div>
                        {it.videoProvider === 'vimeo'
                          ? <ItemField label="Vimeo video id" value={it.vimeoId} err={ie(n, 'vimeoId')} onChange={x => setItem(n, 'vimeoId', x)} placeholder="e.g. 76979871" />
                          : <ItemField label="Video URL" value={it.videoUrl} err={ie(n, 'videoUrl')} onChange={x => setItem(n, 'videoUrl', x)} placeholder="https://…/video.mp4" />}
                        <ItemField label="Length (minutes)" type="number" value={String(it.durationMinutes)} err={ie(n, 'durationMinutes')} onChange={x => setItem(n, 'durationMinutes', x)}
                          help="Official length; drives CE points." />
                      </div>
                      <RichText id={`item-body-${it.key}`} label="Notes shown under the video" value={it.body} onChange={h => setItem(n, 'body', h)} error={ie(n, 'body')} />
                    </div>
                  ))}
                </div>
                {canEdit && <button type="button" className="a-btn a-btn-line mt1" onClick={() => f.set('items', [...v.items, { key: newKey(), title: '', slug: '', videoProvider: 'vimeo', videoUrl: '', vimeoId: '', durationMinutes: 60, body: '' }])}>+ Add {itemWord}</button>}
              </Card>
            )}
            {reading && <div className="a-alert a-alert-info">{TYPE_LABELS[v.type]}: CE is fixed — <b>{pointsLabel(ce)}</b> ({ce.rule}). Reading content has no lessons.</div>}
          </div>

          <div>
            <Card title="Publish">
              <Field f={f} name="status" label="Status" type="select" options={[{ value: 'draft', label: 'Draft (hidden)' }, { value: 'published', label: 'Published' }]} />
              <Field f={f} name="featured" label="Featured on the home page" type="checkbox" />
            </Card>
            <Card title="Image">
              <ImagePicker value={v.image} onChange={x => f.set('image', x)} images={images} error={f.errors.image} disabled={!canEdit} />
            </Card>
            <Card title="Categories">
              <div className={'a-multi' + (f.errors.categoryIds ? ' has-err' : '')}>
                {categories.map(c => (
                  <label key={c.id}><input type="checkbox" checked={v.categoryIds.includes(c.id)} onChange={e => f.set('categoryIds', e.target.checked ? [...v.categoryIds, c.id] : v.categoryIds.filter(x => x !== c.id))} /> {c.label}</label>
                ))}
              </div>
              {f.errors.categoryIds && <div className="a-err">{f.errors.categoryIds}</div>}
            </Card>
            <Card title="Speakers">
              <div className="a-chips">
                {v.speakerIds.length === 0 && <span className="a-muted a-small">No speakers yet.</span>}
                {v.speakerIds.map((id, n) => (
                  <span className="a-chip" key={id}>{n + 1}. {speakers.find(s => s.id === id)?.label.split(',')[0] || id}
                    {n > 0 && <button type="button" aria-label="Move up" onClick={() => { const a = [...v.speakerIds]; [a[n - 1], a[n]] = [a[n], a[n - 1]]; f.set('speakerIds', a); }}>↑</button>}
                    <button type="button" aria-label="Remove" onClick={() => f.set('speakerIds', v.speakerIds.filter(x => x !== id))}>×</button>
                  </span>
                ))}
              </div>
              <select className="a-input" value="" aria-label="Add speaker" onChange={e => { const id = Number(e.target.value); if (id) f.set('speakerIds', [...v.speakerIds, id]); }}>
                <option value="">+ Add speaker…</option>
                {speakers.filter(s => !v.speakerIds.includes(s.id)).map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
              {f.errors.speakerIds && <div className="a-err">{f.errors.speakerIds}</div>}
            </Card>
          </div>
        </div>
      </fieldset>

      {course && (
        <div className="a-grid2">
          <Card title="Quizzes" actions={canEdit ? <button type="button" className="a-btn a-btn-line a-btn-sm" onClick={() => addQuiz(null, `${course.title} quiz`)}>+ Course quiz</button> : null}>
            <ul className="a-list">
              {quizzes.length === 0 && <li className="a-muted">No quiz. A quiz makes lecture points structured.</li>}
              {quizzes.map(q => <li key={q.id}><span><Link href={`/admin/quizzes/${q.id}`}>{q.title}</Link><div className="a-muted a-small">{q.itemId ? `For ${itemWord}: ${course.items.find(i => i.id === q.itemId)?.title || q.itemId}` : 'Whole course'} · {q.questions} question(s) · {q.attempts} attempt(s)</div></span></li>)}
            </ul>
            {canEdit && course.items.length > 0 && (
              <select className="a-input mt1" value="" aria-label={`Add a quiz for a ${itemWord}`} onChange={e => { const it = course.items.find(i => i.id === Number(e.target.value)); if (it) addQuiz(it.id!, `${it.title} quiz`); }}>
                <option value="">+ Add a quiz for one {itemWord}…</option>
                {course.items.filter(i => !quizzes.some(q => q.itemId === i.id)).map(i => <option key={i.id} value={i.id}>{i.title}</option>)}
              </select>
            )}
          </Card>
          <FilesCard courseId={course.id} files={files} canEdit={canEdit} />
        </div>
      )}

      {canEdit && (
        <div className="a-savebar">
          {course && (course.deleted
            ? <button type="button" className="a-btn a-btn-line" disabled={busy} onClick={() => act(`/api/admin/courses/${course.id}/restore`, {}, 'Course restored')}>Restore</button>
            : <button type="button" className="a-btn a-btn-line" style={{ color: '#b42318' }} disabled={busy} onClick={async () => {
              if (await confirmBox({ title: 'Delete course?', message: 'The course is hidden from the site. Learner progress and CE are kept, and it can be restored.', ok: 'Delete', danger: true }) !== false)
                act(`/api/admin/courses/${course.id}`, { method: 'DELETE' }, 'Course deleted');
            }}>Delete</button>)}
          {course && <button type="button" className="a-btn a-btn-line" disabled={busy} onClick={() => act<{ course: { id: number } }>(`/api/admin/courses/${course.id}/duplicate`, {}, 'Copy created as a draft', r => router.push(`/admin/courses/${r.course.id}`))}>Duplicate</button>}
          <span className="a-grow" />
          <button className="a-btn a-btn-gold" disabled={f.busy}>{f.busy ? 'Saving…' : course ? 'Save course' : 'Create course'}</button>
        </div>
      )}
    </form>
  );
}

function ItemField({ label, value, onChange, err, type = 'text', placeholder, help, className }: { label: string; value: string; onChange: (v: string) => void; err?: string; type?: string; placeholder?: string; help?: string; className?: string }) {
  return (
    <div className={'a-field' + (err ? ' has-err' : '') + (className ? ' ' + className : '')}>
      <label>{label}</label>
      <input className="a-input" type={type} value={value ?? ''} placeholder={placeholder} step={type === 'number' ? '0.1' : undefined} min={type === 'number' ? 0 : undefined} onChange={e => onChange(e.target.value)} />
      {help && <div className="a-help">{help}</div>}
      {err && <div className="a-err">{err}</div>}
    </div>
  );
}

function FilesCard({ courseId, files, canEdit }: { courseId: number; files: { id: number; title: string; path: string; downloads: number }[]; canEdit: boolean }) {
  const { act, busy } = useAct();
  const [title, setTitle] = useState('Lecture notes');
  const [file, setFile] = useState<File | null>(null);
  return (
    <Card title="Lecture notes (PDF)">
      <ul className="a-list">
        {files.length === 0 && <li className="a-muted">No files.</li>}
        {files.map(x => (
          <li key={x.id}><span><a href={`/api/files/${x.id}`}>{x.title}</a><div className="a-muted a-small">{x.path} · {x.downloads} download(s)</div></span>
            {canEdit && <button type="button" className="a-btn-link danger" disabled={busy} onClick={async () => {
              if (await confirmBox({ title: 'Remove file?', message: `Remove “${x.title}”? Learners can no longer download it.`, ok: 'Remove', danger: true }) !== false)
                act(`/api/admin/courses/${courseId}/files/${x.id}`, { method: 'DELETE' }, 'File removed');
            }}>Remove</button>}</li>
        ))}
      </ul>
      {canEdit && (
        <div className="mt1">
          <div className="a-field"><label htmlFor="file-title">File title</label><input id="file-title" className="a-input" value={title} onChange={e => setTitle(e.target.value)} /></div>
          <div className="a-row">
            <input type="file" accept="application/pdf" aria-label="PDF file" onChange={e => setFile(e.target.files?.[0] || null)} />
            <button type="button" className="a-btn a-btn-navy a-btn-sm" disabled={busy || !file} onClick={() => {
              const fd = new FormData(); fd.append('file', file!); fd.append('title', title);
              act(`/api/admin/courses/${courseId}/files`, { form: fd }, 'File uploaded', () => setFile(null));
            }}>Upload PDF</button>
          </div>
          <div className="a-help">PDF only, up to 10 MB. Stored privately; only signed-in learners can download.</div>
        </div>
      )}
    </Card>
  );
}
