'use client';

import { useState, useMemo, useCallback } from 'react';
import type { SekolahInfo } from '@/lib/actions/rapor-actions';
import RiwayatNilaiDrawer from '@/components/ui/riwayat-nilai-drawer';
import { formatWaktuLog, type SiswaNilaiUpdateSummary } from '@/lib/nilai-log';

interface Props {
  refKelas: any[];
  siswaKelas: any[];
  sekolahInfo: SekolahInfo | null;
  tahun: number;
  semester: number;
  tahunPelajaran: string;
  semesterLabel: string;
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

export default function DaftarRaporClient({
  refKelas,
  siswaKelas,
  tahun,
  semester,
  nilaiUpdates = {},
}: Props) {
  const [selectedKelas, setSelectedKelas] = useState('');
  const [selected, setSelected] = useState<Record<JenisRapor, Set<number>>>({
    pelengkap: new Set(),
    tengah_semester: new Set(),
    semester: new Set(),
    p5bk: new Set(),
    buku_induk: new Set(),
  });
  const [loading, setLoading] = useState<string | null>(null);
  const [logDrawer, setLogDrawer] = useState<{ open: boolean; idSiswa?: number | null; namaSiswa?: string }>({ open: false });

  const filteredSiswa = useMemo(() => {
    if (!selectedKelas) return [];
    return siswaKelas.filter((sk) => sk.id_kelas === Number(selectedKelas));
  }, [siswaKelas, selectedKelas]);

  const kelasName = selectedKelas
    ? refKelas.find((k) => k.id_kelas === Number(selectedKelas))?.nama_kelas || ''
    : '';

  const toggleAll = useCallback((jenis: JenisRapor) => {
    setSelected((prev) => {
      const current = prev[jenis];
      const allIds = new Set(filteredSiswa.map((sk) => sk.id_siswa));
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
    filteredSiswa.length > 0 && filteredSiswa.every((sk) => selected[jenis].has(sk.id_siswa));

  const isIndeterminate = (jenis: JenisRapor) => {
    const s = selected[jenis];
    return s.size > 0 && s.size < filteredSiswa.length;
  };

  const getFilename = (jenis: JenisRapor, idSiswa?: number) => {
    const label = JENIS_CONFIG.find((c) => c.key === jenis)?.label.replace(/\s+/g, '_') || jenis;
    if (idSiswa) {
      const siswa = filteredSiswa.find((s) => s.id_siswa === idSiswa);
      const nama = siswa?.nama_siswa?.replace(/\s+/g, '_') || idSiswa;
      return `${nama}_${kelasName}_${label}.pdf`;
    }
    return `Rapor_${kelasName}_${label}.pdf`;
  };

  const previewPdf = async (jenis: JenisRapor, idSiswa?: number) => {
    const ids = idSiswa ? [idSiswa] : Array.from(selected[jenis]);
    if (ids.length === 0) return;
    const key = idSiswa ? `${jenis}-${idSiswa}` : `batch-${jenis}`;
    const previewWindow = window.open('', '_blank');
    if (previewWindow) {
      previewWindow.document.title = 'Menyiapkan PDF...';
      previewWindow.document.body.innerHTML = `
        <div style="min-height:100vh;display:grid;place-items:center;background:#e5e7eb;font-family:Arial,sans-serif;color:#374151">
          <div style="text-align:center">
            <div style="width:32px;height:32px;margin:0 auto 12px;border:3px solid #d1d5db;border-top-color:#dc2626;border-radius:50%;animation:spin .8s linear infinite"></div>
            <strong>Menyiapkan preview PDF...</strong>
          </div>
        </div>
        <style>@keyframes spin { to { transform:rotate(360deg) } }</style>
      `;
    }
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
      const pdfFile = new File([blob], getFilename(jenis, idSiswa), {
        type: 'application/pdf',
      });
      const url = URL.createObjectURL(pdfFile);

      if (previewWindow) {
        previewWindow.location.replace(url);
      } else {
        const link = document.createElement('a');
        link.href = url;
        link.target = '_blank';
        link.rel = 'noopener';
        link.click();
      }

      window.setTimeout(() => URL.revokeObjectURL(url), 300_000);
    } catch (err: any) {
      previewWindow?.close();
      console.error(err);
      alert(err?.message || 'Gagal mencetak rapor. Silakan coba lagi.');
    } finally {
      setLoading(null);
    }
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
      const blob = new Blob([html], { type: 'text/html; charset=utf-8' });
      const url = URL.createObjectURL(blob);
      if (previewWindow) {
        previewWindow.location.href = url;
      } else {
        window.open(url, '_blank', 'noopener');
      }
    } catch (err: any) {
      previewWindow?.close();
      console.error(err);
      alert(err?.message || 'Gagal memuat preview. Silakan coba lagi.');
    } finally {
      setLoading(null);
    }
  };

  const handleCetakSingle = (jenis: JenisRapor, idSiswa: number) => previewPdf(jenis, idSiswa);

  const handleCetakBatch = async (jenis: JenisRapor) => {
    await previewPdf(jenis);
    setSelected((prev) => ({ ...prev, [jenis]: new Set() }));
  };

  const handlePreviewBatch = (jenis: JenisRapor) => previewHtml(jenis);

  const hasAnyBatch = CHECKBOX_JENIS.some((j) => selected[j].size > 0);
  const recentUpdateCount = useMemo(() => {
    const scope = selectedKelas ? filteredSiswa : siswaKelas;
    return scope.filter((sk: any) => (nilaiUpdates[sk.id_siswa]?.recent_changes_24h || 0) > 0).length;
  }, [selectedKelas, filteredSiswa, siswaKelas, nilaiUpdates]);

  return (
    <div>
      <h4 className="text-xl font-semibold mb-6">Daftar Rapor</h4>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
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
            {refKelas.map((k: any) => (
              <option key={k.id_kelas} value={k.id_kelas}>{k.nama_kelas}</option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setLogDrawer({ open: true, idSiswa: null, namaSiswa: undefined })}
          className="inline-flex items-center gap-2 rounded-xl border border-[rgba(0,0,0,0.08)] bg-white px-4 py-2.5 text-sm font-medium text-[#1A1A2E] transition-colors hover:bg-gray-50 premium-shadow"
        >
          <svg className="h-4 w-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>Riwayat Perubahan Nilai</span>
          {recentUpdateCount > 0 && (
            <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-700">
              {recentUpdateCount} baru
            </span>
          )}
        </button>
      </div>

      {!selectedKelas ? (
        <div className="text-center py-16">
          <p className="text-[#6B7280]">Pilih kelas untuk melihat daftar rapor.</p>
        </div>
      ) : filteredSiswa.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-[#6B7280]">Belum ada siswa di kelas {kelasName}.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)] overflow-hidden">
          <div className="bg-blue-600 text-white px-5 py-3 rounded-t-xl flex items-center justify-between">
            <h5 className="font-semibold text-sm">Daftar Rapor {kelasName}</h5>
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
                    <button
                      onClick={() => handlePreviewBatch(j)}
                      disabled={loading === `batch-preview-${j}`}
                      className="inline-flex items-center justify-center w-7 h-7 text-blue-600 bg-white hover:bg-blue-100 border border-blue-200 rounded-lg transition-all disabled:opacity-50 active:scale-[0.97]"
                      title={`Preview batch ${cfg.label}`}
                      aria-label={`Preview batch ${cfg.label}`}
                    >
                      {loading === `batch-preview-${j}` ? (
                        <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                      ) : (
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                      )}
                    </button>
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
                {filteredSiswa.map((sk: any, idx: number) => (
                  <tr key={sk.id_siswa_kelas} className="border-b border-[rgba(0,0,0,0.03)] hover:bg-[#F8F9FB] transition-colors">
                    <td className="text-center px-3 py-2.5 text-[#6B7280] text-xs">{idx + 1}</td>
                    <td className="px-4 py-2.5 font-medium text-[#1A1A2E] text-sm">
                      <div>{sk.nama_siswa}</div>
                      {nilaiUpdates[sk.id_siswa] && (
                        <button
                          type="button"
                          onClick={() => setLogDrawer({ open: true, idSiswa: sk.id_siswa, namaSiswa: sk.nama_siswa })}
                          title={`Lihat riwayat perubahan nilai (${nilaiUpdates[sk.id_siswa].latest_mapel || 'Nilai'})`}
                          className={`mt-1 inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors ${
                            nilaiUpdates[sk.id_siswa].recent_changes_24h > 0
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              nilaiUpdates[sk.id_siswa].recent_changes_24h > 0 ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                          <span>
                            {nilaiUpdates[sk.id_siswa].recent_changes_24h > 0 ? 'Diperbarui' : 'Diubah'} · {formatWaktuLog(nilaiUpdates[sk.id_siswa].last_updated_at)}
                          </span>
                        </button>
                      )}
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => previewHtml('pelengkap', sk.id_siswa)}
                          disabled={loading === `preview-pelengkap-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-green-600 bg-green-50 hover:bg-green-100 border border-green-200 rounded-lg px-2 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                          title="Preview Web"
                        >
                          {loading === `preview-pelengkap-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={() => handleCetakSingle('pelengkap', sk.id_siswa)}
                          disabled={loading === `pelengkap-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-green-500 hover:bg-green-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `pelengkap-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          PDF
                        </button>
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-2">
                        <input
                          type="checkbox"
                          checked={selected.tengah_semester.has(sk.id_siswa)}
                          onChange={() => toggleOne('tengah_semester', sk.id_siswa)}
                          className="w-4 h-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500 cursor-pointer accent-amber-600"
                        />
                        <button
                          onClick={() => previewHtml('tengah_semester', sk.id_siswa)}
                          disabled={loading === `preview-tengah_semester-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg px-2 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                          title="Preview Web"
                        >
                          {loading === `preview-tengah_semester-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={() => handleCetakSingle('tengah_semester', sk.id_siswa)}
                          disabled={loading === `tengah_semester-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-amber-500 hover:bg-amber-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `tengah_semester-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          PDF
                        </button>
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-2">
                        <input
                          type="checkbox"
                          checked={selected.semester.has(sk.id_siswa)}
                          onChange={() => toggleOne('semester', sk.id_siswa)}
                          className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-600"
                        />
                        <button
                          onClick={() => previewHtml('semester', sk.id_siswa)}
                          disabled={loading === `preview-semester-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg px-2 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                          title="Preview Web"
                        >
                          {loading === `preview-semester-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={() => handleCetakSingle('semester', sk.id_siswa)}
                          disabled={loading === `semester-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-blue-500 hover:bg-blue-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `semester-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          PDF
                        </button>
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-2">
                        <input
                          type="checkbox"
                          checked={selected.p5bk.has(sk.id_siswa)}
                          onChange={() => toggleOne('p5bk', sk.id_siswa)}
                          className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500 cursor-pointer accent-red-600"
                        />
                        <button
                          onClick={() => previewHtml('p5bk', sk.id_siswa)}
                          disabled={loading === `preview-p5bk-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg px-2 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                          title="Preview Web"
                        >
                          {loading === `preview-p5bk-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={() => handleCetakSingle('p5bk', sk.id_siswa)}
                          disabled={loading === `p5bk-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-red-500 hover:bg-red-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `p5bk-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          PDF
                        </button>
                      </div>
                    </td>
                    <td className="text-center px-3 py-2.5">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => previewHtml('buku_induk', sk.id_siswa)}
                          disabled={loading === `preview-buku_induk-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg px-2 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                          title="Preview Web"
                        >
                          {loading === `preview-buku_induk-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                        <button
                          onClick={() => handleCetakSingle('buku_induk', sk.id_siswa)}
                          disabled={loading === `buku_induk-${sk.id_siswa}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-white bg-amber-500 hover:bg-amber-600 rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 active:scale-[0.97]"
                        >
                          {loading === `buku_induk-${sk.id_siswa}` ? (
                            <svg className="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                          ) : null}
                          PDF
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

      <RiwayatNilaiDrawer
        open={logDrawer.open}
        onClose={() => setLogDrawer({ open: false })}
        idKelas={selectedKelas ? Number(selectedKelas) : null}
        namaKelas={kelasName || undefined}
        idSiswa={logDrawer.idSiswa}
        namaSiswa={logDrawer.namaSiswa}
      />
    </div>
  );
}

