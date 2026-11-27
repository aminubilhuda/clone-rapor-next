import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import zlib from 'zlib';
import { Readable, Transform } from 'stream';
import mysql from 'mysql2/promise';
import { pool } from './db';

export const BACKUP_DIR = path.join(process.cwd(), 'storage', 'backups');
const BATCH_SIZE = 500;
const FILENAME_REGEX = /^backup-[a-zA-Z0-9_-]+-\d{8}-\d{6}\.sql(\.gz)?$/;

export interface TableStat {
  name: string;
  type: 'BASE TABLE' | 'VIEW';
  rows: number;
  sizeBytes: number;
}

export interface DatabaseStats {
  databaseName: string;
  tableCount: number;
  totalRows: number;
  totalSizeBytes: number;
}

export interface BackupFileInfo {
  filename: string;
  sizeBytes: number;
  createdAt: string;
  compressed: boolean;
}

/**
 * Validasi nama file backup agar aman dari path traversal.
 */
export function isValidBackupFilename(filename: string): boolean {
  if (!filename || filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
    return false;
  }
  return FILENAME_REGEX.test(filename);
}

/**
 * Resolve path file backup di dalam BACKUP_DIR dengan validasi ketat.
 */
export function resolveBackupPath(filename: string): string | null {
  if (!isValidBackupFilename(filename)) return null;
  const resolved = path.resolve(BACKUP_DIR, filename);
  const base = path.resolve(BACKUP_DIR);
  if (!resolved.startsWith(base + path.sep)) return null;
  return resolved;
}

/**
 * Format nama file backup berdasarkan nama database dan timestamp lokal.
 */
export function buildBackupFilename(dbName: string, compressed: boolean, now = new Date()): string {
  const safeDb = (dbName || 'database').replace(/[^a-zA-Z0-9_-]/g, '_');
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const timePart = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `backup-${safeDb}-${datePart}-${timePart}.sql${compressed ? '.gz' : ''}`;
}

/**
 * Escape identifier MySQL (nama tabel/kolom) dengan backtick.
 */
export function escapeIdentifier(name: string): string {
  return `\`${name.replace(/`/g, '``')}\``;
}

/**
 * Format satu nilai JS/MySQL menjadi literal SQL yang aman.
 */
export function formatSqlValue(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'boolean') return value ? '1' : '0';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : 'NULL';
  }
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return 'NULL';
    const pad = (n: number) => String(n).padStart(2, '0');
    const formatted =
      `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} ` +
      `${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`;
    return `'${formatted}'`;
  }
  if (Buffer.isBuffer(value)) {
    return `0x${value.toString('hex')}`;
  }
  if (typeof value === 'object') {
    return mysql.escape(JSON.stringify(value));
  }
  return mysql.escape(String(value));
}

/**
 * Bentuk statement INSERT INTO ... VALUES ... untuk sekumpulan baris.
 */
export function buildInsertStatement(
  tableName: string,
  columns: string[],
  rows: Record<string, unknown>[]
): string {
  if (rows.length === 0 || columns.length === 0) return '';
  const colsSql = columns.map(escapeIdentifier).join(', ');
  const valuesSql = rows
    .map((row) => {
      const vals = columns.map((col) => formatSqlValue(row[col]));
      return `(${vals.join(', ')})`;
    })
    .join(',\n');
  return `INSERT INTO ${escapeIdentifier(tableName)} (${colsSql}) VALUES\n${valuesSql};\n`;
}

/**
 * Header awal file dump SQL.
 */
export function buildDumpHeader(dbName: string, generatedAt = new Date()): string {
  return [
    `-- ============================================================`,
    `-- Backup Database: ${dbName}`,
    `-- Dibuat pada    : ${generatedAt.toISOString()}`,
    `-- Aplikasi       : clone-rapor-next`,
    `-- ============================================================`,
    ``,
    `SET NAMES utf8mb4;`,
    `SET time_zone = '+07:00';`,
    `SET FOREIGN_KEY_CHECKS = 0;`,
    `SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';`,
    ``,
  ].join('\n');
}

/**
 * Footer akhir file dump SQL.
 */
export function buildDumpFooter(): string {
  return `\nSET FOREIGN_KEY_CHECKS = 1;\n-- Backup selesai\n`;
}

/**
 * Ambil statistik ringkas database aktif.
 */
export async function getDatabaseStats(): Promise<DatabaseStats> {
  const dbName = process.env.DB_NAME || '';
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT TABLE_NAME, TABLE_TYPE, TABLE_ROWS, DATA_LENGTH, INDEX_LENGTH
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ?
     ORDER BY TABLE_NAME ASC`,
    [dbName]
  );

  let totalRows = 0;
  let totalSizeBytes = 0;
  for (const r of rows) {
    totalRows += Number(r.TABLE_ROWS) || 0;
    totalSizeBytes += (Number(r.DATA_LENGTH) || 0) + (Number(r.INDEX_LENGTH) || 0);
  }

  return {
    databaseName: dbName,
    tableCount: rows.length,
    totalRows,
    totalSizeBytes,
  };
}

/**
 * Pastikan direktori storage/backups tersedia dan kembalikan daftar file backup.
 */
export async function listBackupFiles(): Promise<BackupFileInfo[]> {
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
  const entries = await fsp.readdir(BACKUP_DIR, { withFileTypes: true });
  const files: BackupFileInfo[] = [];

  for (const entry of entries) {
    if (!entry.isFile() || !isValidBackupFilename(entry.name)) continue;
    const fullPath = path.join(BACKUP_DIR, entry.name);
    const stat = await fsp.stat(fullPath);
    files.push({
      filename: entry.name,
      sizeBytes: stat.size,
      createdAt: stat.mtime.toISOString(),
      compressed: entry.name.endsWith('.gz'),
    });
  }

  files.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return files;
}

/**
 * Stream isi dump SQL ke fungsi writer secara bertahap (konsisten dalam transaksi).
 */
export async function streamDatabaseDump(writeChunk: (chunk: string) => Promise<void> | void): Promise<void> {
  const dbName = process.env.DB_NAME || '';
  const conn = await pool.getConnection();

  try {
    await conn.query('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
    await conn.beginTransaction();

    await writeChunk(buildDumpHeader(dbName));

    const [tableRows] = await conn.query<mysql.RowDataPacket[]>(
      `SELECT TABLE_NAME, TABLE_TYPE
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ?
       ORDER BY TABLE_TYPE ASC, TABLE_NAME ASC`,
      [dbName]
    );

    const baseTables = tableRows.filter((t) => t.TABLE_TYPE === 'BASE TABLE');
    const views = tableRows.filter((t) => t.TABLE_TYPE === 'VIEW');

    for (const tbl of baseTables) {
      const tableName = String(tbl.TABLE_NAME);
      const escaped = escapeIdentifier(tableName);

      const [createRows] = await conn.query<mysql.RowDataPacket[]>(`SHOW CREATE TABLE ${escaped}`);
      const createSql = createRows[0]?.['Create Table'];
      if (!createSql) continue;

      await writeChunk(`\n-- ----------------------------\n`);
      await writeChunk(`-- Struktur tabel ${escaped}\n`);
      await writeChunk(`-- ----------------------------\n`);
      await writeChunk(`DROP TABLE IF EXISTS ${escaped};\n`);
      await writeChunk(`${createSql};\n\n`);

      let offset = 0;
      let columns: string[] | null = null;
      let hasWrittenDataHeader = false;

      while (true) {
        const [dataRows, fields] = await conn.query<mysql.RowDataPacket[]>(
          `SELECT * FROM ${escaped} LIMIT ? OFFSET ?`,
          [BATCH_SIZE, offset]
        );

        if (dataRows.length === 0) break;

        if (!columns) {
          columns = (fields as mysql.FieldPacket[]).map((f) => f.name);
        }

        if (!hasWrittenDataHeader) {
          await writeChunk(`-- Data tabel ${escaped}\n`);
          hasWrittenDataHeader = true;
        }

        await writeChunk(buildInsertStatement(tableName, columns, dataRows));

        if (dataRows.length < BATCH_SIZE) break;
        offset += BATCH_SIZE;
      }
    }

    for (const v of views) {
      const viewName = String(v.TABLE_NAME);
      const escaped = escapeIdentifier(viewName);
      const [createRows] = await conn.query<mysql.RowDataPacket[]>(`SHOW CREATE VIEW ${escaped}`);
      const createSql = createRows[0]?.['Create View'];
      if (!createSql) continue;

      await writeChunk(`\n-- ----------------------------\n`);
      await writeChunk(`-- Struktur view ${escaped}\n`);
      await writeChunk(`-- ----------------------------\n`);
      await writeChunk(`DROP VIEW IF EXISTS ${escaped};\n`);
      await writeChunk(`${createSql};\n`);
    }

    await writeChunk(buildDumpFooter());
    await conn.commit();
  } catch (err) {
    try {
      await conn.rollback();
    } catch {}
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Buat ReadableStream web untuk langsung diunduh oleh browser.
 */
export function createBackupWebStream(compressed: boolean): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const gzip = compressed ? zlib.createGzip({ level: zlib.constants.Z_DEFAULT_COMPRESSION }) : null;

  return new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const safeClose = () => {
        if (!closed) {
          closed = true;
          controller.close();
        }
      };
      const safeError = (err: unknown) => {
        if (!closed) {
          closed = true;
          controller.error(err);
        }
      };

      if (gzip) {
        gzip.on('data', (chunk: Buffer) => controller.enqueue(new Uint8Array(chunk)));
        gzip.on('end', safeClose);
        gzip.on('error', safeError);
      }

      const writeChunk = async (chunk: string) => {
        if (gzip) {
          const ok = gzip.write(chunk, 'utf8');
          if (!ok) {
            await new Promise<void>((resolve) => gzip.once('drain', resolve));
          }
        } else {
          controller.enqueue(encoder.encode(chunk));
        }
      };

      streamDatabaseDump(writeChunk)
        .then(() => {
          if (gzip) {
            gzip.end();
          } else {
            safeClose();
          }
        })
        .catch((err) => {
          if (gzip) gzip.destroy();
          safeError(err);
        });
    },
  });
}

/**
 * Simpan backup database ke direktori storage/backups/ di server.
 */
export async function createServerBackupFile(compressed = true): Promise<BackupFileInfo> {
  await fsp.mkdir(BACKUP_DIR, { recursive: true });
  const dbName = process.env.DB_NAME || 'database';
  const filename = buildBackupFilename(dbName, compressed);
  const targetPath = path.join(BACKUP_DIR, filename);

  const fileStream = fs.createWriteStream(targetPath);
  const outStream: Transform | fs.WriteStream = compressed
    ? zlib.createGzip({ level: zlib.constants.Z_DEFAULT_COMPRESSION })
    : fileStream;

  if (compressed && outStream !== fileStream) {
    outStream.pipe(fileStream);
  }

  const finishPromise = new Promise<void>((resolve, reject) => {
    fileStream.on('finish', resolve);
    fileStream.on('error', reject);
    if (outStream !== fileStream) {
      outStream.on('error', reject);
    }
  });

  try {
    await streamDatabaseDump(async (chunk) => {
      const ok = outStream.write(chunk, 'utf8');
      if (!ok) {
        await new Promise<void>((resolve) => outStream.once('drain', resolve));
      }
    });
    outStream.end();
    await finishPromise;
  } catch (err) {
    outStream.destroy();
    fileStream.destroy();
    await fsp.unlink(targetPath).catch(() => {});
    throw err;
  }

  const stat = await fsp.stat(targetPath);
  return {
    filename,
    sizeBytes: stat.size,
    createdAt: stat.mtime.toISOString(),
    compressed,
  };
}

export interface RestoreResult {
  executedStatements: number;
  durationMs: number;
}

/**
 * Parser bertahap untuk memecah stream SQL menjadi statement-statement individual
 * dengan menghormati string literal, backtick, dan komentar SQL.
 */
export function createSqlStatementSplitter() {
  let buffer = '';
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inLineComment = false;
  let inBlockComment = false;
  let escapeNext = false;

  const isMeaningfulSql = (stmt: string): boolean => {
    const cleaned = stmt
      .replace(/\/\*[\s\S]*?\*\//g, (m) => (m.startsWith('/*!') ? m : ''))
      .replace(/^\s*(--.*|#.*)$/gm, '')
      .trim();
    return cleaned.length > 0;
  };

  function feed(chunk: string): string[] {
    const statements: string[] = [];
    for (let i = 0; i < chunk.length; i++) {
      const ch = chunk[i];
      const next = i + 1 < chunk.length ? chunk[i + 1] : '';

      if (inLineComment) {
        buffer += ch;
        if (ch === '\n') {
          inLineComment = false;
        }
        continue;
      }

      if (inBlockComment) {
        buffer += ch;
        if (ch === '*' && next === '/') {
          buffer += next;
          i++;
          inBlockComment = false;
        }
        continue;
      }

      if (inSingle) {
        buffer += ch;
        if (escapeNext) {
          escapeNext = false;
        } else if (ch === '\\') {
          escapeNext = true;
        } else if (ch === "'") {
          inSingle = false;
        }
        continue;
      }

      if (inDouble) {
        buffer += ch;
        if (escapeNext) {
          escapeNext = false;
        } else if (ch === '\\') {
          escapeNext = true;
        } else if (ch === '"') {
          inDouble = false;
        }
        continue;
      }

      if (inBacktick) {
        buffer += ch;
        if (ch === '`') {
          inBacktick = false;
        }
        continue;
      }

      // Di luar string/komentar
      if (ch === '-' && next === '-') {
        const after = i + 2 < chunk.length ? chunk[i + 2] : '';
        if (after === ' ' || after === '\t' || after === '\r' || after === '\n' || after === '') {
          inLineComment = true;
          buffer += ch;
          continue;
        }
      }

      if (ch === '#') {
        inLineComment = true;
        buffer += ch;
        continue;
      }

      if (ch === '/' && next === '*') {
        inBlockComment = true;
        buffer += ch + next;
        i++;
        continue;
      }

      if (ch === "'") {
        inSingle = true;
        buffer += ch;
        continue;
      }

      if (ch === '"') {
        inDouble = true;
        buffer += ch;
        continue;
      }

      if (ch === '`') {
        inBacktick = true;
        buffer += ch;
        continue;
      }

      if (ch === ';') {
        const stmt = buffer.trim();
        buffer = '';
        if (stmt && isMeaningfulSql(stmt)) {
          statements.push(stmt);
        }
        continue;
      }

      buffer += ch;
    }
    return statements;
  }

  function flush(): string[] {
    const stmt = buffer.trim();
    buffer = '';
    if (stmt && isMeaningfulSql(stmt)) {
      return [stmt];
    }
    return [];
  }

  return { feed, flush };
}

/**
 * Restore database dari stream (.sql atau .sql.gz).
 */
export async function restoreDatabaseFromStream(
  inputStream: Readable,
  compressed: boolean
): Promise<RestoreResult> {
  const startedAt = Date.now();
  const conn = await pool.getConnection();
  const source: Readable = compressed ? inputStream.pipe(zlib.createGunzip()) : inputStream;
  source.setEncoding('utf8');

  const splitter = createSqlStatementSplitter();
  let executedStatements = 0;

  try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');

    for await (const chunk of source) {
      const statements = splitter.feed(String(chunk));
      for (const stmt of statements) {
        await conn.query(stmt);
        executedStatements++;
      }
    }

    const tail = splitter.flush();
    for (const stmt of tail) {
      await conn.query(stmt);
      executedStatements++;
    }
  } finally {
    try {
      await conn.query('SET FOREIGN_KEY_CHECKS = 1');
    } catch {}
    conn.release();
  }

  return {
    executedStatements,
    durationMs: Date.now() - startedAt,
  };
}

/**
 * Restore database dari file backup yang tersimpan di storage/backups/.
 */
export async function restoreDatabaseFromFile(filename: string): Promise<RestoreResult> {
  const filePath = resolveBackupPath(filename);
  if (!filePath) {
    throw new Error('Nama file backup tidak valid');
  }
  const stat = await fsp.stat(filePath);
  if (!stat.isFile()) {
    throw new Error('File backup tidak ditemukan');
  }
  const compressed = filename.endsWith('.gz');
  const fileStream = fs.createReadStream(filePath);
  return restoreDatabaseFromStream(fileStream, compressed);
}
