'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useState, useEffect } from 'react';
import { getGuruTugas, GuruTugas } from '@/lib/actions/guru-actions';

const ALL_MENU_SECTIONS = [
  {
    section: 'Main',
    roles: ['ALL'] as string[],
    items: [
      { label: 'Dashboard', href: '/guru', icon: 'M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zm0 8a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zm12 0a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z' },
    ],
  },
  {
    section: 'Penilaian',
    roles: ['ALL'] as string[],
    items: [
      { label: 'Tujuan Pembelajaran', href: '/guru/tujuan-pembelajaran', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
      { label: 'Penilaian Angka', href: '/guru/kelas-ku', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
    ],
  },
  {
    section: 'Ekstrakurikuler',
    roles: ['EXTRA'] as string[],
    items: [
      { label: 'Ekstra', href: '/guru/ekstra', icon: 'M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z' },
    ],
  },
  {
    section: 'Organisasi',
    roles: ['ORG'] as string[],
    items: [
      { label: 'Organisasi', href: '/guru/organisasi', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
    ],
  },
  {
    section: 'Kelas (Wali Kelas)',
    roles: ['WALI'] as string[],
    items: [
      { label: 'Anggota Kelas', href: '/guru/anggota-kelas', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857' },
      { label: 'Rekap Presensi', href: '/guru/rekap-presensi', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
      { label: 'Leger Nilai & Absen', href: '/guru/lager-nilai-kelas', icon: 'M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z' },
      { label: 'Catatan Wali', href: '/guru/catatan-wali', icon: 'M11 4H6a2 2 0 00-2 2v13a2 2 0 002 2h13a2 2 0 002-2v-5m-1.414-8.414a2 2 0 112.828 2.828L11.828 17H9v-2.828l6.586-6.586z' },
      { label: 'Daftar Rapor', href: '/guru/catatan-rapor', icon: 'M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z' },
      { label: 'Buku Induk', href: '/guru/buku-induk', icon: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253' },
    ],
  },
  {
    section: 'Bimbingan Konseling',
    roles: ['BK'] as string[],
    items: [
      { label: 'Dashboard BK', href: '/guru/bk', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
      { label: 'Agenda Harian', href: '/guru/bk/agenda', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
      { label: 'Layanan BK', href: '/guru/bk/layanan', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
      { label: 'Rekap BK', href: '/guru/bk/rekap', icon: 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
      { label: 'Data Siswa BK', href: '/guru/bk/siswa', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
    ],
  },
  {
    section: 'Tambahan',
    roles: ['ALL'] as string[],
    items: [
      { label: 'Piket Harian', href: '/guru/piket-harian', icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
      { label: 'Absensi Piket', href: '/guru/absensi-piket', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
      { label: 'Rekap Absensi BK', href: '/guru/rekap-absensi-bk', icon: 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
      { label: 'Prakerin', href: '/guru/prakerin', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
      { label: 'P5BK', href: '/guru/p5bk', icon: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z' },
      { label: 'Kokurikuler', href: '/guru/kokurikuler', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    ],
  },
];

function getVisibleSections(tugas: GuruTugas | null) {
  if (!tugas) return ALL_MENU_SECTIONS; // fallback: show all
  return ALL_MENU_SECTIONS.filter((group) => {
    if (group.roles.includes('ALL')) return true;
    if (group.roles.includes('WALI') && tugas.isWaliKelas) return true;
    if (group.roles.includes('EXTRA') && tugas.isPembinaEkstra) return true;
    if (group.roles.includes('ORG') && tugas.isPembinaOrganisasi) return true;
    if (group.roles.includes('BK') && tugas.isGuruBK) return true;
    return false;
  });
}

type MenuItem = { label: string; href: string; icon: string; badge?: string };

function getVisibleItems(items: MenuItem[], section: string, tugas: GuruTugas | null): MenuItem[] {
  if (!tugas) return items;
  if (section === 'Ekstrakurikuler' && tugas.ekstraList.length > 0) {
    return tugas.ekstraList.map((e) => ({
      label: e.nama_eskul,
      href: `/guru/ekstra?id_eskul=${e.id_eskul}`,
      icon: 'M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z',
      badge: e.belumLengkap ? '!' : undefined,
    }));
  }
  if (section === 'Organisasi') {
    return items.map((item) => ({
      ...item,
      badge: tugas.organisasiBelum > 0 ? String(tugas.organisasiBelum) : undefined,
    }));
  }
  const visibilityMap: Record<string, keyof GuruTugas> = {
    '/guru/piket-harian': 'isPiketHarian',
    '/guru/absensi-piket': 'isPiketHarian',
    '/guru/rekap-absensi-bk': 'isGuruBK',
    '/guru/prakerin': 'isPembimbingPrakerin',
    '/guru/p5bk': 'isP5BK',
    '/guru/kokurikuler': 'isKokurikuler',
  };
  return items.filter((item) => {
    const flag = visibilityMap[item.href];
    return !flag || tugas[flag];
  });
}

import type { SidebarPeriodeData } from '@/lib/sekolah-helper';

export default function SidebarGuru({ data }: { data?: SidebarPeriodeData }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [collapsed, setCollapsed] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({});
  const [tugas, setTugas] = useState<GuruTugas | null>(null);
  const [logo, setLogo] = useState<string | null>(null);

  const options = data?.options || [];
  const currentValue = data?.currentValue || '';
  const activeLabel = data?.activeLabel || 'Data Aktif';

  const handleFilterChange = (val: string) => {
    const opt = options.find((o) => o.value === val);
    const f = document.createElement('form');
    f.method = 'POST';
    f.action = '/api/tu/view-filter';
    if (!opt) {
      const i = document.createElement('input');
      i.name = 'action'; i.value = 'clear'; i.type = 'hidden';
      f.appendChild(i);
    } else {
      const i1 = document.createElement('input');
      i1.name = 'tahun'; i1.value = opt.tahun; i1.type = 'hidden';
      const i2 = document.createElement('input');
      i2.name = 'semester'; i2.value = opt.semester; i2.type = 'hidden';
      f.appendChild(i1); f.appendChild(i2);
    }
    const r = document.createElement('input');
    r.name = 'redirect'; r.value = window.location.pathname + window.location.search; r.type = 'hidden';
    f.appendChild(r);
    document.body.appendChild(f);
    f.submit();
  };

  useEffect(() => {
    getGuruTugas().then(setTugas);
    fetch('/api/sekolah-logo')
      .then(res => res.json())
      .then(data => {
        if (data.logo) {
          setLogo(`/api/uploads/sekolah/${data.logo}`);
        }
      })
      .catch(() => {});
  }, []);

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const isActive = (href: string) => {
    // Halaman detail penilaian masih bagian dari menu Penilaian Angka.
    if (href === '/guru/kelas-ku' && pathname.startsWith('/guru/penilaian')) {
      return true;
    }

    const [hrefPath, hrefQuery] = href.split('?');
    if (hrefQuery) {
      const hp = new URLSearchParams(hrefQuery);
      return pathname === hrefPath && Array.from(hp.entries()).every(([k, v]) => searchParams.get(k) === v);
    }
    return pathname === href;
  };
  const visibleSections = getVisibleSections(tugas);

  return (
    <>
      {/* Mobile overlay */}
      <div
        className={`fixed inset-0 bg-black/40 z-20 transition-opacity duration-300 lg:hidden ${collapsed ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'}`}
        onClick={() => setCollapsed(false)}
      />

      {/* Sidebar */}
      <aside
        className={`fixed top-0 left-0 z-30 h-full w-64 bg-[#EEF2F7] text-[#1E293B] flex flex-col shadow-[6px_0_18px_rgba(163,177,198,0.25)] transform transition-transform duration-300 ease-out lg:translate-x-0 lg:static lg:z-auto ${collapsed ? 'translate-x-0' : '-translate-x-full'}`}
      >
        {/* Logo */}
        <div className="h-16 flex items-center px-6 border-b border-[#DCE3EE]">
          <Link href="/guru" className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center bg-[#E6ECF5] shadow-[4px_4px_10px_rgba(163,177,198,0.35),-4px_-4px_10px_rgba(255,255,255,0.9)] overflow-hidden">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- gambar dinamis dari /api/uploads, tidak lewat optimizer
                <img
                  src={logo}
                  alt="Logo"
                  className="w-full h-full object-contain"
                  onError={() => setLogo(null)}
                />
              ) : (
                <svg className="w-4 h-4 text-[#2563EB]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
                </svg>
              )}
            </div>
            <div>
              <h1 className="text-sm font-semibold tracking-tight">Guru/Wali</h1>
              <p className="text-[11px] text-[#64748B]">E-Rapor SMK</p>
            </div>
          </Link>
        </div>

        {/* Year/Semester Filter */}
        {options.length > 0 && (
          <div className="px-4 py-3 border-b border-[#DCE3EE]">
            <p className="text-[10px] font-semibold text-[#64748B] uppercase tracking-widest mb-2">
              Filter Periode
            </p>
            <select
              value={currentValue}
              onChange={(e) => handleFilterChange(e.target.value)}
              className="w-full text-xs bg-white/70 text-[#1E293B] border border-[#DCE3EE] rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500/30 transition"
            >
              <option value="" className="bg-white">Data Aktif ({activeLabel})</option>
              {options.map((o) => (
                <option key={o.value} value={o.value} className="bg-white">
                  {o.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Menu */}
        <nav className="sidebar-scroll flex-1 overflow-y-auto py-3 px-3 space-y-1">
          {tugas === null && (
            <div className="flex items-center justify-center py-10">
              <div className="w-5 h-5 border-2 border-[#CBD5E1] border-t-[#2563EB] rounded-full animate-spin" />
            </div>
          )}
          {tugas !== null && visibleSections.map((group) => (
            <div key={group.section}>
              <button
                onClick={() => toggleSection(group.section)}
                className="w-full flex items-center justify-between px-3 py-2 text-[10px] font-semibold text-[#64748B] uppercase tracking-widest hover:text-[#475569] transition-colors"
              >
                {group.section}
                <svg
                  className={`w-3 h-3 transition-transform duration-200 ${expandedSections[group.section] !== false ? 'rotate-90' : ''}`}
                  fill="none" stroke="currentColor" viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
              {(expandedSections[group.section] !== false) && (
                <div className="space-y-0.5 mt-0.5">
                  {getVisibleItems(group.items, group.section, tugas).map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all duration-150 ${
                        isActive(item.href)
                          ? 'neu-inset-blue'
                          : 'text-[#64748B] hover:bg-white/60 hover:text-[#1E293B]'
                      }`}
                    >
                      <svg className="w-4 h-4 flex-shrink-0 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                      </svg>
                      <span className="text-sm">{item.label}</span>
                      {item.badge && (
                        <span className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-100 px-1.5 text-[10px] font-semibold text-amber-700">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </aside>

      {/* Mobile toggle button */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="fixed top-4 left-4 z-40 lg:hidden bg-[#EEF2F7] text-[#1E293B] p-2 rounded-lg premium-shadow"
      >
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={collapsed ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
        </svg>
      </button>
    </>
  );
}
