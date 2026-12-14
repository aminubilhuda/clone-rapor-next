import { pool } from '@/lib/db';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { getSekolahWithFilter } from '@/lib/sekolah-helper';
import EkstraClient from './_components/ekstra-client';

async function getEkstra(tahun: number, semester: number) {
  try {
    const [rows]: any = await pool.query(`
      SELECT e.*, u.nama AS nama_pembina, pe.id_user AS pembina_user_id
      FROM eskul e
      LEFT JOIN pembina_eskul pe ON e.id_eskul = pe.id_eskul AND pe.tahun = ? AND pe.semester = ?
      LEFT JOIN users u ON pe.id_user = u.id_user
      ORDER BY e.id_eskul ASC
    `, [tahun, semester]);
    return rows;
  } catch (error) {
    console.error('Ekstra fetch error:', error);
    return [];
  }
}

async function getUsers() {
  try {
    const [rows]: any = await pool.query('SELECT id_user, nama, username FROM users WHERE deleted_at IS NULL ORDER BY nama ASC');
    return rows;
  } catch (error) {
    console.error('Users fetch error:', error);
    return [];
  }
}

async function getSiswa(tahun: number, semester: number) {
  try {
    const [rows]: any = await pool.query(`
      SELECT s.id_siswa, s.nisn, s.nama_siswa,
             MAX(k.id_kelas) AS id_kelas,
             MAX(k.nama_kelas) AS nama_kelas,
             MAX(t.tabjad) AS tingkat
      FROM siswa s
      LEFT JOIN siswa_kelas sk ON s.id_siswa = sk.id_siswa AND sk.tahun = ? AND sk.semester = ? AND sk.deleted_at IS NULL
      LEFT JOIN kelas k ON sk.id_kelas = k.id_kelas
      LEFT JOIN tingkat t ON k.id_tingkat = t.id_tingkat
      WHERE s.deleted_at IS NULL AND s.aktif = 1
      GROUP BY s.id_siswa, s.nisn, s.nama_siswa
      ORDER BY s.nama_siswa ASC
    `, [tahun, semester]);
    return rows;
  } catch (error) {
    console.error('Siswa fetch error:', error);
    return [];
  }
}

async function getSiswaEkstra(tahun: number, semester: number) {
  try {
    const [rows]: any = await pool.query(`
      SELECT se.*, s.nama_siswa, s.nisn,
             MAX(k.id_kelas) AS id_kelas,
             MAX(k.nama_kelas) AS nama_kelas,
             MAX(t.tabjad) AS tingkat
      FROM siswa_eskul se
      JOIN siswa s ON se.id_siswa = s.id_siswa
      LEFT JOIN siswa_kelas sk ON s.id_siswa = sk.id_siswa AND sk.tahun = se.tahun AND sk.semester = se.semester AND sk.deleted_at IS NULL
      LEFT JOIN kelas k ON sk.id_kelas = k.id_kelas
      LEFT JOIN tingkat t ON k.id_tingkat = t.id_tingkat
      WHERE se.tahun = ? AND se.semester = ?
      GROUP BY se.id_siswa_eskul, se.tahun, se.semester, se.id_eskul, se.id_siswa, se.predikat, se.keterangan, s.nama_siswa, s.nisn
      ORDER BY se.id_eskul, s.nama_siswa ASC
    `, [tahun, semester]);
    return rows;
  } catch (error) {
    console.error('Siswa ekstra fetch error:', error);
    return [];
  }
}

export default async function EkstraPage() {
  const session = await auth();
  if (!session?.user || (session.user.jabatan !== 1 && session.user.jabatan !== 2)) redirect('/login');
  const sekolah = await getSekolahWithFilter();
  const [ekstra, users, refSiswa, siswaEkstra] = await Promise.all([
    getEkstra(sekolah.tahun, sekolah.semester),
    getUsers(),
    getSiswa(sekolah.tahun, sekolah.semester),
    getSiswaEkstra(sekolah.tahun, sekolah.semester),
  ]);

  return (
    <div>
      <EkstraClient ekstra={ekstra} users={users} refSiswa={refSiswa} siswaEkstra={siswaEkstra} tahun={sekolah.tahun} semester={sekolah.semester} />
    </div>
  );
}
