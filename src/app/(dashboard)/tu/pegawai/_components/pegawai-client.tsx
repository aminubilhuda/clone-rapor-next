'use client';

import { useState } from 'react';
import { useToast } from '@/components/ui/toast-provider';
import { updatePegawai, deletePegawai } from '@/lib/actions/pegawai-actions';
import ModalPegawai from './modal-pegawai';
import ModalHapus from './modal-hapus';
import ModalCetakKartu from './modal-cetak-kartu';

const COLUMNS = [
  { key: 'id_user', label: 'ID' },
  { key: 'nama', label: 'Nama' },
  { key: 'nama_jabatan', label: 'Jabatan' },
  { key: 'jenis_kelamin', label: 'Kelamin' },
  { key: 'kontak', label: 'Kontak' },
  { key: 'nip', label: 'NIP' },
  { key: 'username', label: 'Username' },
  { key: 'bk_display', label: 'BK' },
  { key: '_aksi', label: 'Aksi' },
];

interface PegawaiClientProps {
  pegawai: any[];
  refJabatan: any[];
  refKelamin: any[];
  refAgama: any[];
  refKepegawaian: any[];
  refTugasTambahan: any[];
}

export default function PegawaiClient({
  pegawai,
  refJabatan, refKelamin, refAgama, refKepegawaian, refTugasTambahan,
}: PegawaiClientProps) {
  const { showToast } = useToast();

  // Search & pagination
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(10);

  const filtered = pegawai.filter((row) =>
    COLUMNS.filter((c) => c.key !== '_aksi').some((col) =>
      String(row[col.key] ?? '').toLowerCase().includes(search.toLowerCase())
    )
  );

  const actualPerPage = perPage === 0 ? filtered.length : perPage;
  const totalPages = Math.max(1, Math.ceil(filtered.length / actualPerPage));
  const safePage = Math.min(page, totalPages - 1);
  const paginatedData = filtered.slice(safePage * actualPerPage, (safePage + 1) * actualPerPage);

  // Modal state
  const [modalEdit, setModalEdit] = useState(false);
  const [modalHapus, setModalHapus] = useState(false);
  const [selected, setSelected] = useState<any | null>(null);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [modalCetak, setModalCetak] = useState(false);
  const [cetakTargets, setCetakTargets] = useState<any[]>([]);

  const openTambah = () => { setSelected(null); setModalEdit(true); };
  const openEdit = (row: any) => { setSelected(row); setModalEdit(true); };
  const openHapus = (row: any) => { setSelected(row); setModalHapus(true); };
  const closeModals = () => { setModalEdit(false); setModalHapus(false); setSelected(null); };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const pageIds = paginatedData.map((r) => Number(r.id_user)).filter((n) => !Number.isNaN(n));
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectPage = () => {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const openCetakSingle = (row: any) => {
    setCetakTargets([row]);
    setModalCetak(true);
  };

  const openCetakSelected = () => {
    const targets = pegawai.filter((p) => selectedIds.includes(Number(p.id_user)));
    if (targets.length === 0) return;
    setCetakTargets(targets);
    setModalCetak(true);
  };

  const handleSave = async (formData: FormData) => {
    const result = await updatePegawai(formData);
    if (result.success) {
      showToast('Data pegawai berhasil disimpan!', 'success');
      closeModals();
    } else {
      showToast(result.error || 'Gagal menyimpan data!', 'error');
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    const result = await deletePegawai(selected.id_user);
    if (result.success) {
      showToast('Data pegawai berhasil dihapus!', 'success');
      closeModals();
    } else {
      showToast(result.error || 'Gagal menghapus data!', 'error');
    }
  };

  return (
    <>
      <div className="bg-white rounded-xl premium-shadow border border-[rgba(0,0,0,0.04)]">
        <div className="border-b border-[rgba(0,0,0,0.04)] px-6 py-4 flex flex-wrap items-center justify-between gap-2">
          <h5 className="font-semibold text-[#1A1A2E]">Daftar Pegawai</h5>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openCetakSelected}
              disabled={selectedIds.length === 0}
              className="bg-[#1A1A2E] text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-[#2A2A44] active:scale-[0.98] disabled:opacity-40 transition-all inline-flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
              Cetak Kartu {selectedIds.length > 0 ? `(${selectedIds.length})` : ''}
            </button>
            <button onClick={openTambah} className="bg-[#DC2626] text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-[#B91C1C] active:scale-[0.98] transition-all">
              + Tambah Pegawai
            </button>
          </div>
        </div>
        <div className="p-4">
          <div className="mb-4 flex items-center gap-4 flex-wrap">
            <input
              type="text"
              placeholder="Cari data..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0); }}
              className="w-full md:w-64 bg-[#F8F9FB] border border-[rgba(0,0,0,0.08)] rounded-xl px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-red-500/20 focus:border-[#DC2626] outline-none transition-all"
            />
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <span>Tampil:</span>
              <select
                value={perPage}
                onChange={(e) => { setPerPage(Number(e.target.value)); setPage(0); }}
                className="bg-[#F8F9FB] border border-[rgba(0,0,0,0.08)] rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-red-500/20 outline-none transition-all"
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={0}>All</option>
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[rgba(0,0,0,0.04)]">
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectPage}
                      aria-label="Pilih semua pegawai di halaman ini"
                      className="rounded accent-[#DC2626] cursor-pointer"
                    />
                  </th>
                  {COLUMNS.map((col) => (
                    <th key={col.key} className="text-left px-4 py-3 text-[#6B7280] text-xs uppercase tracking-wider font-medium">
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginatedData.length === 0 ? (
                  <tr>
                    <td colSpan={COLUMNS.length + 1} className="text-center py-16 text-[#6B7280]">
                      Tidak ada data
                    </td>
                  </tr>
                ) : (
                  paginatedData.map((row, i) => (
                    <tr key={row.id_user ?? i} className="border-b border-[rgba(0,0,0,0.03)] hover:bg-[#F8F9FB] transition-colors">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(Number(row.id_user))}
                          onChange={() => toggleSelect(Number(row.id_user))}
                          aria-label={`Pilih ${row.nama}`}
                          className="rounded accent-[#DC2626] cursor-pointer"
                        />
                      </td>
                      {COLUMNS.map((col) => {
                        if (col.key === '_aksi') {
                          return (
                            <td key={col.key} className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => openCetakSingle(row)}
                                  className="text-[#2563EB]/80 hover:text-[#2563EB] transition-colors"
                                  title="Cetak Kartu Akun"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                  </svg>
                                </button>
                                <button
                                  onClick={() => openEdit(row)}
                                  className="text-[#DC2626]/70 hover:text-[#DC2626] transition-colors"
                                  title="Edit"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                </button>
                                <button
                                  onClick={() => openHapus(row)}
                                  className="text-[#DC2626]/70 hover:text-[#DC2626] transition-colors"
                                  title="Hapus"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              </div>
                            </td>
                          );
                        }
                        return (
                          <td key={col.key} className="px-4 py-3">
                            {row[col.key] ?? '-'}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-[#6B7280]">
            <span>Total: {filtered.length} data</span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1">
                <button onClick={() => setPage(0)} disabled={safePage === 0} className="px-2 py-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">&laquo;</button>
                <button onClick={() => setPage(safePage - 1)} disabled={safePage === 0} className="px-2 py-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">&lsaquo;</button>
                <span className="px-3 text-gray-600">{safePage + 1} / {totalPages}</span>
                <button onClick={() => setPage(safePage + 1)} disabled={safePage >= totalPages - 1} className="px-2 py-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">&rsaquo;</button>
                <button onClick={() => setPage(totalPages - 1)} disabled={safePage >= totalPages - 1} className="px-2 py-1 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed">&raquo;</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <ModalPegawai
        open={modalEdit}
        onClose={closeModals}
        pegawai={selected}
        refJabatan={refJabatan}
        refKelamin={refKelamin}
        refAgama={refAgama}
        refKepegawaian={refKepegawaian}
        refTugasTambahan={refTugasTambahan}
        onSave={handleSave}
      />

      <ModalHapus
        open={modalHapus}
        onClose={closeModals}
        pegawai={selected}
        onConfirm={handleDelete}
      />

      <ModalCetakKartu
        open={modalCetak}
        onClose={() => setModalCetak(false)}
        targets={cetakTargets}
      />
    </>
  );
}
