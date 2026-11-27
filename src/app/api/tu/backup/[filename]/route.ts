import fs from 'fs';
import fsp from 'fs/promises';
import { Readable } from 'stream';
import { NextRequest, NextResponse } from 'next/server';
import { requireTuAdmin } from '@/lib/actions/auth-guard';
import { resolveBackupPath } from '@/lib/db-backup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type RouteContext = { params: Promise<{ filename: string }> };

export async function GET(_req: NextRequest, context: RouteContext) {
  const authResult = await requireTuAdmin();
  if (authResult.error || !authResult.user) {
    return NextResponse.json({ error: 'Tidak memiliki akses' }, { status: 401 });
  }

  const { filename } = await context.params;
  const filePath = resolveBackupPath(filename);
  if (!filePath) {
    return NextResponse.json({ error: 'Nama file backup tidak valid' }, { status: 400 });
  }

  try {
    const stat = await fsp.stat(filePath);
    if (!stat.isFile()) {
      return NextResponse.json({ error: 'File backup tidak ditemukan' }, { status: 404 });
    }

    const nodeStream = fs.createReadStream(filePath);
    const webStream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
    const compressed = filename.endsWith('.gz');

    return new Response(webStream, {
      status: 200,
      headers: {
        'Content-Type': compressed ? 'application/gzip' : 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': String(stat.size),
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ error: 'File backup tidak ditemukan' }, { status: 404 });
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const authResult = await requireTuAdmin();
  if (authResult.error || !authResult.user) {
    return NextResponse.json({ error: 'Tidak memiliki akses' }, { status: 401 });
  }

  const { filename } = await context.params;
  const filePath = resolveBackupPath(filename);
  if (!filePath) {
    return NextResponse.json({ error: 'Nama file backup tidak valid' }, { status: 400 });
  }

  try {
    await fsp.unlink(filePath);
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'File backup tidak ditemukan' }, { status: 404 });
  }
}
