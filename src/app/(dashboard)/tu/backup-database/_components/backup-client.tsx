'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/toast-provider';
import { confirmAlert } from '@/lib/swal';
import type { BackupFileInfo, DatabaseStats } from '@/lib/db-backup';

interface Props {
  initialStats: DatabaseStats;
  initialFiles: BackupFileInfo[];
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'medium',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function BackupClient({ initialStats, initialFiles }: Props) {
  const { showToast } = useToast();
  const [stats, setStats] = useState<DatabaseStats>(initialStats);
  const [files, setFiles] = useState<BackupFileInfo[]>(initialFiles);
  const [format, setFormat] = useState<'gz' | 'sql'>('gz');
  const [creatingServer, setCreatingServer] = useState(false);
  const [downloadingDirect, setDownloadingDirect] = useState(false);
  const [deletingName, setDeletingName] = useState<string | null>(null);
  const [restoringName, setRestoringName] = useState<string | null>(null);
  const [uploadingRestore, setUploadingRestore] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [restoreInfo, setRestoreInfo] = useState<{ executedStatements: number; durationMs: number } | null>(null);

  const refreshList = async () => {
    const res = await fetch('/api/tu/backup?mode=list', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    if (data.stats) setStats(data.stats);
    if (Array.isArray(data.files)) setFiles(data.files);
  };

  const handleDirectDownload = () => {
    if (downloadingDirect) return;
    setDownloadingDirect(true);
    showToast('Menyiapkan unduhan backup database...', 'success');
    window.location.href = `/api/tu/backup?format=${format}`;
    setTimeout(() => setDownloadingDirect(false), 3000);
  };

  const handleCreateServerBackup = async () => {
    if (creatingServer) return;
    const ok = await confirmAlert(
      'Buat Backup di Server?',
      `Snapshot database (${format === 'gz' ? '.sql.gz' : '.sql'}) akan dibuat dan disimpan di server.`
    );
    if (!ok) return;

    setCreatingServer(true);
    try {
      const res = await fetch('/api/tu/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Gagal membuat backup database.', 'error');
      } else {
        showToast(`Backup ${data.file.filename} berhasil dibuat.`, 'success');
        await refreshList();
      }
    } catch {
      showToast('Terjadi kesalahan saat membuat backup.', 'error');
    } finally {
      setCreatingServer(false);
    }
  };

  const handleDelete = async (filename: string) => {
    const ok = await confirmAlert(
      'Hapus File Backup?',
      `File ${filename} akan dihapus permanen dari server.`
    );
    if (!ok) return;

    setDeletingName(filename);
    try {
      const res = await fetch(`/api/tu/backup/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Gagal menghapus file backup.', 'error');
      } else {
        showToast('File backup berhasil dihapus.', 'success');
        setFiles((prev) => prev.filter((f) => f.filename !== filename));
      }
    } catch {
      showToast('Terjadi kesalahan saat menghapus file.', 'error');
    } finally {
      setDeletingName(null);
    }
  };

  const handleRestoreFromServer = async (filename: string) => {
    if (restoringName || uploadingRestore) return;
    const ok = await confirmAlert(
      'Restore Database dari Server?',
      `Seluruh data saat ini akan ditimpa dengan isi file ${filename}. Pastikan Anda sudah memiliki cadangan terbaru sebelum melanjutkan.`
    );
    if (!ok) return;

    setRestoringName(filename);
    setRestoreInfo(null);
    try {
      const res = await fetch('/api/tu/backup/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Gagal melakukan restore database.', 'error');
      } else {
        setRestoreInfo({
          executedStatements: data.executedStatements,
          durationMs: data.durationMs,
        });
        showToast(`Restore berhasil (${data.executedStatements} statement SQL).`, 'success');
        await refreshList();
      }
    } catch {
      showToast('Terjadi kesalahan saat restore database.', 'error');
    } finally {
      setRestoringName(null);
    }
  };

  const handleUploadRestore = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedFile || uploadingRestore || restoringName) return;

    const ok = await confirmAlert(
      'Restore Database dari File Upload?',
      `Seluruh data saat ini akan ditimpa dengan isi file ${selectedFile.name}. Tindakan ini tidak dapat dibatalkan.`
    );
    if (!ok) return;

    setUploadingRestore(true);
    setRestoreInfo(null);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      const res = await fetch('/api/tu/backup/restore', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Gagal melakukan restore database.', 'error');
      } else {
        setRestoreInfo({
          executedStatements: data.executedStatements,
          durationMs: data.durationMs,
        });
        setSelectedFile(null);
        showToast(`Restore berhasil (${data.executedStatements} statement SQL).`, 'success');
        await refreshList();
      }
    } catch {
      showToast('Terjadi kesalahan saat mengunggah dan restore file.', 'error');
    } finally {
      setUploadingRestore(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1A1A2E]">Backup Database</h1>
        <p className="text-sm text-[#6B7280] mt-1">
          Buat cadangan lengkap database MySQL (struktur tabel, view, dan seluruh data) untuk keperluan arsip atau pemulihan.
        </p>
      </div>

      {/* Ringkasan Database */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)] p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">Database Aktif</p>
          <p className="text-lg font-semibold text-[#1A1A2E] mt-1 truncate">{stats.databaseName || '-'}</p>
        </div>
        <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)] p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">Jumlah Tabel</p>
          <p className="text-lg font-semibold text-[#1A1A2E] mt-1">{stats.tableCount.toLocaleString('id-ID')}</p>
        </div>
        <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)] p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">Perkiraan Total Baris</p>
          <p className="text-lg font-semibold text-[#1A1A2E] mt-1">{stats.totalRows.toLocaleString('id-ID')}</p>
        </div>
        <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)] p-5">
          <p className="text-xs uppercase tracking-wider text-[#6B7280] font-medium">Ukuran Data &amp; Index</p>
          <p className="text-lg font-semibold text-[#1A1A2E] mt-1">{formatBytes(stats.totalSizeBytes)}</p>
        </div>
      </div>

      {/* Aksi Backup */}
      <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)]">
        <div className="border-b border-[rgba(0,0,0,0.04)] px-6 py-4">
          <h3 className="font-semibold text-[#1A1A2E]">Buat Backup Baru</h3>
        </div>
        <div className="p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <label htmlFor="backup-format" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
                Format File Backup
              </label>
              <select
                id="backup-format"
                value={format}
                onChange={(e) => setFormat(e.target.value === 'sql' ? 'sql' : 'gz')}
                className="w-full sm:max-w-xs bg-[#F8F9FB] border border-[rgba(0,0,0,0.08)] rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-[#DC2626] outline-none transition-all"
              >
                <option value="gz">Terkompresi (.sql.gz) — Direkomendasikan</option>
                <option value="sql">SQL Polos (.sql)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={handleDirectDownload}
              disabled={downloadingDirect || creatingServer}
              className="bg-[#DC2626] text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-[#B91C1C] active:scale-[0.98] disabled:opacity-50 transition-all inline-flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              {downloadingDirect ? 'Menyiapkan Unduhan...' : 'Unduh Backup Langsung'}
            </button>

            <button
              type="button"
              onClick={handleCreateServerBackup}
              disabled={creatingServer || downloadingDirect}
              className="bg-[#1A1A2E] text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-[#2A2A44] active:scale-[0.98] disabled:opacity-50 transition-all inline-flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" />
              </svg>
              {creatingServer ? 'Membuat Backup...' : 'Simpan Backup di Server'}
            </button>
          </div>

          <p className="text-xs text-[#6B7280]">
            Proses backup menggunakan snapshot transaksi konsisten (<code className="bg-[#F8F9FB] px-1 py-0.5 rounded">REPEATABLE READ</code>) sehingga tidak mengunci aktivitas guru atau siswa.
          </p>
        </div>
      </div>

      {/* Restore Database dari Upload */}
      <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)]">
        <div className="border-b border-[rgba(0,0,0,0.04)] px-6 py-4">
          <h3 className="font-semibold text-[#1A1A2E]">Restore Database</h3>
        </div>
        <form onSubmit={handleUploadRestore} className="p-6 space-y-4">
          <div>
            <label htmlFor="restore-file" className="block text-sm font-medium text-[#1A1A2E] mb-1.5">
              Unggah File Backup (.sql atau .sql.gz)
            </label>
            <input
              id="restore-file"
              type="file"
              accept=".sql,.gz,.sql.gz"
              onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
              className="block w-full sm:max-w-md text-sm text-[#1A1A2E] file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-medium file:bg-[#F8F9FB] file:text-[#1A1A2E] hover:file:bg-[#EEF2F7] border border-[rgba(0,0,0,0.08)] rounded-xl cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!selectedFile || uploadingRestore || Boolean(restoringName)}
              className="bg-[#D97706] text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-[#B45309] active:scale-[0.98] disabled:opacity-50 transition-all inline-flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
              {uploadingRestore ? 'Memulihkan Database...' : 'Restore dari File Upload'}
            </button>
          </div>

          {restoreInfo && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800">
              Restore selesai: <strong>{restoreInfo.executedStatements.toLocaleString('id-ID')}</strong> statement SQL dijalankan dalam{' '}
              <strong>{(restoreInfo.durationMs / 1000).toFixed(2)} detik</strong>.
            </div>
          )}

          <p className="text-xs text-[#DC2626]/80">
            Peringatan: Proses restore akan menimpa struktur dan data tabel yang ada di database aktif.
          </p>
        </form>
      </div>

      {/* Daftar File Backup di Server */}
      <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)]">
        <div className="border-b border-[rgba(0,0,0,0.04)] px-6 py-4 flex items-center justify-between">
          <h3 className="font-semibold text-[#1A1A2E]">Riwayat Backup di Server</h3>
          <span className="text-xs text-[#6B7280]">{files.length} file tersimpan</span>
        </div>
        <div className="p-6">
          {files.length === 0 ? (
            <div className="text-center py-8 text-sm text-[#6B7280]">
              Belum ada file backup yang tersimpan di server. Klik &ldquo;Simpan Backup di Server&rdquo; untuk membuat cadangan pertama.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[rgba(0,0,0,0.04)]">
                    <th className="text-left px-3 py-3 text-[#6B7280] text-xs uppercase tracking-wider font-medium">No</th>
                    <th className="text-left px-3 py-3 text-[#6B7280] text-xs uppercase tracking-wider font-medium">Nama File</th>
                    <th className="text-left px-3 py-3 text-[#6B7280] text-xs uppercase tracking-wider font-medium">Ukuran</th>
                    <th className="text-left px-3 py-3 text-[#6B7280] text-xs uppercase tracking-wider font-medium">Tanggal Dibuat</th>
                    <th className="text-right px-3 py-3 text-[#6B7280] text-xs uppercase tracking-wider font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {files.map((file, idx) => (
                    <tr key={file.filename} className="border-b border-[rgba(0,0,0,0.03)] hover:bg-[#F8F9FB] transition-colors">
                      <td className="px-3 py-3 text-[#1A1A2E]/70">{idx + 1}</td>
                      <td className="px-3 py-3 font-mono text-xs text-[#1A1A2E]">{file.filename}</td>
                      <td className="px-3 py-3 text-[#1A1A2E]/80">{formatBytes(file.sizeBytes)}</td>
                      <td className="px-3 py-3 text-[#1A1A2E]/80">{formatDateTime(file.createdAt)}</td>
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-3">
                          <a
                            href={`/api/tu/backup/${encodeURIComponent(file.filename)}`}
                            className="text-[#2563EB] hover:text-[#1D4ED8] text-xs font-medium transition-colors"
                          >
                            Unduh
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRestoreFromServer(file.filename)}
                            disabled={Boolean(restoringName) || uploadingRestore}
                            className="text-[#D97706] hover:text-[#B45309] text-xs font-medium disabled:opacity-50 transition-colors"
                          >
                            {restoringName === file.filename ? 'Memulihkan...' : 'Restore'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(file.filename)}
                            disabled={deletingName === file.filename || Boolean(restoringName)}
                            className="text-[#DC2626]/80 hover:text-[#DC2626] text-xs font-medium disabled:opacity-50 transition-colors"
                          >
                            {deletingName === file.filename ? 'Menghapus...' : 'Hapus'}
                          </button>
                        </div>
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
