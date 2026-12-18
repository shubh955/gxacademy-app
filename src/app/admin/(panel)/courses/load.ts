// Data for the course editor (new and existing).
import { db } from '@/lib/db';
import { imageChoices } from '@/lib/admin/images';

export async function editorOptions() {
  const [categories, speakers, images] = await Promise.all([
    db.category.findMany({ orderBy: [{ kind: 'asc' }, { name: 'asc' }] }),
    db.speaker.findMany({ orderBy: { name: 'asc' } }),
    imageChoices(),
  ]);
  return {
    categories: categories.map(c => ({ id: c.id, label: `${c.name} (${c.kind})` })),
    speakers: speakers.map(s => ({ id: s.id, label: s.name + (s.credentials ? ', ' + s.credentials : '') })),
    images,
  };
}
