import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { requireTuAdmin } from '@/lib/actions/auth-guard';
import { JABATAN, SEKOLAH_ID } from '@/lib/constants';
import { pool, withTransaction } from '@/lib/db';
import { getRequestOrigin } from '@/lib/url-helper';
import {
  generateKartuPegawaiPdf,
  generateRandomPassword,
  type KartuPegawaiItem,
} from '@/lib/pdf-templates/kartu-pegawai-pdfmake';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const authResult = await requireTuAdmin();
  if (authResult.error || !authResult.user) {
    return NextResponse.json({ error: 'Tidak memiliki akses' }, { status: 401 });
  }

  let body: { userIds?: unknown; mode?: unknown; customPassword?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Format permintaan tidak valid' }, { status: 400 });
  }

  const rawIds = Array.isArray(body.userIds) ? body.userIds : [];
  const userIds = Array.from(
    new Set(rawIds.map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0))
  );

  if (userIds.length === 0) {
    return NextResponse.json({ error: 'Pilih minimal satu pegawai untuk dicetak' }, { status: 400 });
  }
  if (userIds.length > 500) {
    return NextResponse.json({ error: 'Maksimal 500 pegawai per sekali cetak' }, { status: 400 });
  }

  const mode = body.mode === 'custom' ? 'custom' : 'random';
  const customPassword = typeof body.customPassword === 'string' ? body.customPassword.trim() : '';

  if (mode === 'custom' && (customPassword.length < 4 || customPassword.length > 64)) {
    return NextResponse.json(
      { error: 'Password default harus terdiri dari 4 sampai 64 karakter' },
      { status: 400 }
    );
  }

  try {
    const placeholders = userIds.map(() => '?').join(', ');
    const [userRows]: any = await pool.query(
      `SELECT u.id_user, u.nama, u.nip, u.username, u.jabatan, j.jabatan AS nama_jabatan
       FROM users u
       LEFT JOIN jabatan j ON u.jabatan = j.id_jabatan
       WHERE u.id_user IN (${placeholders}) AND u.deleted_at IS NULL
       ORDER BY u.nama ASC`,
      userIds
    );

    if (!Array.isArray(userRows) || userRows.length === 0) {
      return NextResponse.json({ error: 'Data pegawai tidak ditemukan' }, { status: 404 });
    }

    const actorJabatan = authResult.user.jabatan;
    const hasSuperAdmin = userRows.some((u: any) => Number(u.jabatan) === JABATAN.SUPER_ADMIN);
    if (hasSuperAdmin && actorJabatan !== JABATAN.SUPER_ADMIN) {
      return NextResponse.json(
        { error: 'Hanya super admin yang dapat mereset/mencetak kartu akun super admin' },
        { status: 403 }
      );
    }

    const sharedHash = mode === 'custom' ? await bcrypt.hash(customPassword, 10) : null;
    const updates: { id_user: number; hash: string }[] = [];
    const cards: KartuPegawaiItem[] = [];

    for (const u of userRows) {
      const plainPassword = mode === 'custom' ? customPassword : generateRandomPassword(8);
      const hash = sharedHash ?? (await bcrypt.hash(plainPassword, 10));
      updates.push({ id_user: Number(u.id_user), hash });
      cards.push({
        id_user: Number(u.id_user),
        nama: String(u.nama || '-'),
        jabatan: String(u.nama_jabatan || '-'),
        nip: String(u.nip || '-'),
        username: String(u.username || '-'),
        password: plainPassword,
      });
    }

    await withTransaction(async (conn) => {
      for (const item of updates) {
        await conn.query('UPDATE users SET password = ? WHERE id_user = ?', [item.hash, item.id_user]);
      }
    });

    const [sekolahRows]: any = await pool.query(
      'SELECT nama_sekolah, logo FROM sekolah WHERE id_sekolah = ? LIMIT 1',
      [SEKOLAH_ID]
    );
    const sekolah = {
      nama_sekolah: sekolahRows[0]?.nama_sekolah || 'E-Rapor Sekolah',
      logo: sekolahRows[0]?.logo || null,
    };

    const loginUrl = `${getRequestOrigin(req)}/login`;
    const pdfBuffer = await generateKartuPegawaiPdf(cards, sekolah, loginUrl);

    return new Response(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'inline; filename="kartu-akun-pegawai.pdf"',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('Cetak kartu pegawai error:', error);
    return NextResponse.json({ error: 'Gagal membuat kartu akun pegawai' }, { status: 500 });
  }
}
