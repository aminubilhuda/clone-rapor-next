import { Readable } from 'stream';
import type { ReadableStream as WebReadableStream } from 'stream/web';
import { NextRequest, NextResponse } from 'next/server';
import { requireTuAdmin } from '@/lib/actions/auth-guard';
import { restoreDatabaseFromFile, restoreDatabaseFromStream } from '@/lib/db-backup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/tu/backup/restore
 * - JSON `{ filename }` -> restore dari file backup di server (storage/backups/)
 * - multipart/form-data `file` -> restore dari file .sql atau .sql.gz yang diunggah
 */
export async function POST(req: NextRequest) {
  const authResult = await requireTuAdmin();
  if (authResult.error || !authResult.user) {
    return NextResponse.json({ error: 'Tidak memiliki akses' }, { status: 401 });
  }

  const contentType = req.headers.get('content-type') || '';

  try {
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const uploaded = formData.get('file');

      if (!(uploaded instanceof File) || uploaded.size === 0) {
        return NextResponse.json({ error: 'File backup tidak ditemukan atau kosong' }, { status: 400 });
      }

      const lowerName = uploaded.name.toLowerCase();
      const isGz = lowerName.endsWith('.sql.gz');
      const isSql = lowerName.endsWith('.sql');
      if (!isGz && !isSql) {
        return NextResponse.json(
          { error: 'Format file tidak didukung. Gunakan file .sql atau .sql.gz' },
          { status: 400 }
        );
      }

      const nodeStream = Readable.fromWeb(uploaded.stream() as unknown as WebReadableStream);
      const result = await restoreDatabaseFromStream(nodeStream, isGz);
      return NextResponse.json({ success: true, ...result });
    }

    const body = await req.json().catch(() => null);
    const filename = typeof body?.filename === 'string' ? body.filename : '';
    if (!filename) {
      return NextResponse.json({ error: 'Nama file backup wajib diisi' }, { status: 400 });
    }

    const result = await restoreDatabaseFromFile(filename);
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    console.error('Gagal restore database:', err);
    const message = err instanceof Error ? err.message : 'Gagal melakukan restore database';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
