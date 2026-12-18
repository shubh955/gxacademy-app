// Small factory for simple admin tables (categories, speakers, menus, redirects, pop-ups,
// badges, pages, live courses). Each route file is then two or three lines, and every
// create/update/delete is checked, validated and written to the audit log the same way.
import type { ZodObject, ZodRawShape } from 'zod';
import { db } from '@/lib/db';
import { handler, body, ok, apiAdmin, paramId, ApiError } from '@/lib/api';
import { audit } from '@/lib/audit';
import type { Area } from '@/lib/permissions';

type Row = Record<string, any>;
export interface CrudConfig {
  model: string; // Prisma delegate name, e.g. 'category'
  area: Area;
  entity: string; // name used in the audit log, e.g. 'category'
  schema: ZodObject<ZodRawShape>;
  orderBy?: Row | Row[];
  label?: (r: Row) => string;
  /** Change validated input before saving (e.g. sanitise, convert dates). Throw ApiError to refuse. */
  prepare?: (data: Row, id?: number) => Promise<Row> | Row;
  /** Run before a delete; throw ApiError to refuse. */
  beforeDelete?: (row: Row) => Promise<void> | void;
  noCreate?: boolean;
  noDelete?: boolean;
}

const model = (name: string) => (db as unknown as Record<string, any>)[name];

/** Turns a unique-constraint error into a field error the form can show. */
export function uniqueToFieldError(e: unknown): never {
  const err = e as { code?: string; meta?: { target?: string[] | string } };
  if (err?.code === 'P2002') {
    const t = err.meta?.target;
    const field = (Array.isArray(t) ? t[0] : String(t || '').replace(/^.*_(\w+)_key$/, '$1')) || 'slug';
    throw new ApiError(422, 'This value is already used. Please choose another.', { [field]: 'Already used' });
  }
  throw e;
}

export function crudCollection(c: CrudConfig) {
  const label = c.label || ((r: Row) => String(r.title ?? r.name ?? r.label ?? r.id));
  return {
    GET: handler(async () => {
      await apiAdmin(c.area);
      return ok({ rows: await model(c.model).findMany({ orderBy: c.orderBy || { id: 'asc' } }) });
    }),
    POST: handler(async (req: Request) => {
      const u = await apiAdmin(c.area, true);
      if (c.noCreate) throw new ApiError(405, 'New records cannot be added here.');
      let data: Row = await body(req, c.schema);
      if (c.prepare) data = await c.prepare(data);
      const row = await model(c.model).create({ data }).catch(uniqueToFieldError);
      await audit(u, 'create', c.entity, row.id, `Created ${c.entity} "${label(row)}"`, undefined, row);
      return ok({ row }, 201);
    }),
  };
}

export function crudItem(c: CrudConfig) {
  const label = c.label || ((r: Row) => String(r.title ?? r.name ?? r.label ?? r.id));
  const find = async (id: number) => {
    const row = await model(c.model).findUnique({ where: { id } });
    if (!row) throw new ApiError(404, 'Not found.');
    return row;
  };
  type Ctx = { params: Promise<{ id: string }> };
  return {
    GET: handler(async (_req: Request, ctx: Ctx) => {
      await apiAdmin(c.area);
      return ok({ row: await find(paramId((await ctx.params).id)) });
    }),
    PATCH: handler(async (req: Request, ctx: Ctx) => {
      const u = await apiAdmin(c.area, true);
      const id = paramId((await ctx.params).id);
      const before = await find(id);
      let data: Row = await body(req, c.schema.partial());
      if (c.prepare) data = await c.prepare(data, id);
      const row = await model(c.model).update({ where: { id }, data }).catch(uniqueToFieldError);
      await audit(u, 'update', c.entity, id, `Updated ${c.entity} "${label(row)}"`, before, row);
      return ok({ row });
    }),
    DELETE: handler(async (_req: Request, ctx: Ctx) => {
      const u = await apiAdmin(c.area, true);
      if (c.noDelete) throw new ApiError(405, 'This record cannot be deleted.');
      const id = paramId((await ctx.params).id);
      const before = await find(id);
      if (c.beforeDelete) await c.beforeDelete(before);
      await model(c.model).delete({ where: { id } });
      await audit(u, 'delete', c.entity, id, `Deleted ${c.entity} "${label(before)}"`, before);
      return ok();
    }),
  };
}
