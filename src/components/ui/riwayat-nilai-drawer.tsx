'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  JENIS_NILAI_LABEL,
  VALID_NILAI_LOG_JENIS,
  formatNilaiLogValue,
  formatWaktuLog,
  type NilaiLogItem,
  type NilaiLogJenis,
} from '@/lib/nilai-log';

interface RiwayatNilaiDrawerProps {
  open: boolean;
  onClose: () => void;
  idKelas?: number | null;
  namaKelas?: string;
  idSiswa?: number | null;
  namaSiswa?: string;
}

function deltaStyle(lama: number | null, baru: number | null): { badge: string; label: string } {
  if (lama === null && baru !== null) {
    return { badge: 'bg-blue-50 text-blue-700 border-blue-200', label: 'Baru diisi' };
  }
  if (lama !== null && baru === null) {
    return { badge: 'bg-gray-100 text-gray-600 border-gray-200', label: 'Dihapus' };
  }
  if (lama !== null && baru !== null) {
    if (baru > lama) {
      return { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', label: `+${formatNilaiLogValue(baru - lama)}` };
    }
    if (baru < lama) {
      return { badge: 'bg-rose-50 text-rose-700 border-rose-200', label: `-${formatNilaiLogValue(lama - baru)}` };
    }
  }
  return { badge: 'bg-gray-50 text-gray-600 border-gray-200', label: 'Diubah' };
}

export default function RiwayatNilaiDrawer({
  open,
  onClose,
  idKelas,
  namaKelas,
  idSiswa,
  namaSiswa,
}: RiwayatNilaiDrawerProps) {
  const [logs, setLogs] = useState<NilaiLogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jenis, setJenis] = useState<'all' | NilaiLogJenis>('all');
  const [search, setSearch] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      if (idKelas) sp.set('id_kelas', String(idKelas));
      if (idSiswa) sp.set('id_siswa', String(idSiswa));
      if (jenis !== 'all') sp.set('jenis', jenis);
      if (search.trim()) sp.set('q', search.trim());
      sp.set('limit', '100');

      const res = await fetch(`/api/nilai-log?${sp.toString()}`, {
        cache: 'no-store',
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || 'Gagal memuat riwayat perubahan nilai');
      }
      const data = await res.json();
      setLogs(Array.isArray(data.logs) ? data.logs : []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Gagal memuat riwayat perubahan nilai');
    } finally {
      setLoading(false);
    }
  }, [idKelas, idSiswa, jenis, search]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      void fetchLogs();
    }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [open, fetchLogs, search]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const subtitle = namaSiswa
    ? `${namaSiswa}${namaKelas ? ` · ${namaKelas}` : ''}`
    : namaKelas
      ? `Kelas ${namaKelas}`
      : 'Periode Aktif';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Riwayat Perubahan Nilai"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h3 className="text-base font-semibold text-[#1A1A2E] dark:text-slate-100">Riwayat Perubahan Nilai</h3>
            <p className="mt-0.5 text-xs text-[#6B7280] dark:text-slate-400">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup riwayat"
            className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 bg-gray-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/80">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={idSiswa ? 'Cari mapel atau guru…' : 'Cari siswa, mapel, atau guru…'}
            className="min-w-[160px] flex-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs text-gray-800 placeholder:text-gray-400 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-400 dark:focus:ring-blue-900/40"
          />
          <select
            value={jenis}
            onChange={(e) => setJenis(e.target.value as 'all' | NilaiLogJenis)}
            aria-label="Filter jenis nilai"
            className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs text-gray-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-blue-900/40"
          >
            <option value="all">Semua Jenis</option>
            {VALID_NILAI_LOG_JENIS.map((j) => (
              <option key={j} value={j}>{JENIS_NILAI_LABEL[j]}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => void fetchLogs()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <svg className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 0 0 4.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 0 1-15.357-2m15.357 2H15" />
            </svg>
            Muat Ulang
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error ? (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {error}
            </div>
          ) : loading && logs.length === 0 ? (
            <div className="py-12 text-center text-xs text-gray-400">Memuat riwayat perubahan nilai…</div>
          ) : logs.length === 0 ? (
            <div className="py-14 text-center">
              <p className="text-sm font-medium text-gray-600 dark:text-slate-300">Belum ada riwayat perubahan nilai</p>
              <p className="mt-1 text-xs text-gray-400 dark:text-slate-400">
                Perubahan nilai yang disimpan guru akan otomatis tercatat di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {logs.map((log) => {
                const delta = deltaStyle(log.nilai_lama, log.nilai_baru);
                const isFinal = log.jenis === 'nilai-akhir';
                return (
                  <div
                    key={log.id_nilai_log}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      isFinal
                        ? 'border-blue-100 bg-blue-50/30 dark:border-blue-900/50 dark:bg-blue-950/30'
                        : 'border-gray-200/80 bg-white dark:border-slate-800 dark:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        {!idSiswa && (
                          <p className="truncate text-xs font-semibold text-[#1A1A2E] dark:text-slate-100">
                            {log.nama_siswa}
                            {!idKelas && (
                              <span className="ml-1.5 font-normal text-gray-500 dark:text-slate-400">({log.nama_kelas})</span>
                            )}
                          </p>
                        )}
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-medium text-gray-800 dark:text-slate-200">{log.nama_mapel}</span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                              isFinal
                                ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300'
                                : 'bg-gray-100 text-gray-600 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {JENIS_NILAI_LABEL[log.jenis] || log.jenis}
                          </span>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11px] text-gray-400 dark:text-slate-400">
                        {formatWaktuLog(log.created_at)}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs tabular-nums">
                        <span className="rounded-md bg-gray-100 px-2 py-0.5 font-medium text-gray-600 dark:bg-slate-700 dark:text-slate-200">
                          {formatNilaiLogValue(log.nilai_lama)}
                        </span>
                        <span className="text-gray-400">→</span>
                        <span className="rounded-md bg-slate-900 px-2 py-0.5 font-semibold text-white dark:bg-blue-600">
                          {formatNilaiLogValue(log.nilai_baru)}
                        </span>
                        <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${delta.badge}`}>
                          {delta.label}
                        </span>
                      </div>
                      <span className="text-[11px] text-gray-500 dark:text-slate-400">Oleh: {log.nama_guru}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="border-t border-gray-100 bg-gray-50 px-5 py-2.5 text-[11px] text-gray-500 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-400">
          Menampilkan maksimal 100 perubahan terbaru pada periode aktif.
        </div>
      </div>
    </div>
  );
}
