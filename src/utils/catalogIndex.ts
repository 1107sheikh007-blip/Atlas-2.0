import allTestsCatalog from '../data/allTestsCatalog.json';
import { DiagnosticTestItem } from '../types';

const normalizeCatalogKey = (val: string): string =>
  val.toLowerCase().replace(/[^a-z0-9]/g, '');

const catalogList = allTestsCatalog as DiagnosticTestItem[];

const byId = new Map<string, DiagnosticTestItem>();
const byExactLower = new Map<string, DiagnosticTestItem>();
const byNormalized = new Map<string, DiagnosticTestItem>();

for (const item of catalogList) {
  if (item.id && !byId.has(item.id)) {
    byId.set(item.id, item);
  }
  const lower = (item.name || '').trim().toLowerCase();
  if (lower && !byExactLower.has(lower)) {
    byExactLower.set(lower, item);
  }
  const norm = normalizeCatalogKey(item.name || '');
  if (norm && !byNormalized.has(norm)) {
    byNormalized.set(norm, item);
  }
}

/**
 * O(1) lookup against the 1,170-test diagnostic catalog by ID or normalized name.
 * Replaces repeated O(N) regex scans during 10-second cloud sync sanitization.
 */
export function findCatalogTest(nameOrId?: string): DiagnosticTestItem | undefined {
  const raw = String(nameOrId || '').trim();
  if (!raw) return undefined;

  const idHit = byId.get(raw);
  if (idHit) return idHit;

  const lower = raw.toLowerCase();
  const exactHit = byExactLower.get(lower);
  if (exactHit) return exactHit;

  const norm = normalizeCatalogKey(raw);
  if (!norm) return undefined;
  return byNormalized.get(norm);
}

/**
 * Resolves standard test MRP price from the indexed catalog without allocating O(N) scans.
 */
export function findCatalogTestPrice(testName: string, fallback = 1000): number {
  const found = findCatalogTest(testName);
  return found ? Number(found.price) || fallback : fallback;
}
