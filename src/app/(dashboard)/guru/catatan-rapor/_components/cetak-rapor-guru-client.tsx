'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import CatatanWaliEditor from '@/components/guru/catatan-wali-editor';
import RiwayatNilaiDrawer from '@/components/ui/riwayat-nilai-drawer';
import { formatWaktuLog, type SiswaNilaiUpdateSummary } from '@/lib/nilai-log';

interface Siswa {
  id_kelas: number;
  id_siswa: number;
  nama_siswa: string;
  nis: string;
  nisn: string;
  nama_kelas: string;
  catatan: string;
}

interface KelasItem {
  id_kelas: number;
  nama_kelas: string;
}

interface Props {
  data: Siswa[];
  kelasList: KelasItem[];
  tahun: number;
  semester: number;
  nilaiUpdates?: Record<number, SiswaNilaiUpdateSummary>;
}

type JenisRapor = 'pelengkap' | 'tengah_semester' | 'semester' | 'p5bk' | 'buku_induk';

const JENIS_CONFIG: { key: JenisRapor; label: string; color: string; hoverColor: string }[] = [
  { key: 'pelengkap', label: 'Pelengkap Rapor', color: 'bg-green-500', hoverColor: 'hover:bg-green-600' },
  { key: 'tengah_semester', label: 'Tengah Semester', color: 'bg-amber-500', hoverColor: 'hover:bg-amber-600' },
  { key: 'semester', label: 'Semester', color: 'bg-blue-500', hoverColor: 'hover:bg-blue-600' },
  { key: 'p5bk', label: 'P5BK', color: 'bg-red-500', hoverColor: 'hover:bg-red-600' },
  { key: 'buku_induk', label: 'Buku Induk', color: 'bg-amber-500', hoverColor: 'hover:bg-amber-600' },
];

const CHECKBOX_JENIS: JenisRapor[] = ['tengah_semester', 'semester', 'p5bk'];

export default function CetakRaporGuruClient({ data, kelasList, tahun, semester, nilaiUpdates = {} }: Props) {
  const [selectedKelas, setSelectedKelas] = useState(kelasList[0]?.id_kelas || 0);
  const [selected, setSelected] = useState<Record<JenisRapor, Set<number>>>({
    pelengkap: new Set(),
    tengah_semester: new Set(),
    semester: new Set(),
    p5bk: new Set(),
    buku_induk: new Set(),
  });
  const [loading, setLoading] = useState<string | null>(null);
  const [logDrawer, setLogDrawer] = useState<{ open: boolean; idSiswa?: number | null; namaSiswa?: string }>({ open: false });
  const [catatanBySiswa, setCatatanBySiswa] = useState<Record<number, string>>(
    () => Object.fromEntries(data.map((siswa) => [siswa.id_siswa, siswa.catatan || '']))
  );
  const [editingSiswa, setEditingSiswa] = useState<Siswa | null>(null);

  useEffect(() => {
    setCatatanBySiswa(
      Object.fromEntries(data.map((siswa) => [siswa.id_siswa, siswa.catatan || '']))
    );
  }, [data]);

  const filteredSiswa = useMemo(
    () => data.filter((siswa) => siswa.id_kelas === selectedKelas),
    [data, selectedKelas]
  );
  const namaKelas = kelasList.find((kelas) => kelas.id_kelas === selectedKelas)?.nama_kelas || '';

  const handleKelasChange = (idKelas: number) => {
    setSelectedKelas(idKelas);
    setSelected({
      pelengkap: new Set(),
      tengah_semester: new Set(),
      semester: new Set(),
      p5bk: new Set(),
      buku_induk: new Set(),
    });
  };

  const toggleAll = useCallback((jenis: JenisRapor) => {
    setSelected((prev) => {
      const current = prev[jenis];
      const allIds = new Set(filteredSiswa.map((s) => s.id_siswa));
      const newSet = current.size === allIds.size ? new Set<number>() : new Set(allIds);
      return { ...prev, [jenis]: newSet };
    });
  }, [filteredSiswa]);

  const toggleOne = useCallback((jenis: JenisRapor, idSiswa: number) => {
    setSelected((prev) => {
      const current = new Set(prev[jenis]);
      if (current.has(idSiswa)) {
        current.delete(idSiswa);
      } else {
        current.add(idSiswa);
      }
      return { ...prev, [jenis]: current };
    });
  }, []);

  const isAllChecked = (jenis: JenisRapor) =>
    filteredSiswa.length > 0 && filteredSiswa.every((s) => selected[jenis].has(s.id_siswa));

  const isIndeterminate = (jenis: JenisRapor) => {
    const s = selected[jenis];
    return s.size > 0 && s.size < filteredSiswa.length;
  };

  const downloadPdf = async (jenis: JenisRapor, idSiswa?: number) => {
    const ids = idSiswa ? [idSiswa] : Array.from(selected[jenis]);
    if (ids.length === 0) return;
    const key = idSiswa ? `${jenis}-${idSiswa}` : `batch-${jenis}`;
    setLoading(key);
    try {
      const res = await fetch('/api/tu/cetak-rapor', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_siswa_list: ids, jenis, tahun, semester }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || 'Gagal mencetak rapor');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener');
    } catch (err: unknown) {
      console.error(err);
      alert(err instanceof Error ? err.message : 'Gagal mencetak rapor. Silakan coba lagi.');
    } finally {
      setLoading(null);
    }
  };

  const handleCetakSingle = (jenis: JenisRapor, idSiswa: number) => downloadPdf(jenis, idSiswa);

  const handleCetakBatch = async (jenis: JenisRapor) => {
    await downloadPdf(jenis);
    setSelected((prev) => ({ ...prev, [jenis]: new Set() }));
  };

  const previewHtml = async (jenis: JenisRapor, idSiswa?: number) => {
    const ids = idSiswa ? [idSiswa] : Array.from(selected[jenis]);
    if (ids.length === 0) return;
    const key = idSiswa ? `preview-${jenis}-${idSiswa}` : `batch-preview-${jenis}`;
    const previewWindow = window.open('', '_blank');
    setLoading(key);
    try {
      const res = await fetch('/api/tu/cetak-rapor', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_siswa_list: ids, jenis, tahun, semester, format: 'html' }),
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || 'Gagal memuat preview');
      }
      const html = await res.text();
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html; charset=utf-8' }));
      if (previewWindow) {
        previewWindow.location.href = url;
      } else {
        window.open(url, '_blank', 'noopener');
      }
    } catch (err: unknown) {
      previewWindow?.close();
      console.error(err);
      alert(err instanceof Error ? err.message : 'Gagal memuat preview. Silakan coba lagi.');
    } finally {
      setLoading(null);
    }
  };

  const previewButton = (jenis: JenisRapor, idSiswa?: number, label?: string) => {
    const key = idSiswa ? `preview-${jenis}-${idSiswa}` : `batch-preview-${jenis}`;
    return (
      <button
        type="button"
        onClick={() => previewHtml(jenis, idSiswa)}
        disabled={loading === key}
        title="Preview Web"
        aria-label={label ? `Preview ${label}` : 'Preview Web'}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-500 transition-colors hover:border-gray-300 hover:text-gray-800 disabled:opacity-50"
      >
        {loading === key ? (
          <svg className="animate-spin w-3.5 h-3.5" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
        ) : (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
          </svg>
        )}
      </button>
    );
  };

  const hasAnyBatch = CHECKBOX_JENIS.some((j) => selected[j].size > 0);
  const recentUpdateCount = useMemo(
    () => filteredSiswa.filter((s) => (nilaiUpdates[s.id_siswa]?.recent_changes_24h || 0) > 0).length,
    [filteredSiswa, nilaiUpdates]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h4 className="text-xl font-semibold text-[#1A1A2E]">Daftar Rapor</h4>
          <p className="mt-1 text-sm text-gray-500">Periksa catatan wali, lihat preview, atau cetak rapor siswa.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2.5">
          {kelasList.length > 1 && (
            <div className="w-full sm:w-56">
              <label className="mb-1.5 block text-sm font-medium text-gray-700">Kelas</label>
              <select
                value={selectedKelas}
                onChange={(event) => handleKelasChange(Number(event.target.value))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15"
              >
                {kelasList.map((kelas) => (
                  <option key={kelas.id_kelas} value={kelas.id_kelas}>{kelas.nama_kelas}</option>
                ))}
              </select>
            </div>
          )}
          <button
            type="button"
            onClick={() => setLogDrawer({ open: true, idSiswa: null, namaSiswa: undefined })}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            <svg className="h-4 w-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Riwayat Nilai</span>
            {recentUpdateCount > 0 && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                {recentUpdateCount} baru
              </span>
            )}
          </button>
        </div>
      </div>

      {filteredSiswa.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-[#6B7280]">Belum ada siswa di kelas {namaKelas}.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)] overflow-hidden">
          <div className="bg-blue-600 text-white px-5 py-3 rounded-t-xl flex items-center justify-between">
            <h5 className="font-semibold text-sm">Daftar Rapor {namaKelas}</h5>
            <span className="text-xs text-blue-100">{filteredSiswa.length} siswa</span>
          </div>

          {hasAnyBatch && (
            <div className="bg-blue-50 border-b border-blue-100 px-5 py-2.5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-blue-700">Cetak Batch:</span>
              {CHECKBOX_JENIS.map((j) => {
                const cfg = JENIS_CONFIG.find((c) => c.key === j)!;
                const count = selected[j].size;
                if (count === 0) return null;
                return (
                  <div key={j} className="inline-flex items-center gap-1">
                    {previewButton(j)}
                    <button
                      onClick={() => handleCetakBatch(j)}
                      disabled={loading === `batch-${j}`}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium text-white ${cfg.color} ${cfg.hoverColor} rounded-lg px-3 py-1.5 transition-all disabled:opacity-50`}
                    >
                      {loading === `batch-${j}` ? (
                        <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                      ) : (
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                        </svg>
                      )}
                      {cfg.label} ({count})
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-center px-3 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider w-10">No</th>
                  <th className="text-left px-4 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider">Nama Peserta Didik</th>
                  <th className="text-center px-3 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider">Catatan Wali</th>
                  <th className="text-center px-3 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider text-green-700">Pelengkap Rapor</th>
                  <th className="text-center px-3 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider">
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="text-amber-700">Tengah Semester</span>
                      <input
                        type="checkbox"
                        checked={isAllChecked('tengah_semester')}
                        ref={(el) => { if (el) el.indeterminate = isIndeterminate('tengah_semester'); }}
                        onChange={() => toggleAll('tengah_semester')}
                        className="w-4 h-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500 cursor-pointer accent-amber-600"
                      />
                    </div>
                  </th>
                  <th className="text-center px-3 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider">
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="text-blue-700">Semester</span>
                      <input
                        type="checkbox"
                        checked={isAllChecked('semester')}
                        ref={(el) => { if (el) el.indeterminate = isIndeterminate('semester'); }}
                        onChange={() => toggleAll('semester')}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-600"
                      />
                    </div>
                  </th>
                  <th className="text-center px-3 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider">
                    <div className="flex items-center justify-center gap-1.5">
                      <span className="text-red-700">P5BK</span>
                      <input
                        type="checkbox"
                        checked={isAllChecked('p5bk')}
                        ref={(el) => { if (el) el.indeterminate = isIndeterminate('p5bk'); }}
                        onChange={() => toggleAll('p5bk')}
                        className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500 cursor-pointer accent-red-600"
                      />
                    </div>
                  </th>
                  <th className="text-center px-3 py-3 font-medium text-[#6B7280] text-xs uppercase tracking-wider text-amber-700">Buku Induk</th>
                </tr>
              </thead>
              <tbody>
                {filteredSiswa.map((siswa, idx) => (
                  <tr key={siswa.id_siswa} className="border-b border-[rgba(0,0,0,0.03)] hover:bg-[#F8F9FB] transition-colors">
                    <td className="text-center px-3 py-2.5 text-[#6B7280] text-xs">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-[#1A1A2E] text-sm">
                      <div>{siswa.nama_siswa}</div>
                      {nilaiUpdates[siswa.id_siswa] && (
                        <button
                          type="button"
                          onClick={() => setLogDrawer({ open: true, idSiswa: siswa.id_siswa, namaSiswa: siswa.nama_siswa })}
                          title={`Lihat riwayat perubahan nilai (${nilaiUpdates[siswa.id_siswa].latest_mapel || 'Nilai'})`}
                          className={`mt-1 inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                            nilaiUpdates[siswa.id_siswa].recent_changes_24h > 0
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              nilaiUpdates[siswa.id_siswa].recent_changes_24h > 0 ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          <span>
                            {nilaiUpdates[siswa.id_siswa].recent_changes_24h > 0 ? 'Diperbarui' : 'Diubah'} · {formatWaktuLog(nilaiUpdates[siswa.id_siswa].last_updated_at)}
                          </span>
                        </button>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center justify-center gap-2">
                        <span className={`rounded px-2 py-1 text-xs font-medium ${catatanBySiswa[siswa.id_siswa]?.trim() ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                          {catatanBySiswa[siswa.id_siswa]?.trim() ? 'Terisi' : 'Belum'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEditingSiswa(siswa)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-blue-600 transition hover:bg-blue-50"
                          title={`Edit catatan ${siswa.nama_siswa}`}
                          aria-label={`Edit catatan ${siswa.nama_siswa}`}
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-7.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l6.586-6.586z" />
                          </svg>
                        </button>
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1.5">
                        {previewButton('pelengkap', siswa.id_siswa, siswa.nama_siswa)}
                        <button
                          onClick={() => handleCetakSingle('pelengkap', siswa.id_siswa)}
                          disabled={loading === `pelengkap-${siswa.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-green-500 hover:bg-green-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `pelengkap-${siswa.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          Pelengkap Rapor
                        </button>
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-2">
                        <input
                          type="checkbox"
                          checked={selected.tengah_semester.has(siswa.id_siswa)}
                          onChange={() => toggleOne('tengah_semester', siswa.id_siswa)}
                          className="w-4 h-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500 cursor-pointer accent-amber-600"
                        />
                        {previewButton('tengah_semester', siswa.id_siswa, siswa.nama_siswa)}
                        <button
                          onClick={() => handleCetakSingle('tengah_semester', siswa.id_siswa)}
                          disabled={loading === `tengah_semester-${siswa.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-amber-500 hover:bg-amber-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `tengah_semester-${siswa.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          Tengah Semester
                        </button>
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-2">
                        <input
                          type="checkbox"
                          checked={selected.semester.has(siswa.id_siswa)}
                          onChange={() => toggleOne('semester', siswa.id_siswa)}
                          className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-600"
                        />
                        {previewButton('semester', siswa.id_siswa, siswa.nama_siswa)}
                        <button
                          onClick={() => handleCetakSingle('semester', siswa.id_siswa)}
                          disabled={loading === `semester-${siswa.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-blue-500 hover:bg-blue-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `semester-${siswa.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          Semester
                        </button>
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-2">
                        <input
                          type="checkbox"
                          checked={selected.p5bk.has(siswa.id_siswa)}
                          onChange={() => toggleOne('p5bk', siswa.id_siswa)}
                          className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500 cursor-pointer accent-red-600"
                        />
                        {previewButton('p5bk', siswa.id_siswa, siswa.nama_siswa)}
                        <button
                          onClick={() => handleCetakSingle('p5bk', siswa.id_siswa)}
                          disabled={loading === `p5bk-${siswa.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-red-500 hover:bg-red-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `p5bk-${siswa.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          P5BK
                        </button>
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1.5">
                        {previewButton('buku_induk', siswa.id_siswa, siswa.nama_siswa)}
                        <button
                          onClick={() => handleCetakSingle('buku_induk', siswa.id_siswa)}
                          disabled={loading === `buku_induk-${siswa.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-amber-500 hover:bg-amber-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `buku_induk-${siswa.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          Buku Induk
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {editingSiswa && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={(event) => { if (event.target === event.currentTarget) setEditingSiswa(null); }}
        >
          <div className="w-full max-w-xl overflow-hidden rounded-lg bg-white shadow-xl">
            <div className="border-b border-gray-200 px-4 py-4 sm:px-6">
              <h3 className="font-semibold text-gray-900">Catatan Wali</h3>
              <p className="mt-1 text-sm text-gray-500">{editingSiswa.nama_siswa} | {editingSiswa.nama_kelas}</p>
            </div>
            <div className="px-4 py-4 sm:px-6">
              <CatatanWaliEditor
                key={editingSiswa.id_siswa}
                idKelas={editingSiswa.id_kelas}
                idSiswa={editingSiswa.id_siswa}
                initialValue={catatanBySiswa[editingSiswa.id_siswa] || ''}
                siswaName={editingSiswa.nama_siswa}
                autoFocus
                onSaved={(catatan) => setCatatanBySiswa((current) => ({
                  ...current,
                  [editingSiswa.id_siswa]: catatan,
                }))}
              />
            </div>
            <div className="flex justify-end border-t border-gray-200 px-4 py-3 sm:px-6">
              <button
                type="button"
                onClick={() => setEditingSiswa(null)}
                className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      <RiwayatNilaiDrawer
        open={logDrawer.open}
        onClose={() => setLogDrawer({ open: false })}
        idKelas={selectedKelas || null}
        namaKelas={namaKelas || undefined}
        idSiswa={logDrawer.idSiswa}
        namaSiswa={logDrawer.namaSiswa}
      />
    </div>
  );
}
