// Image upload for courses, webinars, speakers and pages. Saved to public/uploads (public images only).
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { handler, ok, apiUser, ApiError } from '@/lib/api';
import { canEdit } from '@/lib/permissions';
import { audit } from '@/lib/audit';

const MAX = 3 * 1024 * 1024;
const TYPES: { ext: string; test: (b: Buffer) => boolean }[] = [
  { ext: 'png', test: b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  { ext: 'jpg', test: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: 'webp', test: b => b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP' },
];

export const POST = handler(async (req: Request) => {
  const u = await apiUser();
  if (!u.isAdmin || !(['courses', 'webinars', 'pages'] as const).some(a => canEdit(u.role, a))) throw new ApiError(403, 'Your role cannot upload images.');
  const f = await req.formData().catch(() => null);
  const file = f?.get('file') as File | null;
  if (!file || typeof file === 'string' || !file.size) throw new ApiError(422, 'Please choose an image.', { file: 'Required' });
  if (file.size > MAX) throw new ApiError(422, 'The image is larger than 3 MB.', { file: 'Larger than 3 MB' });
  const buf = Buffer.from(await file.arrayBuffer());
  const t = TYPES.find(x => x.test(buf));
  if (!t) throw new ApiError(422, 'Please upload a JPG, PNG or WebP image.', { file: 'Not a JPG, PNG or WebP image' });
  const dir = path.join(process.cwd(), 'public', 'uploads');
  await fs.mkdir(dir, { recursive: true });
  const name = `${Date.now().toString(36)}-${crypto.randomBytes(4).toString('hex')}.${t.ext}`;
  await fs.writeFile(path.join(dir, name), buf);
  await audit(u, 'create', 'upload', name, `Uploaded image ${name}`);
  return ok({ url: '/uploads/' + name }, 201);
});
