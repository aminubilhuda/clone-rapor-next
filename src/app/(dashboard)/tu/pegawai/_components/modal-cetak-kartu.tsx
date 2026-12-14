'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/toast-provider';

interface PegawaiRingkas {
  id_user: number;
  nama: string;
  username: string;
  nama_jabatan?: string;
}

interface ModalCetakKartuProps {
  open: boolean;
  onClose: () => void;
  targets: PegawaiRingkas[];
}

export default function ModalCetakKartu({ open, onClose, targets }: ModalCetakKartuProps) {
  const { showToast } = useToast();
  const [mode, setMode] = useState<'random' | 'custom'>('random');
  const [customPassword, setCustomPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    if (targets.length === 0 || loading) return;
    if (mode === 'custom' && customPassword.trim().length < 4) {
      showToast('Password default minimal 4 karakter.', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/tu/pegawai/cetak-kartu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userIds: targets.map((t) => t.id_user),
          mode,
          customPassword: mode === 'custom' ? customPassword.trim() : undefined,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        showToast(errData?.error || 'Gagal mencetak kartu pegawai.', 'error');
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const popup = window.open(url, '_blank', 'noopener,noreferrer');
      if (!popup) {
        const a = document.createElement('a');
        a.href = url;
        a.download = 'kartu-akun-pegawai.pdf';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);

      showToast(`Kartu akun untuk ${targets.length} pegawai berhasil dibuat.`, 'success');
      onClose();
    } catch {
      showToast('Terjadi kesalahan saat membuat kartu akun.', 'error');
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => !loading && onClose()}>
      <div
        className="w-full max-w-lg rounded-2xl bg-white shadow-xl border border-[rgba(0,0,0,0.06)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[rgba(0,0,0,0.06)] px-6 py-4">
          <h3 className="font-semibold text-[#1A1A2E]">Cetak Kartu Username &amp; Password</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="text-[#6B7280] hover:text-[#1A1A2E] text-xl leading-none disabled:opacity-50"
            aria-label="Tutup"
          >
            &times;
          </button>
        </div>
        <div className="p-6 space-y-4">
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
          <strong>Perhatian:</strong> Karena password di database terenkripsi (bcrypt), mencetak kartu akan{' '}
          <strong>me-reset password</strong> untuk <strong>{targets.length} pegawai</strong> terpilih sesuai opsi di bawah.
        </div>

        <div className="space-y-2">
          <label className="block text-sm font-medium text-[#1A1A2E]">Mode Password Baru</label>
          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[rgba(0,0,0,0.08)] cursor-pointer hover:bg-[#F8F9FB]">
            <input
              type="radio"
              name="password_mode"
              value="random"
              checked={mode === 'random'}
              onChange={() => setMode('random')}
              className="mt-0.5 accent-[#DC2626]"
            />
            <div>
              <div className="text-sm font-medium text-[#1A1A2E]">Acak otomatis per pegawai (Direkomendasikan)</div>
              <div className="text-xs text-[#6B7280]">Setiap pegawai mendapat password unik 8 karakter tanpa huruf/angka ambigu.</div>
            </div>
          </label>

          <label className="flex items-start gap-2.5 p-3 rounded-xl border border-[rgba(0,0,0,0.08)] cursor-pointer hover:bg-[#F8F9FB]">
            <input
              type="radio"
              name="password_mode"
              value="custom"
              checked={mode === 'custom'}
              onChange={() => setMode('custom')}
              className="mt-0.5 accent-[#DC2626]"
            />
            <div className="flex-1">
              <div className="text-sm font-medium text-[#1A1A2E]">Password default seragam</div>
              <div className="text-xs text-[#6B7280] mb-2">Semua pegawai terpilih diberi password yang sama.</div>
              {mode === 'custom' && (
                <input
                  type="text"
                  value={customPassword}
                  onChange={(e) => setCustomPassword(e.target.value)}
                  placeholder="Contoh: smkan2026"
                  className="w-full bg-white border border-[rgba(0,0,0,0.12)] rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-[#DC2626] outline-none"
                />
              )}
            </div>
          </label>
        </div>

        <div>
          <p className="text-xs font-medium text-[#6B7280] mb-1.5">
            Daftar Pegawai ({targets.length}):
          </p>
          <div className="max-h-36 overflow-y-auto rounded-xl border border-[rgba(0,0,0,0.06)] bg-[#F8F9FB] divide-y divide-[rgba(0,0,0,0.04)] text-xs">
            {targets.map((t) => (
              <div key={t.id_user} className="px-3 py-2 flex items-center justify-between gap-2">
                <span className="font-medium text-[#1A1A2E] truncate">{t.nama}</span>
                <span className="font-mono text-[#6B7280] flex-shrink-0">{t.username}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2 rounded-xl text-sm font-medium text-[#6B7280] hover:bg-gray-100 transition-colors"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            disabled={loading || targets.length === 0}
            className="bg-[#DC2626] text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-[#B91C1C] active:scale-[0.98] disabled:opacity-50 transition-all"
          >
            {loading ? 'Membuat PDF...' : 'Reset & Cetak Kartu (PDF)'}
          </button>
        </div>
        </div>
      </div>
    </div>
  );
}
