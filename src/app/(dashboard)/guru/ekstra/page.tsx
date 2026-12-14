import { pool } from '@/lib/db';
import { auth } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { getSekolahWithFilter } from '@/lib/sekolah-helper';
import GuruEkstraDetail from './_components/guru-ekstra-detail';

interface PageProps {
  searchParams: Promise<{ id_eskul?: string }>;
}

async function getList(idUser: number) {
  const sekolah = await getSekolahWithFilter();
  const [rows]: any = await pool.query(`
    SELECT e.*, u.nama AS nama_pembina
    FROM pembina_eskul pe
    JOIN eskul e ON pe.id_eskul = e.id_eskul
    LEFT JOIN users u ON pe.id_user = u.id_user
    WHERE pe.id_user = ? AND pe.tahun = ? AND pe.semester = ?
    ORDER BY e.nama_eskul ASC
  `, [idUser, sekolah.tahun, sekolah.semester]);
  return { rows, sekolah };
}

async function getDetail(idEskul: number) {
  const sekolah = await getSekolahWithFilter();
  const [eskulRows]: any = await pool.query('SELECT * FROM eskul WHERE id_eskul = ?', [idEskul]);
  if (eskulRows.length === 0) return null;
  return { eskul: eskulRows[0], sekolah };
}

async function getSiswa(tahun: number, semester: number) {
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
}

async function getSiswaEkstra(tahun: number, semester: number) {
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
}

export default async function EkstraPage({ searchParams }: PageProps) {
  const session = await auth();
  if (!session?.user || session.user.jabatan !== 3) redirect('/login');

  const { id_eskul } = await searchParams;

  if (id_eskul) {
    const sekolah = await getSekolahWithFilter();
    const [data, refSiswa, siswaEkstra] = await Promise.all([
      getDetail(Number(id_eskul)),
      getSiswa(sekolah.tahun, sekolah.semester),
      getSiswaEkstra(sekolah.tahun, sekolah.semester),
    ]);
    if (!data) return <div className="text-red-500">Data tidak ditemukan.</div>;

    return (
      <GuruEkstraDetail
        eskul={data.eskul}
        siswa={refSiswa}
        siswaEkstra={siswaEkstra}
        tahun={sekolah.tahun}
        semester={sekolah.semester}
      />
    );
  }

  const data = await getList(session.user.id_user!);

  return (
    <div>
      <h4 className="text-xl font-semibold mb-6 text-[#1A1A2E]">Ekstrakurikuler</h4>

      <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)]">
        <div className="border-b border-[rgba(0,0,0,0.04)] px-6 py-4">
          <h3 className="font-semibold text-[#1A1A2E]">Daftar Ekstrakurikuler yang Dibina</h3>
        </div>
        <div className="p-4">
          {data.rows.length === 0 ? (
            <div className="text-center py-8 text-[#6B7280]">
              Anda belum memiliki ekstrakurikuler yang dibina.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[rgba(0,0,0,0.04)]">
                    <th className="text-left px-4 py-3 text-[#6B7280] text-xs uppercase tracking-wider font-medium">No</th>
                    <th className="text-left px-4 py-3 text-[#6B7280] text-xs uppercase tracking-wider font-medium">Ekstrakurikuler</th>
                    <th className="text-left px-4 py-3 text-[#6B7280] text-xs uppercase tracking-wider font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((e: any, i: number) => (
                    <tr key={e.id_eskul} className="border-b border-[rgba(0,0,0,0.03)] hover:bg-[#F8F9FB] transition-colors">
                      <td className="px-4 py-3">{i + 1}</td>
                      <td className="px-4 py-3 font-medium text-[#1A1A2E]">{e.nama_eskul}</td>
                      <td className="px-4 py-3">
                        <a
                          href={`/guru/ekstra?id_eskul=${e.id_eskul}`}
                          className="bg-[#F8F9FB] text-[#1A1A2E] px-3 py-1.5 rounded-xl text-xs font-medium hover:bg-[#F8F9FB]/80 border border-[rgba(0,0,0,0.08)] transition-all active:scale-[0.98]"
                        >
                          Lihat Peserta
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
