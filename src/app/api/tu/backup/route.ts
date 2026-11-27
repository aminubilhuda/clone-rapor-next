import { NextRequest, NextResponse } from 'next/server';
import { requireTuAdmin } from '@/lib/actions/auth-guard';
import {
  buildBackupFilename,
  createBackupWebStream,
  createServerBackupFile,
  getDatabaseStats,
  listBackupFiles,
} from '@/lib/db-backup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/tu/backup
 * - ?mode=list -> kembalikan statistik DB & daftar file backup di server
 * - default -> stream download langsung (.sql.gz atau .sql)
 */
export async function GET(req: NextRequest) {
  const authResult = await requireTuAdmin();
  if (authResult.error || !authResult.user) {
    return NextResponse.json({ error: 'Tidak memiliki akses' }, { status: 401 });
  }

  const mode = req.nextUrl.searchParams.get('mode');
  if (mode === 'list') {
    try {
      const [stats, files] = await Promise.all([getDatabaseStats(), listBackupFiles()]);
      return NextResponse.json({ stats, files });
    } catch (err) {
      console.error('Gagal mengambil daftar backup:', err);
      return NextResponse.json({ error: 'Gagal memuat data backup database' }, { status: 500 });
    }
  }

  const format = req.nextUrl.searchParams.get('format') === 'sql' ? 'sql' : 'gz';
  const compressed = format === 'gz';
  const filename = buildBackupFilename(process.env.DB_NAME || 'database', compressed);

  const stream = createBackupWebStream(compressed);
  return new Response(stream, {
    status: 200,
    headers: {
      'Content-Type': compressed ? 'application/gzip' : 'application/sql; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * POST /api/tu/backup
 * Buat file backup baru dan simpan di storage/backups/ server.
 */
export async function POST(req: NextRequest) {
  const authResult = await requireTuAdmin();
  if (authResult.error || !authResult.user) {
    return NextResponse.json({ error: 'Tidak memiliki akses' }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const compressed = body?.format !== 'sql';
    const file = await createServerBackupFile(compressed);
    return NextResponse.json({ success: true, file });
  } catch (err) {
    console.error('Gagal membuat backup database:', err);
    const code = (err as NodeJS.ErrnoException)?.code;
    const message =
      code === 'EACCES'
        ? 'Izin tulis folder storage/backups ditolak (EACCES). Sesuaikan kepemilikan folder storage.'
        : 'Gagal membuat backup database';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
