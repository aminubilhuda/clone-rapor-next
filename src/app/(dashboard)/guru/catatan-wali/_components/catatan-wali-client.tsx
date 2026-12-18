'use client';

import { useEffect, useMemo, useState } from 'react';
import CatatanWaliEditor from '@/components/guru/catatan-wali-editor';

interface KelasItem {
  id_kelas: number;
  nama_kelas: string;
}

interface SiswaItem {
  id_kelas: number;
  id_siswa: number;
  nama_siswa: string;
  nis: string | null;
  nisn: string | null;
  catatan: string;
  nilai_akhir: { id_mapel: number; nama_mapel: string; nilai: number | null }[];
}

interface Props {
  kelasList: KelasItem[];
  initialSiswa: SiswaItem[];
}

type FilterStatus = 'semua' | 'belum';

export default function CatatanWaliClient({ kelasList, initialSiswa }: Props) {
  const [selectedKelas, setSelectedKelas] = useState(kelasList[0]?.id_kelas || 0);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('semua');
  const [siswaList, setSiswaList] = useState(initialSiswa);

  useEffect(() => {
    setSiswaList(initialSiswa);
  }, [initialSiswa]);

  const siswaKelas = useMemo(
    () => siswaList.filter((siswa) => siswa.id_kelas === selectedKelas),
    [selectedKelas, siswaList]
  );

  const filteredSiswa = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return siswaKelas.filter((siswa) => {
      const matchesSearch = !keyword || [siswa.nama_siswa, siswa.nis, siswa.nisn]
        .some((value) => String(value || '').toLowerCase().includes(keyword));
      const matchesStatus = filterStatus === 'semua' || !siswa.catatan.trim();
      return matchesSearch && matchesStatus;
    });
  }, [filterStatus, search, siswaKelas]);

  const namaKelas = kelasList.find((kelas) => kelas.id_kelas === selectedKelas)?.nama_kelas || '';
  const jumlahTerisi = siswaKelas.filter((siswa) => siswa.catatan.trim()).length;
  const progress = siswaKelas.length ? Math.round((jumlahTerisi / siswaKelas.length) * 100) : 0;

  const updateCatatan = (idSiswa: number, catatan: string) => {
    setSiswaList((current) => current.map((siswa) =>
      siswa.id_siswa === idSiswa && siswa.id_kelas === selectedKelas
        ? { ...siswa, catatan }
        : siswa
    ));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-blue-600">Pendampingan siswa · {namaKelas}</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Catatan Wali</h1>
          <p className="mt-1 text-sm text-slate-500">Lihat nilai akhir sebagai acuan untuk menulis perkembangan dan motivasi siswa.</p>
        </div>
        <div className="min-w-48 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>Kelengkapan {namaKelas}</span>
            <span>{jumlahTerisi}/{siswaKelas.length}</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded bg-gray-100">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[{ label: 'Peserta didik', value: siswaKelas.length }, { label: 'Catatan terisi', value: jumlahTerisi }, { label: 'Belum terisi', value: siswaKelas.length - jumlahTerisi }].map(item => (
          <div key={item.label} className="rounded-xl border border-slate-200 bg-white px-4 py-4 shadow-sm">
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="grid gap-3 sm:grid-cols-2">
          {kelasList.length > 1 ? (
            <div>
              <label htmlFor="catatan-kelas" className="mb-1.5 block text-sm font-medium text-gray-700">Kelas</label>
              <select
                id="catatan-kelas"
                value={selectedKelas}
                onChange={(event) => setSelectedKelas(Number(event.target.value))}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15"
              >
                {kelasList.map((kelas) => (
                  <option key={kelas.id_kelas} value={kelas.id_kelas}>{kelas.nama_kelas}</option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <span className="mb-1.5 block text-sm font-medium text-gray-700">Kelas</span>
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm font-medium text-gray-700">{namaKelas}</div>
            </div>
          )}
          <div>
            <label className="mb-1.5 block text-sm font-medium text-gray-700" htmlFor="cari-siswa">Cari siswa</label>
            <input
              id="cari-siswa"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nama, NIS, atau NISN"
              className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 rounded-lg bg-gray-100 p-1" aria-label="Filter status catatan">
          <button
            type="button"
            onClick={() => setFilterStatus('semua')}
            aria-pressed={filterStatus === 'semua'}
            className={`rounded-md px-3 py-2 text-sm font-medium transition ${filterStatus === 'semua' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
          >
            Semua
          </button>
          <button
            type="button"
            onClick={() => setFilterStatus('belum')}
            aria-pressed={filterStatus === 'belum'}
            className={`rounded-md px-3 py-2 text-sm font-medium transition ${filterStatus === 'belum' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}
          >
            Belum Terisi
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>Menampilkan {filteredSiswa.length} dari {siswaKelas.length} siswa</span>
        <span>Catatan tersimpan otomatis dan tampil pada rapor.</span>
      </div>

      {filteredSiswa.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center">
          <p className="text-sm font-medium text-gray-700">Tidak ada siswa yang sesuai</p>
          <p className="mt-1 text-sm text-gray-500">Ubah pencarian atau filter status catatan.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSiswa.map((siswa, index) => (
            <article
              key={`${siswa.id_kelas}_${siswa.id_siswa}`}
              aria-label={`Catatan dan nilai ${siswa.nama_siswa}`}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-xs font-semibold text-blue-700">{index + 1}</span>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold leading-6 text-slate-900">{siswa.nama_siswa}</h2>
                  <p className="mt-0.5 flex flex-wrap gap-x-4 text-xs text-slate-500"><span>NIS {siswa.nis || '—'}</span><span>NISN {siswa.nisn || '—'}</span></p>
                </div>
              </div>
              <div className="grid md:grid-cols-[minmax(200px,0.8fr)_minmax(0,1.4fr)]">
              <div className="border-b border-slate-100 bg-slate-50/70 p-5 md:border-b-0 md:border-r">
                <p className="text-xs font-semibold text-slate-700">Nilai akhir mata pelajaran</p>
                <p className="mt-1 text-[11px] text-slate-500">Nilai yang tercatat pada periode ini.</p>
                {siswa.nilai_akhir.length ? (
                  <details className="mt-3" open={siswa.nilai_akhir.length <= 1}>
                    <summary className="cursor-pointer text-xs font-medium text-blue-700">Lihat {siswa.nilai_akhir.length} mata pelajaran</summary>
                    <dl className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                      {siswa.nilai_akhir.map(mapel => (
                        <div key={mapel.id_mapel} className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5">
                          <dt className="text-xs leading-5 text-slate-600">{mapel.nama_mapel}</dt>
                          <dd className="shrink-0 rounded-md bg-blue-50 px-2 py-1 text-sm font-semibold text-blue-700 tabular-nums">{mapel.nilai !== null && Number.isFinite(mapel.nilai) ? new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(mapel.nilai) : '—'}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                ) : <p className="mt-3 text-xs text-slate-500">Nilai akhir belum tersedia.</p>}
              </div>
              <div className="p-5">
                <p className="mb-2 text-xs font-semibold text-slate-700">Catatan untuk rapor</p>
                <CatatanWaliEditor
                  idKelas={siswa.id_kelas}
                  idSiswa={siswa.id_siswa}
                  initialValue={siswa.catatan}
                  siswaName={siswa.nama_siswa}
                  onSaved={(catatan) => updateCatatan(siswa.id_siswa, catatan)}
                />
              </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
