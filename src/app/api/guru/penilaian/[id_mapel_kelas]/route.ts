import { auth } from '@/lib/auth';
import { pool } from '@/lib/db';
import { SEKOLAH_ID } from '@/lib/constants';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { hasNilaiChanged, parseNilaiNumber, type NilaiLogJenis } from '@/lib/nilai-log';

export const dynamic = 'force-dynamic';

interface Entry {
  id_siswa: number;
  id_tujuan: number;
  nilai: string;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id_mapel_kelas: string }> }
) {
  const session = await auth();
  if (!session?.user || session.user.jabatan !== 3) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id_mapel_kelas } = await params;
  const body = await req.json();
  const { detail, entries } = body as { detail: string; entries: Entry[] };

  // Determine table name
  const tableMap: Record<string, string> = {
    formatif: 'nilai_formatif',
    'sumatif-harian': 'nilai_sumatif_ph',
    'sumatif-ts': 'nilai_sumatif_ts',
    'sumatif-as': 'nilai_sumatif_as',
  };
  const tableName = tableMap[detail];
  if (!tableName) {
    return NextResponse.json({ error: 'Invalid detail type' }, { status: 400 });
  }

  // Get sekolah & mapel_kelas info
  const [sekolahRows]: any = await pool.query('SELECT * FROM sekolah WHERE id_sekolah = ?', [SEKOLAH_ID]);
  const sekolah = sekolahRows[0];

  const [mkRows]: any = await pool.query(
    'SELECT * FROM mapel_kelas WHERE id_mapel_kelas = ?',
    [id_mapel_kelas]
  );
  if (mkRows.length === 0) {
    return NextResponse.json({ error: 'Mapel kelas not found' }, { status: 404 });
  }
  const mk = mkRows[0];
  // Verifikasi bahwa guru ini memang pengampu mapel_kelas tersebut
  if (mk.id_user !== session.user.id_user) {
    return NextResponse.json({ error: 'Anda tidak berhak mengakses mapel ini' }, { status: 403 });
  }
  const idKelas = mk.id_kelas;
  const idMapel = mk.id_mapel;
  const tahun = sekolah.tahun;
  const semester = sekolah.semester;

  const tableConfig: Record<string, { pk: string; hasIdTujuan: boolean; hasNas: boolean; hasMiddle: boolean }> = {
    nilai_formatif: { pk: 'id_nilai_formatif', hasIdTujuan: true, hasNas: true, hasMiddle: true },
    nilai_sumatif_ph: { pk: 'id_nilai_sumatif_ph', hasIdTujuan: true, hasNas: false, hasMiddle: true },
    nilai_sumatif_ts: { pk: 'id_nilai_sumatif_ts', hasIdTujuan: false, hasNas: false, hasMiddle: false },
    nilai_sumatif_as: { pk: 'id_nilai_sumatif_as', hasIdTujuan: false, hasNas: false, hasMiddle: false },
  };
  const config = tableConfig[tableName];

  if (!Array.isArray(entries)) {
    return NextResponse.json({ error: 'Format data nilai tidak valid' }, { status: 400 });
  }
  for (const entry of entries) {
    const idSiswaEntry = Number(entry?.id_siswa);
    if (!Number.isInteger(idSiswaEntry) || idSiswaEntry <= 0) {
      return NextResponse.json({ error: 'Data siswa tidak valid pada salah satu baris nilai' }, { status: 400 });
    }

    if (config.hasIdTujuan) {
      const idTujuanEntry = Number(entry?.id_tujuan);
      if (!Number.isInteger(idTujuanEntry) || idTujuanEntry <= 0) {
        return NextResponse.json(
          { error: 'Tujuan pembelajaran wajib diisi untuk setiap baris nilai' },
          { status: 400 }
        );
      }
    }

    const nilaiRaw = entry?.nilai;
    if (nilaiRaw !== '' && nilaiRaw !== null && nilaiRaw !== undefined) {
      const nilaiCheck = Number(nilaiRaw);
      if (!Number.isFinite(nilaiCheck) || nilaiCheck < 0 || nilaiCheck > 100) {
        return NextResponse.json({ error: 'Nilai harus berupa angka 0-100' }, { status: 400 });
      }
    }
  }

  const pendingLogs: Array<{
    id_siswa: number;
    jenis: NilaiLogJenis;
    id_tujuan: number | null;
    nilai_lama: number | null;
    nilai_baru: number | null;
  }> = [];

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const entry of entries) {
      let where = 'tahun = ? AND semester = ? AND id_kelas = ? AND id_mapel = ? AND id_siswa = ?';
      const params: any[] = [tahun, semester, idKelas, idMapel, entry.id_siswa];
      if (config.hasIdTujuan) {
        where += ' AND id_tujuan = ?';
        params.push(entry.id_tujuan);
      }

      if (entry.nilai === '') {
        const [existingDel]: any = await conn.execute(
          `SELECT ${config.pk}, nilai FROM \`${tableName}\` WHERE ${where}`,
          params
        );
        if (existingDel.length > 0) {
          const nilaiLama = parseNilaiNumber(existingDel[0].nilai);
          if (hasNilaiChanged(nilaiLama, null)) {
            pendingLogs.push({
              id_siswa: Number(entry.id_siswa),
              jenis: detail as NilaiLogJenis,
              id_tujuan: config.hasIdTujuan ? Number(entry.id_tujuan) : null,
              nilai_lama: nilaiLama,
              nilai_baru: null,
            });
          }
          await conn.execute(`DELETE FROM \`${tableName}\` WHERE ${where}`, params);
        }
        continue;
      }

      const nilai = Math.round(parseFloat(entry.nilai) * 100) / 100;
      if (isNaN(nilai) || nilai < 0 || nilai > 100) {
        throw new Error(`Nilai tidak valid untuk siswa ${entry.id_siswa}: harus 0-100 (diterima: ${entry.nilai})`);
      }

      const [existing]: any = await conn.execute(
        `SELECT ${config.pk}, nilai FROM \`${tableName}\` WHERE ${where}`,
        params
      );

      if (existing.length > 0) {
        const nilaiLama = parseNilaiNumber(existing[0].nilai);
        let setClause = 'nilai = ?';
        const updateParams: any[] = [nilai];
        if (config.hasNas) {
          setClause += ', nas = 1';
        }
        updateParams.push(existing[0][config.pk]);
        await conn.execute(
          `UPDATE \`${tableName}\` SET ${setClause} WHERE ${config.pk} = ?`,
          updateParams
        );
        if (hasNilaiChanged(nilaiLama, nilai)) {
          pendingLogs.push({
            id_siswa: Number(entry.id_siswa),
            jenis: detail as NilaiLogJenis,
            id_tujuan: config.hasIdTujuan ? Number(entry.id_tujuan) : null,
            nilai_lama: nilaiLama,
            nilai_baru: nilai,
          });
        }
      } else {
        const cols: string[] = ['tahun', 'semester', 'id_kelas', 'id_mapel', 'id_siswa'];
        const vals: any[] = [tahun, semester, idKelas, idMapel, entry.id_siswa];
        if (config.hasIdTujuan) {
          cols.push('id_tujuan');
          vals.push(entry.id_tujuan);
        }
        cols.push('nilai');
        vals.push(nilai);
        if (config.hasNas) {
          cols.push('nas');
          vals.push(1);
        }
        if (config.hasMiddle) {
          cols.push('middle');
          vals.push(1);
        }
        await conn.execute(
          `INSERT INTO \`${tableName}\` (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
          vals
        );
        pendingLogs.push({
          id_siswa: Number(entry.id_siswa),
          jenis: detail as NilaiLogJenis,
          id_tujuan: config.hasIdTujuan ? Number(entry.id_tujuan) : null,
          nilai_lama: null,
          nilai_baru: nilai,
        });
      }
    }

    await conn.commit();

    // Sinkronkan nilaiAkhir ke nilai_mata_pelajaran:
    // - Saat save Sumatif AS: upsert untuk semua siswa yang punya nilai F/PH/AS
    // - Saat save Formatif atau Sumatif Harian: perbarui baris nilai_mata_pelajaran yang sudah ada
    //   agar revisi F/PH langsung tercermin di leger & rapor tanpa harus simpan ulang tab AS.
    if (detail === 'sumatif-as' || detail === 'formatif' || detail === 'sumatif-harian') {
      try {
        const [fmtRows]: any = await conn.query(
          'SELECT id_siswa, ROUND(AVG(nilai), 2) AS rata FROM nilai_formatif WHERE tahun=? AND semester=? AND id_kelas=? AND id_mapel=? GROUP BY id_siswa',
          [tahun, semester, idKelas, idMapel]
        );
        const [phRows]: any = await conn.query(
          'SELECT id_siswa, ROUND(AVG(nilai), 2) AS rata FROM nilai_sumatif_ph WHERE tahun=? AND semester=? AND id_kelas=? AND id_mapel=? GROUP BY id_siswa',
          [tahun, semester, idKelas, idMapel]
        );
        const [asRows]: any = await conn.query(
          'SELECT id_siswa, nilai FROM nilai_sumatif_as WHERE tahun=? AND semester=? AND id_kelas=? AND id_mapel=?',
          [tahun, semester, idKelas, idMapel]
        );

        const fmtMap = new Map<number, number>(fmtRows.map((r: any) => [r.id_siswa, parseFloat(r.rata)]));
        const phMap = new Map<number, number>(phRows.map((r: any) => [r.id_siswa, parseFloat(r.rata)]));
        const asMap = new Map<number, number>(asRows.map((r: any) => [r.id_siswa, parseFloat(r.nilai)]));

        const semuaSiswa = new Set<number>([...fmtMap.keys(), ...phMap.keys(), ...asMap.keys()]);

        for (const idSiswa of semuaSiswa) {
          const [existingNmp]: any = await conn.query(
            'SELECT id_nilai_mata_pelajaran, nilai FROM nilai_mata_pelajaran WHERE tahun=? AND semester=? AND id_kelas=? AND id_mapel=? AND id_siswa=?',
            [tahun, semester, idKelas, idMapel, idSiswa]
          );

          if (existingNmp.length === 0 && detail !== 'sumatif-as') {
            continue;
          }

          const nilaiF = fmtMap.get(idSiswa) || 0;
          const nilaiPH = phMap.get(idSiswa) || 0;
          const nilaiAS = asMap.get(idSiswa) || 0;
          const nilaiAkhir = Math.round(((nilaiF + nilaiPH + nilaiAS) / 3) * 100) / 100;

          if (existingNmp.length > 0) {
            const nilaiLama = parseNilaiNumber(existingNmp[0].nilai);
            await conn.query(
              'UPDATE nilai_mata_pelajaran SET nilai=? WHERE id_nilai_mata_pelajaran=?',
              [nilaiAkhir, existingNmp[0].id_nilai_mata_pelajaran]
            );
            if (hasNilaiChanged(nilaiLama, nilaiAkhir)) {
              pendingLogs.push({
                id_siswa: idSiswa,
                jenis: 'nilai-akhir',
                id_tujuan: null,
                nilai_lama: nilaiLama,
                nilai_baru: nilaiAkhir,
              });
            }
          } else {
            await conn.query(
              'INSERT INTO nilai_mata_pelajaran (tahun, semester, id_kelas, id_mapel, id_siswa, nilai) VALUES (?,?,?,?,?,?)',
              [tahun, semester, idKelas, idMapel, idSiswa, nilaiAkhir]
            );
            pendingLogs.push({
              id_siswa: idSiswa,
              jenis: 'nilai-akhir',
              id_tujuan: null,
              nilai_lama: null,
              nilai_baru: nilaiAkhir,
            });
          }
        }
      } catch (err: any) {
        console.error('Gagal menyimpan nilai akhir ke nilai_mata_pelajaran:', err);
        // Jangan throw — nilai sudah tersimpan di tabel asal, ini hanya bonus
      }
    }

    // Catat riwayat perubahan nilai ke nilai_log (hanya yang nilainya benar-benar berubah)
    if (pendingLogs.length > 0) {
      try {
        const logValues = pendingLogs.map((item) => [
          tahun,
          semester,
          idKelas,
          idMapel,
          item.id_siswa,
          item.jenis,
          item.id_tujuan,
          item.nilai_lama,
          item.nilai_baru,
          session.user.id_user,
        ]);
        await conn.query(
          `INSERT INTO nilai_log
            (tahun, semester, id_kelas, id_mapel, id_siswa, jenis, id_tujuan, nilai_lama, nilai_baru, id_user)
           VALUES ?`,
          [logValues]
        );
      } catch (logErr: any) {
        if (logErr?.code !== 'ER_NO_SUCH_TABLE') {
          console.error('Gagal mencatat nilai_log:', logErr);
        }
      }
    }

    revalidatePath(`/guru/penilaian/${id_mapel_kelas}`);
    revalidatePath('/guru/lager-nilai-kelas');
    revalidatePath('/guru/catatan-wali');
    revalidatePath('/guru/catatan-rapor');
    revalidatePath('/tu/laporan-pendidikan');
    revalidatePath('/tu/laporan-pendidikan/daftar-kumpulan-nilai');
    revalidatePath('/tu/laporan-pendidikan/daftar-rapor');
    revalidatePath('/siswa/nilai');

    return NextResponse.json(
      { success: true },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err: any) {
    await conn.rollback();
    console.error('Save penilaian error:', err);
    if (typeof err?.message === 'string' && err.message.startsWith('Nilai tidak valid')) {
      return NextResponse.json({ error: 'Nilai harus berupa angka 0-100' }, { status: 400 });
    }
    return NextResponse.json({ error: 'Gagal menyimpan data' }, { status: 500 });
  } finally {
    conn.release();
  }
}
