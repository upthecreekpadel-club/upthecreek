import type { D1Database } from '@cloudflare/workers-types';
import type { CatalogRange, CatalogRangeRow, StorefrontPage } from '../../types/index.js';

const DEFAULT_RANGE: CatalogRange = {
  id: 'evergreen',
  name: 'Evergreen',
  storefrontPages: ['padel'],
  storefrontEnabled: true,
  partnerEnabled: true,
  sortOrder: 0,
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
};

function parseRangeRow(row: CatalogRangeRow): CatalogRange {
  return {
    id: row.id,
    name: row.name,
    storefrontPages: parseStorefrontPages(row.storefront_pages),
    storefrontEnabled: row.storefront_enabled === 1,
    partnerEnabled: row.partner_enabled === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function ensureRangeSchema(db: D1Database): Promise<void> {
  await db.prepare(`
    CREATE TABLE IF NOT EXISTS ranges (
      id                 TEXT PRIMARY KEY,
      name               TEXT NOT NULL,
      storefront_path    TEXT,
      storefront_pages   TEXT NOT NULL DEFAULT '["padel"]',
      storefront_enabled INTEGER NOT NULL DEFAULT 1,
      partner_enabled    INTEGER NOT NULL DEFAULT 1,
      sort_order         INTEGER NOT NULL DEFAULT 0,
      created_at         TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at         TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `).run();

  const columns = await db.prepare('PRAGMA table_info(ranges)').all<{ name: string }>();
  const columnNames = new Set((columns.results ?? []).map((column) => column.name));
  if (!columnNames.has('storefront_pages')) {
    await db.prepare(`ALTER TABLE ranges ADD COLUMN storefront_pages TEXT NOT NULL DEFAULT '["padel"]'`).run();
    if (columnNames.has('storefront_path')) {
      await db.prepare(`
        UPDATE ranges
        SET storefront_pages = CASE
          WHEN LOWER(TRIM(COALESCE(storefront_path, ''))) = 'pickle' THEN '["pickle"]'
          ELSE '["padel"]'
        END
      `).run();
    }
  }

  await db.prepare('CREATE INDEX IF NOT EXISTS idx_ranges_sort_order ON ranges(sort_order)').run();

  await db.prepare(`
    INSERT OR IGNORE INTO ranges (id, name, storefront_enabled, partner_enabled, sort_order)
    VALUES (?, ?, ?, ?, ?)
  `).bind(
    DEFAULT_RANGE.id,
    DEFAULT_RANGE.name,
    DEFAULT_RANGE.storefrontEnabled ? 1 : 0,
    DEFAULT_RANGE.partnerEnabled ? 1 : 0,
    DEFAULT_RANGE.sortOrder,
  ).run();
}

export async function listRanges(db: D1Database): Promise<CatalogRange[]> {
  await ensureRangeSchema(db);
  try {
    const result = await db
      .prepare('SELECT * FROM ranges ORDER BY sort_order ASC, created_at ASC, name ASC')
      .all<CatalogRangeRow>();
    const ranges = (result.results ?? []).map(parseRangeRow);
    return ranges.length > 0 ? ranges : [DEFAULT_RANGE];
  } catch {
    return [DEFAULT_RANGE];
  }
}

export async function listEnabledRangeIds(db: D1Database, channel: 'storefront' | 'partner'): Promise<string[]> {
  await ensureRangeSchema(db);
  const column = channel === 'storefront' ? 'storefront_enabled' : 'partner_enabled';
  try {
    const result = await db
      .prepare(`SELECT id FROM ranges WHERE ${column} = 1 ORDER BY sort_order ASC, created_at ASC`)
      .all<{ id: string }>();
    const ids = (result.results ?? []).map((row) => row.id);
    return ids.length > 0 ? ids : [DEFAULT_RANGE.id];
  } catch {
    return [DEFAULT_RANGE.id];
  }
}

export async function getRangeById(db: D1Database, id: string): Promise<CatalogRange | null> {
  await ensureRangeSchema(db);
  try {
    const row = await db
      .prepare('SELECT * FROM ranges WHERE id = ?')
      .bind(id)
      .first<CatalogRangeRow>();
    if (row) return parseRangeRow(row);
    return id === DEFAULT_RANGE.id ? DEFAULT_RANGE : null;
  } catch {
    return id === DEFAULT_RANGE.id ? DEFAULT_RANGE : null;
  }
}

function parseStorefrontPages(raw: string | null | undefined): StorefrontPage[] {
  if (raw === undefined || raw === null) return ['padel'];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ['padel'];
    return Array.from(new Set(parsed.filter((page): page is StorefrontPage => page === 'padel' || page === 'pickle')));
  } catch {
    return ['padel'];
  }
}

function normalizeStorefrontPages(value?: StorefrontPage[] | null): StorefrontPage[] {
  return Array.from(new Set((value ?? ['padel']).filter((page): page is StorefrontPage => page === 'padel' || page === 'pickle')));
}

export async function createRange(
  db: D1Database,
  data: {
    name: string;
    storefrontPages?: StorefrontPage[];
    storefrontEnabled?: boolean;
    partnerEnabled?: boolean;
    sortOrder?: number;
  },
): Promise<CatalogRange> {
  await ensureRangeSchema(db);
  const id = crypto.randomUUID();
  const storefrontPages = normalizeStorefrontPages(data.storefrontPages);
  const sortOrder = Number.isFinite(data.sortOrder ?? NaN) ? Math.round(data.sortOrder ?? 0) : 0;
  const storefrontEnabled = data.storefrontEnabled !== false;
  const partnerEnabled = data.partnerEnabled !== false;

  await db
    .prepare(`
      INSERT INTO ranges
        (id, name, storefront_pages, storefront_enabled, partner_enabled, sort_order, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `)
    .bind(id, data.name.trim(), JSON.stringify(storefrontPages), storefrontEnabled ? 1 : 0, partnerEnabled ? 1 : 0, sortOrder)
    .run();

  return {
    id,
    name: data.name.trim(),
    storefrontPages,
    storefrontEnabled,
    partnerEnabled,
    sortOrder,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export async function updateRange(
  db: D1Database,
  id: string,
  data: {
    name?: string;
    storefrontPages?: StorefrontPage[];
    storefrontEnabled?: boolean;
    partnerEnabled?: boolean;
    sortOrder?: number;
  },
): Promise<CatalogRange | null> {
  await ensureRangeSchema(db);
  const current = await getRangeById(db, id);
  if (!current && id !== DEFAULT_RANGE.id) return null;

  if (!current && id === DEFAULT_RANGE.id) {
    await db
      .prepare(`
        INSERT OR REPLACE INTO ranges
          (id, name, storefront_pages, storefront_enabled, partner_enabled, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
      `)
      .bind(
        DEFAULT_RANGE.id,
        DEFAULT_RANGE.name,
        JSON.stringify(normalizeStorefrontPages(data.storefrontPages)),
        data.storefrontEnabled !== false ? 1 : 0,
        data.partnerEnabled !== false ? 1 : 0,
        Number.isFinite(data.sortOrder ?? NaN) ? Math.round(data.sortOrder ?? 0) : 0,
      )
      .run();

    return getRangeById(db, id);
  }

  const name = data.name !== undefined ? data.name.trim() : current.name;
  const storefrontPages = data.storefrontPages !== undefined ? normalizeStorefrontPages(data.storefrontPages) : current.storefrontPages;
  const storefrontEnabled = data.storefrontEnabled ?? current.storefrontEnabled;
  const partnerEnabled = data.partnerEnabled ?? current.partnerEnabled;
  const sortOrder = data.sortOrder !== undefined ? Math.round(data.sortOrder) : current.sortOrder;

  await db
    .prepare(`
      UPDATE ranges
      SET name = ?, storefront_pages = ?, storefront_enabled = ?, partner_enabled = ?, sort_order = ?, updated_at = datetime('now')
      WHERE id = ?
    `)
    .bind(name, JSON.stringify(storefrontPages), storefrontEnabled ? 1 : 0, partnerEnabled ? 1 : 0, sortOrder, id)
    .run();

  return getRangeById(db, id);
}

export async function deleteRange(db: D1Database, id: string): Promise<boolean> {
  await ensureRangeSchema(db);
  if (id === DEFAULT_RANGE.id) return false;
  const result = await db
    .prepare('DELETE FROM ranges WHERE id = ?')
    .bind(id)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}
