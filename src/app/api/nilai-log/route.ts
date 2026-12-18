import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { pool } from '@/lib/db';
import { JABATAN } from '@/lib/constants';
import { getSekolahWithFilter } from '@/lib/sekolah-helper';
import {
  VALID_NILAI_LOG_JENIS,
  parseNilaiNumber,
  type NilaiLogItem,
  type NilaiLogJenis,
} from '@/lib/nilai-log';
import type { RowDataPacket } from 'mysql2';

export const dynamic = 'force-dynamic';

interface LogRow extends RowDataPacket {
  id_nilai_log: number;
  id_kelas: number;
  nama_kelas: string;
  id_mapel: number;
  nama_mapel: string;
  id_siswa: number;
  nama_siswa: string;
  nis: string | null;
  jenis: NilaiLogJenis;
  nilai_lama: string | number | null;
  nilai_baru: string | number | null;
  nama_guru: string | null;
  created_at: Date | string;
}

function toIso(value: Date | string): string {
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

export async function GET(req: NextRequest) {
  const session = await auth();
  const jabatan = session?.user?.jabatan;
  if (
    !session?.user ||
    (jabatan !== JABATAN.SUPER_ADMIN && jabatan !== JABATAN.TU_ADMIN && jabatan !== JABATAN.GURU)
  ) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const sekolah = await getSekolahWithFilter();
  const sp = req.nextUrl.searchParams;
  const idKelasParam = sp.get('id_kelas');
  const idSiswaParam = sp.get('id_siswa');
  const jenisParam = sp.get('jenis');
  const qParam = (sp.get('q') || '').trim();
  const limitRaw = Number(sp.get('limit') || 100);
  const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 100;

  const idKelas = idKelasParam ? Number(idKelasParam) : null;
  const idSiswa = idSiswaParam ? Number(idSiswaParam) : null;
  if (idKelasParam && (!Number.isInteger(idKelas) || (idKelas ?? 0) <= 0)) {
    return NextResponse.json({ error: 'Parameter kelas tidak valid' }, { status: 400 });
  }
  if (idSiswaParam && (!Number.isInteger(idSiswa) || (idSiswa ?? 0) <= 0)) {
    return NextResponse.json({ error: 'Parameter siswa tidak valid' }, { status: 400 });
  }

  let allowedKelasIds: number[] | null = null;
  if (jabatan === JABATAN.GURU) {
    const idUser = Number(session.user.id_user);
    const [kelasRows] = await pool.query<RowDataPacket[]>(
      `SELECT DISTINCT id_kelas FROM (
         SELECT id_kelas FROM kelas_wali
         WHERE id_user = ? AND tahun = ? AND semester = ? AND deleted_at IS NULL
         UNION
         SELECT id_kelas FROM mapel_kelas
         WHERE id_user = ? AND tahun = ? AND semester = ? AND deleted_at IS NULL
       ) AS allowed`,
      [idUser, sekolah.tahun, sekolah.semester, idUser, sekolah.tahun, sekolah.semester],
    );
    allowedKelasIds = kelasRows.map((r) => Number(r.id_kelas));
    if (allowedKelasIds.length === 0) {
      return NextResponse.json(
        { logs: [] },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    if (idKelas && !allowedKelasIds.includes(idKelas)) {
      return NextResponse.json({ error: 'Akses kelas ditolak' }, { status: 403 });
    }
  }

  const conditions: string[] = ['nl.tahun = ?', 'nl.semester = ?'];
  const params: unknown[] = [sekolah.tahun, sekolah.semester];

  if (idKelas) {
    conditions.push('nl.id_kelas = ?');
    params.push(idKelas);
  } else if (allowedKelasIds) {
    conditions.push(`nl.id_kelas IN (${allowedKelasIds.map(() => '?').join(',')})`);
    params.push(...allowedKelasIds);
  }

  if (idSiswa) {
    conditions.push('nl.id_siswa = ?');
    params.push(idSiswa);
  }

  if (jenisParam && jenisParam !== 'all' && VALID_NILAI_LOG_JENIS.includes(jenisParam as NilaiLogJenis)) {
    conditions.push('nl.jenis = ?');
    params.push(jenisParam);
  }

  if (qParam) {
    conditions.push('(s.nama_siswa LIKE ? OR m.nama_mapel LIKE ? OR u.nama LIKE ?)');
    const like = `%${qParam}%`;
    params.push(like, like, like);
  }

  params.push(limit);

  try {
    const [rows] = await pool.query<LogRow[]>(
      `SELECT
         nl.id_nilai_log,
         nl.id_kelas,
         k.nama_kelas,
         nl.id_mapel,
         m.nama_mapel,
         nl.id_siswa,
         s.nama_siswa,
         s.nis,
         nl.jenis,
         nl.nilai_lama,
         nl.nilai_baru,
         u.nama AS nama_guru,
         nl.created_at
       FROM nilai_log nl
       JOIN kelas k ON k.id_kelas = nl.id_kelas
       JOIN mapel m ON m.id_mapel = nl.id_mapel
       JOIN siswa s ON s.id_siswa = nl.id_siswa
       LEFT JOIN users u ON u.id_user = nl.id_user
       WHERE ${conditions.join(' AND ')}
       ORDER BY nl.created_at DESC, nl.id_nilai_log DESC
       LIMIT ?`,
      params,
    );

    const logs: NilaiLogItem[] = rows.map((r) => ({
      id_nilai_log: Number(r.id_nilai_log),
      id_kelas: Number(r.id_kelas),
      nama_kelas: r.nama_kelas || '-',
      id_mapel: Number(r.id_mapel),
      nama_mapel: r.nama_mapel || '-',
      id_siswa: Number(r.id_siswa),
      nama_siswa: r.nama_siswa || '-',
      nis: r.nis || null,
      jenis: r.jenis,
      nilai_lama: parseNilaiNumber(r.nilai_lama),
      nilai_baru: parseNilaiNumber(r.nilai_baru),
      nama_guru: r.nama_guru || 'Guru',
      created_at: toIso(r.created_at),
    }));

    return NextResponse.json(
      { logs },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error: any) {
    if (error?.code === 'ER_NO_SUCH_TABLE') {
      return NextResponse.json(
        { logs: [] },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    console.error('GET /api/nilai-log error:', error);
    return NextResponse.json(
      { error: 'Gagal memuat riwayat perubahan nilai' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
