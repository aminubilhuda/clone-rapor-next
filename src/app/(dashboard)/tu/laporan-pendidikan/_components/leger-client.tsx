'use client';

import { useState, useMemo, useTransition } from 'react';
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
  nama_kelas: string;
}

interface Kelas {
  id_kelas: number;
  nama_kelas: string;
}

interface NilaiKelas {
  id_kelas: number;
  id_siswa: number;
  nilai: string;
  jumlah: string;
}

export default function LegerClient({
  data,
  refKelas,
  refNilaiKelas,
}: {
  data: LegerRow[];
  refKelas: Kelas[];
  refNilaiKelas: NilaiKelas[];
}) {
  const router = useRouter();
  const [isRefreshing, startRefresh] = useTransition();
  const [logOpen, setLogOpen] = useState(false);
  const [selectedKelas, setSelectedKelas] = useState('');

  const filteredData = useMemo(() => {
    if (!selectedKelas) return [];
    return data.filter((r) => r.id_kelas === Number(selectedKelas));
  }, [data, selectedKelas]);

  const students = useMemo(() => {
    const seen = new Set<number>();
    return filteredData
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
  }, [filteredData]);

  const mapels = useMemo(() => {
    const seen = new Set<number>();
    return filteredData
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
  }, [filteredData]);

  const nilaiLookup = useMemo(() => {
    const map: Record<string, string> = {};
    filteredData.forEach((r) => {
      map[`${r.id_siswa}_${r.id_mapel}`] = r.nilai_akhir;
    });
    return map;
  }, [filteredData]);

  const nilaiKelasLookup = useMemo(() => {
    const map: Record<string, string> = {};
    refNilaiKelas.forEach((r) => {
      map[`${r.id_kelas}_${r.id_siswa}`] = r.nilai;
    });
    return map;
  }, [refNilaiKelas]);

  const selectedKelasName = selectedKelas
    ? refKelas.find((k) => k.id_kelas === Number(selectedKelas))?.nama_kelas || ''
    : '';

  const rankedStudents = useMemo(() => {
    const withAvg = students.map((s) => ({
      ...s,
      avg: parseFloat(
        nilaiKelasLookup[`${Number(selectedKelas)}_${s.id_siswa}`]
      ) || 0,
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
  }, [students, nilaiKelasLookup, selectedKelas]);

  function handleExportExcel() {
    if (!selectedKelas || !mapels.length) return;

    const sorted = [...students].sort((a, b) =>
      a.nama_siswa.localeCompare(b.nama_siswa)
    );

    const header = ['No', 'Nama Siswa', 'NIS', 'NISN', ...mapels.map((m) => m.nama_mapel), 'Rata-rata'];
    const rows = sorted.map((s, i) => [
      i + 1,
      s.nama_siswa,
      s.nis,
      s.nisn,
      ...mapels.map((m) => nilaiLookup[`${s.id_siswa}_${m.id_mapel}`] || ''),
      nilaiKelasLookup[`${Number(selectedKelas)}_${s.id_siswa}`]
        ? parseFloat(nilaiKelasLookup[`${Number(selectedKelas)}_${s.id_siswa}`]).toFixed(2)
        : '',
    ]);

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    ws['!cols'] = [{ wch: 5 }, { wch: 30 }, { wch: 15 }, { wch: 15 }, ...mapels.map(() => ({ wch: 10 })), { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, ws, 'Leger');
    XLSX.writeFile(wb, `Leger_Nilai_${selectedKelasName.replace(/\s+/g, '_')}.xlsx`);
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-sm font-medium text-[#1A1A2E]/80 mb-1.5">
            Pilih Kelas
          </label>
          <select
            value={selectedKelas}
            onChange={(e) => setSelectedKelas(e.target.value)}
            className="w-full max-w-xs bg-white border border-[rgba(0,0,0,0.08)] rounded-xl px-3.5 py-2.5 text-sm text-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500/40 transition-all premium-shadow"
          >
            <option value="">-- Pilih Kelas --</option>
            {refKelas.map((k) => (
              <option key={k.id_kelas} value={k.id_kelas}>
                {k.nama_kelas}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setLogOpen(true)}
          className="inline-flex items-center gap-2 bg-white hover:bg-gray-50 border border-[rgba(0,0,0,0.08)] text-[#1A1A2E] text-sm font-medium px-4 py-2.5 rounded-xl transition-colors premium-shadow"
        >
          <svg className="w-4 h-4 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Riwayat Nilai
        </button>
        {selectedKelas && (
          <button
            type="button"
            onClick={() => startRefresh(() => router.refresh())}
            disabled={isRefreshing}
            className="inline-flex items-center gap-2 bg-white hover:bg-gray-50 border border-[rgba(0,0,0,0.08)] text-[#1A1A2E] text-sm font-medium px-4 py-2.5 rounded-xl transition-colors premium-shadow disabled:opacity-60"
          >
            <svg className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 4v5h.582m15.356 2A8.001 8.001 0 0 0 4.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 0 1-15.357-2m15.357 2H15" />
            </svg>
            {isRefreshing ? 'Memuat...' : 'Muat Ulang'}
          </button>
        )}
        {selectedKelas && students.length > 0 && (
          <button
            onClick={handleExportExcel}
            className="bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition-colors"
          >
            Export Excel
          </button>
        )}
      </div>

      {!selectedKelas ? (
        <div className="text-center py-16">
          <p className="text-[#6B7280]">Pilih kelas untuk melihat Leger Nilai.</p>
        </div>
      ) : students.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-[#6B7280]">Belum ada data nilai untuk kelas {selectedKelasName}.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)] overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[rgba(0,0,0,0.04)]">
                <th className="text-left px-4 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider w-10">
                  No
                </th>
                <th className="text-left px-4 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider min-w-[180px]">
                  Nama Siswa
                </th>
                {mapels.map((m) => (
                  <th
                    key={m.id_mapel}
                    className="text-center px-3 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider min-w-[60px]"
                    title={m.nama_mapel}
                  >
                    {m.singkatan || m.nama_mapel}
                  </th>
                ))}
                <th className="text-center px-4 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider w-20">
                  Rata-rata
                </th>
                <th className="text-center px-4 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider w-14">
                  Rank
                </th>
              </tr>
            </thead>
            <tbody>
              {rankedStudents.map((siswa, idx) => (
                <tr key={siswa.id_siswa} className="border-b border-[rgba(0,0,0,0.03)] transition-colors hover:bg-[#F8F9FB]">
                  <td className="px-4 py-2.5 text-[#6B7280] text-xs">{idx + 1}</td>
                  <td className="px-4 py-2.5 font-medium text-[#1A1A2E]">
                    {siswa.nama_siswa}
                  </td>
                  {mapels.map((m) => {
                    const val =
                      nilaiLookup[`${siswa.id_siswa}_${m.id_mapel}`];
                    return (
                      <td key={m.id_mapel} className="px-3 py-2.5 text-center text-[#1A1A2E]">
                        {val || <span className="text-[#6B7280]/40">&mdash;</span>}
                      </td>
                    );
                  })}
                  <td className="px-4 py-2.5 text-center font-semibold text-[#1A1A2E]">
                    {siswa.avg ? siswa.avg.toFixed(2) : '-'}
                  </td>
                  <td className="px-4 py-2.5 text-center font-bold text-red-500/80">
                    {siswa.rank}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RiwayatNilaiDrawer
        open={logOpen}
        onClose={() => setLogOpen(false)}
        idKelas={selectedKelas ? Number(selectedKelas) : null}
        namaKelas={selectedKelasName || undefined}
      />
    </div>
  );
}
