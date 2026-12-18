// Images an editor can choose: the site's own images plus anything uploaded in the admin panel.
import fs from 'node:fs/promises';
import path from 'node:path';

const IMG = /\.(png|jpe?g|webp|gif)$/i;
async function list(dir: string, url: string) {
  const names = await fs.readdir(path.join(process.cwd(), 'public', dir)).catch(() => [] as string[]);
  return names.filter(n => IMG.test(n) && !/^(favicon|logo-white|party|calendar)/.test(n)).sort().map(n => `${url}/${n}`);
}
export async function imageChoices() {
  return [...(await list('uploads', '/uploads')), ...(await list('assets/img', '/assets/img'))];
}
