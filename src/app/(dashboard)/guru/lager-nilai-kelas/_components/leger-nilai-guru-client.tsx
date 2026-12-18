'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import RiwayatNilaiDrawer from '@/components/ui/riwayat-nilai-drawer';

interface LegerRow {
  id: number;
  id_kelas: number;
  id_mapel: number;
  id_siswa: number;
  nilai_akhir: string;
  nama_siswa: string;
  nis: string;
  nisn: string;
  nama_mapel: string;
  singkatan: string;
  urut: number;
}

interface NilaiKelas {
  id_siswa: number;
  nilai: string;
}

interface RekapPresensi {
  id_siswa: number;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
}

export default function LegerGuruClient({
  data,
  idKelas,
  namaKelas,
  refNilaiKelas,
  rekapPresensi,
}: {
  data: LegerRow[];
  idKelas: number;
  namaKelas: string;
  refNilaiKelas: NilaiKelas[];
  rekapPresensi: RekapPresensi[];
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [logOpen, setLogOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('nama');
  const students = useMemo(() => {
    const seen = new Set<number>();
    return data
      .filter((r) => {
        if (seen.has(r.id_siswa)) return false;
        seen.add(r.id_siswa);
        return true;
      })
      .map((r) => ({
        id_siswa: r.id_siswa,
        nama_siswa: r.nama_siswa,
        nis: r.nis,
        nisn: r.nisn,
      }));
  }, [data]);

  const mapels = useMemo(() => {
    const seen = new Set<number>();
    return data
      .filter((r) => {
        if (seen.has(r.id_mapel)) return false;
        seen.add(r.id_mapel);
        return true;
      })
      .map((r) => ({
        id_mapel: r.id_mapel,
        nama_mapel: r.nama_mapel,
        singkatan: r.singkatan,
        urut: r.urut,
      }))
      .sort((a, b) => a.urut - b.urut);
  }, [data]);

  const nilaiLookup = useMemo(() => {
    const map: Record<string, string> = {};
    data.forEach((r) => {
      map[`${r.id_siswa}_${r.id_mapel}`] = r.nilai_akhir;
    });
    return map;
  }, [data]);

  const nilaiKelasLookup = useMemo(() => {
    const map: Record<string, string> = {};
    refNilaiKelas.forEach((r) => {
      map[r.id_siswa] = r.nilai;
    });
    return map;
  }, [refNilaiKelas]);

  const presensiLookup = useMemo(() => {
    const map: Record<number, RekapPresensi> = {};
    rekapPresensi.forEach((r) => {
      map[r.id_siswa] = r;
    });
    return map;
  }, [rekapPresensi]);

  const rankedStudents = useMemo(() => {
    const withAvg = students.map((s) => ({
      ...s,
      avg: parseFloat(nilaiKelasLookup[s.id_siswa]) || 0,
    }));
    withAvg.sort((a, b) => b.avg - a.avg);
    const ranked: (typeof withAvg[number] & { rank: number })[] = [];
    let currentRank = 0;
    let prevAvg = -1;
    for (let i = 0; i < withAvg.length; i++) {
      const s = withAvg[i];
      if (s.avg !== prevAvg) {
        currentRank = i + 1;
        prevAvg = s.avg;
      }
      ranked.push({ ...s, rank: currentRank });
    }
    return ranked;
  }, [students, nilaiKelasLookup]);

  function handleExportExcel() {
    if (!mapels.length) return;

    const sorted = [...students].sort((a, b) =>
      a.nama_siswa.localeCompare(b.nama_siswa)
    );

    const header = [
      'No', 'Nama Siswa', 'NIS', 'NISN',
      ...mapels.map((m) => m.nama_mapel),
      'Rata-rata', 'Rank', 'Hadir', 'Sakit', 'Izin', 'Alpa',
    ];
    const rows = sorted.map((s, i) => {
      const pres = presensiLookup[s.id_siswa];
      return [
        i + 1,
        s.nama_siswa,
        s.nis,
        s.nisn,
        ...mapels.map((m) => nilaiLookup[`${s.id_siswa}_${m.id_mapel}`] || ''),
        nilaiKelasLookup[s.id_siswa] ? parseFloat(nilaiKelasLookup[s.id_siswa]).toFixed(2) : '',
        rankedStudents.find((r) => r.id_siswa === s.id_siswa)?.rank || '',
        pres?.hadir || 0,
        pres?.sakit || 0,
        pres?.izin || 0,
        pres?.alpa || 0,
      ];
    });

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    ws['!cols'] = [
      { wch: 5 }, { wch: 30 }, { wch: 15 }, { wch: 15 },
      ...mapels.map(() => ({ wch: 10 })),
      { wch: 12 }, { wch: 6 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 },
    ];
    XLSX.utils.book_append_sheet(wb, ws, 'Leger');
    XLSX.writeFile(wb, `Leger_Nilai_${namaKelas.replace(/\s+/g, '_')}.xlsx`);
  }

  const visibleStudents = rankedStudents
    .filter(s => `${s.nama_siswa} ${s.nis || ''} ${s.nisn || ''}`.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => sort === 'nilai' ? b.avg - a.avg || a.nama_siswa.localeCompare(b.nama_siswa) : a.nama_siswa.localeCompare(b.nama_siswa));
  const totalAbsen = students.reduce((total, s) => {
    const p = presensiLookup[s.id_siswa];
    return total + Number(p?.sakit || 0) + Number(p?.izin || 0) + Number(p?.alpa || 0);
  }, 0);
  const headerCell = 'border-b border-r border-slate-200 px-4 py-3 text-center text-xs font-semibold whitespace-nowrap';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-blue-600">Rekap wali kelas · {namaKelas}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Leger Nilai & Absen</h1>
          <p className="mt-1 text-sm text-slate-500">Pantau hasil belajar dan kehadiran siswa dalam satu tabel.</p>
        </div>
        <div className="flex flex-wrap shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setLogOpen(true)}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
          >
            <svg className="h-4 w-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
            Riwayat Nilai
          </button>
          <button
            type="button"
            onClick={() => startRefresh(() => router.refresh())}
            disabled={isRefreshing}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
          >
            <svg className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 4v5h.582m15.356 2A8.001 8.001 0 0 0 4.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 0 1-15.357-2m15.357 2H15" /></svg>
            {isRefreshing ? 'Memuat...' : 'Muat Ulang'}
          </button>
          <button
            onClick={handleExportExcel}
            disabled={!mapels.length}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:opacity-50"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4" /></svg>
            Unduh Excel
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          { label: 'Peserta didik', value: students.length, note: `Siswa dengan data nilai di ${namaKelas}` },
          { label: 'Mata pelajaran', value: mapels.length, note: 'Mapel dengan nilai yang tercatat' },
          { label: 'Ketidakhadiran', value: totalAbsen, note: 'Total sakit, izin, dan alpa seluruh siswa' },
        ].map(item => (
          <div key={item.label} className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{item.value}</p>
            <p className="mt-1 text-xs text-slate-500">{item.note}</p>
          </div>
        ))}
      </div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm" aria-label="Rekap nilai dan kehadiran">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative sm:w-80">
            <svg className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeWidth={1.75} d="m21 21-5-5m2-6a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" /></svg>
            <input aria-label="Cari siswa" placeholder="Cari nama, NIS, atau NISN…" value={search} onChange={e => setSearch(e.target.value)} className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="leger-sort" className="text-xs text-slate-500">Urutkan</label>
            <select id="leger-sort" value={sort} onChange={e => setSort(e.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:ring-2 focus:ring-blue-100">
              <option value="nama">Nama A–Z</option><option value="nilai">Rata-rata tertinggi</option>
            </select>
          </div>
        </div>
        <div className="max-h-[65vh] overflow-auto overscroll-contain" tabIndex={0} role="region" aria-label="Tabel leger, geser untuk melihat seluruh kolom">
        <table className="w-full border-separate border-spacing-0 text-sm tabular-nums">
          <caption className="sr-only">Leger nilai dan kehadiran kelas {namaKelas}</caption>
          <thead className="sticky top-0 z-30">
            <tr>
              <th rowSpan={2} scope="col" className={`${headerCell} sticky left-0 z-40 min-w-12 bg-slate-100 text-slate-500`}>No</th>
              <th rowSpan={2} scope="col" className={`${headerCell} sticky left-12 z-40 min-w-[180px] max-w-[220px] bg-slate-100 !text-left text-slate-700 sm:min-w-[240px]`}>Peserta didik</th>
              <th colSpan={mapels.length || 1} scope="colgroup" className={`${headerCell} bg-blue-50 text-blue-700`}>Nilai mata pelajaran</th>
              <th colSpan={2} scope="colgroup" className={`${headerCell} bg-slate-100 text-slate-700`}>Hasil belajar</th>
              <th colSpan={4} scope="colgroup" className={`${headerCell} bg-teal-50 text-teal-700`}>Kehadiran</th>
            </tr>
            <tr>
              {mapels.map((m) => (
                <th key={m.id_mapel} scope="col" className={`${headerCell} min-w-[100px] bg-blue-50 text-blue-800`} title={m.nama_mapel}>
                  {m.singkatan || m.nama_mapel}
                </th>
              ))}
              {!mapels.length && <th scope="col" className={`${headerCell} bg-blue-50`}>Mapel</th>}
              <th scope="col" className={`${headerCell} bg-slate-100 text-slate-700`}>Rata-rata</th>
              <th scope="col" className={`${headerCell} bg-slate-100 text-slate-700`}>Peringkat</th>
              {['Hadir', 'Sakit', 'Izin', 'Alpa'].map(label => <th key={label} scope="col" className={`${headerCell} min-w-16 bg-teal-50 text-teal-800`}>{label}</th>)}
            </tr>
          </thead>
          <tbody>
            {visibleStudents.map((siswa, idx) => {
              const pres = presensiLookup[siswa.id_siswa];
              return (
                <tr key={siswa.id_siswa} className="group odd:bg-white even:bg-slate-50/70 hover:bg-blue-50/60">
                  <td className="sticky left-0 z-10 w-12 min-w-12 border-b border-r border-slate-100 bg-white px-3 py-3 text-center text-xs text-slate-400 group-hover:bg-blue-50">{idx + 1}</td>
                  <th scope="row" className="sticky left-12 z-10 min-w-[180px] max-w-[220px] border-b border-r border-slate-200 bg-white px-4 py-3 text-left font-medium text-slate-800 group-hover:bg-blue-50 sm:min-w-[240px]">
                    <span className="block text-xs leading-5">{siswa.nama_siswa}</span>
                    <span className="block text-[11px] font-normal text-slate-400">NIS {siswa.nis || '—'}</span>
                  </th>
                  {mapels.map((m) => {
                    const val = nilaiLookup[`${siswa.id_siswa}_${m.id_mapel}`];
                    return (
                      <td key={m.id_mapel} className="border-b border-r border-slate-100 px-4 py-3 text-center font-medium text-slate-700">
                        {val || <span className="text-[#6B7280]/40">&mdash;</span>}
                      </td>
                    );
                  })}
                  <td className="border-b border-r border-slate-100 bg-blue-50/40 px-4 py-3 text-center font-semibold text-blue-700">
                    {siswa.avg ? siswa.avg.toFixed(2) : '-'}
                  </td>
                  <td className="border-b border-r border-slate-100 px-4 py-3 text-center text-slate-600">{siswa.avg ? siswa.rank : '—'}</td>
                  {(['hadir', 'sakit', 'izin', 'alpa'] as const).map(key => (
                    <td key={key} className="border-b border-r border-slate-100 px-3 py-3 text-center">
                      <span className={`inline-flex min-w-7 items-center justify-center rounded-md px-1.5 py-1 text-xs ${Number(pres?.[key]) > 0 ? key === 'alpa' ? 'bg-rose-50 font-semibold text-rose-700' : 'bg-teal-50 font-medium text-teal-700' : 'text-slate-300'}`}>{pres?.[key] || 0}</span>
                    </td>
                  ))}
                </tr>
              );
            })}
            {visibleStudents.length === 0 && <tr><td colSpan={(mapels.length || 1) + 8} className="px-6 py-16 text-center text-sm text-slate-500">{students.length ? 'Tidak ada siswa yang cocok dengan pencarian.' : `Belum ada data nilai untuk kelas ${namaKelas}.`}</td></tr>}
          </tbody>
        </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
          <span>Menampilkan {visibleStudents.length} dari {students.length} siswa</span>
          <span>Unduhan Excel mencakup seluruh siswa.</span>
        </div>
      </section>
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs leading-6 text-slate-500">
        <p>Rata-rata dan peringkat mengikuti rekap nilai kelas. Tanda — berarti data belum tersedia.</p>
        {mapels.map(m => <p key={m.id_mapel}><span className="font-semibold text-slate-700">{m.singkatan || m.nama_mapel}</span> · {m.nama_mapel}</p>)}
      </div>
      <RiwayatNilaiDrawer
        open={logOpen}
        onClose={() => setLogOpen(false)}
        idKelas={idKelas}
        namaKelas={namaKelas}
      />
    </div>
  );
}
