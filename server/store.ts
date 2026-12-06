import fs from 'node:fs/promises';
import path from 'node:path';
import type { IntelDatabase } from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'intel-store.json');

function assertConfinedPath(targetPath: string): void {
  if (!targetPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid storage path outside data directory');
  }
}

export function createEmptyDatabase(): IntelDatabase {
  return {
    competitors: [],
    changes: [],
    strategicBrief: null,
    lastUpdated: new Date().toISOString(),
  };
}

export async function readDatabase(): Promise<IntelDatabase> {
  assertConfinedPath(STORE_PATH);
  try {
    const raw = await fs.readFile(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as IntelDatabase;
    return {
      competitors: Array.isArray(parsed.competitors) ? parsed.competitors : [],
      changes: Array.isArray(parsed.changes) ? parsed.changes : [],
      strategicBrief: parsed.strategicBrief ?? null,
      lastUpdated: parsed.lastUpdated ?? new Date().toISOString(),
    };
  } catch (err: unknown) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'ENOENT') {
      const empty = createEmptyDatabase();
      await writeDatabase(empty);
      return empty;
    }
    throw err;
  }
}

export async function writeDatabase(db: IntelDatabase): Promise<void> {
  assertConfinedPath(STORE_PATH);
  await fs.mkdir(DATA_DIR, { recursive: true });
  const payload: IntelDatabase = {
    ...db,
    lastUpdated: new Date().toISOString(),
  };
  const tempPath = path.resolve(DATA_DIR, `intel-store.${Date.now()}.tmp`);
  assertConfinedPath(tempPath);
  await fs.writeFile(tempPath, JSON.stringify(payload, null, 2), 'utf-8');
  await fs.rename(tempPath, STORE_PATH);
}
