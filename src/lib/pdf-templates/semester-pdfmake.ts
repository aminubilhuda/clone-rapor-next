import type {
  Content,
  CustomTableLayout,
  DynamicContent,
  TableCell,
  TDocumentDefinitions,
} from 'pdfmake/interfaces';
import type { SekolahInfo } from './rapor-template';
import type { MapelSemester, SiswaSemesterRapor } from './semester-template';
import { mm, pdfMake } from './pdfmake-runtime';

const PAGE_SIZE = { width: mm(210), height: mm(330) };
const PAGE_MARGINS: [number, number, number, number] = [
  mm(14.5),
  mm(6.2),
  mm(15.7),
  mm(17),
];
const RIGHT_INFORMATION_VALUE_WIDTH = mm(15.2);
const RIGHT_INFORMATION_WIDTH = mm(27 + 4 + 15.2);

const borderlessLayout: CustomTableLayout = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
};

const borderedLayout: CustomTableLayout = {
  hLineWidth: () => 0.75,
  vLineWidth: () => 0.75,
  hLineColor: () => '#000000',
  vLineColor: () => '#000000',
  paddingLeft: () => mm(1.4),
  paddingRight: () => mm(1.4),
  paddingTop: () => mm(1),
  paddingBottom: () => mm(1),
};

function value(input: unknown): string {
  return input === null || input === undefined || input === '' ? '-' : String(input);
}

function informationSide(
  rows: Array<[string, unknown]>,
  options: {
    valueWidth?: number | '*';
    valueAlignment?: 'left' | 'right';
    noWrapValues?: boolean;
  } = {},
): Content {
  return {
    table: {
      widths: [mm(27), mm(4), options.valueWidth ?? '*'],
      body: rows.map(([label, input]) => [
        { text: label, noWrap: true },
        { text: ':', alignment: 'center' },
        {
          text: value(input).toUpperCase(),
          alignment: options.valueAlignment ?? 'left',
          noWrap: options.noWrapValues ?? false,
        },
      ]),
    },
    layout: {
      ...borderlessLayout,
      paddingRight: (columnIndex: number) => columnIndex === 0 ? mm(1) : 0,
      paddingTop: () => mm(0.7),
      paddingBottom: () => mm(0.7),
    },
  };
}

function studentInformation(
  siswa: SiswaSemesterRapor,
  sekolah: SekolahInfo,
  tahunPelajaran: string,
  semesterLabel: string,
): Content {
  return {
    columns: [
      {
        width: '*',
        stack: [informationSide([
          ['Nama', value(siswa.nama_siswa).toUpperCase()],
          ['NIS / NISN', `${siswa.nis || '-'} / ${siswa.nisn || '-'}`],
          ['Nama Sekolah', sekolah.nama_sekolah],
          ['Alamat', sekolah.alamat],
        ])],
      },
      { text: '', width: mm(5) },
      {
        width: RIGHT_INFORMATION_WIDTH,
        stack: [informationSide([
          ['Kelas', siswa.nama_kelas],
          ['Fase', siswa.fase],
          ['Semester', semesterLabel],
          ['Tahun Pelajaran', tahunPelajaran],
        ], {
          valueWidth: RIGHT_INFORMATION_VALUE_WIDTH,
          valueAlignment: 'left',
          noWrapValues: true,
        })],
      },
    ],
    fontSize: 9,
  };
}

function divider(): Content {
  return {
    canvas: [
      {
        type: 'line',
        x1: 0,
        y1: 0,
        x2: mm(179.8),
        y2: 0,
        lineWidth: 0.75,
        lineColor: '#555555',
      },
      {
        type: 'line',
        x1: 0,
        y1: 2,
        x2: mm(179.8),
        y2: 2,
        lineWidth: 0.75,
        lineColor: '#555555',
      },
    ],
    margin: [0, mm(2), 0, mm(3.5)],
  };
}

function competenceText(description: string, goal: string): string {
  return [description, goal].filter(Boolean).join(' ').trim();
}

function competenceTable(mapel: MapelSemester): Content {
  return {
    table: {
      widths: ['*'],
      body: [
        [{ text: competenceText(mapel.deskripsi_max, mapel.tujuan_max) }],
        [{ text: competenceText(mapel.deskripsi_min, mapel.tujuan_min) }],
      ],
    },
    layout: {
      hLineWidth: (i: number) => (i === 1 ? 0.75 : 0),
      vLineWidth: () => 0,
      hLineColor: () => '#000000',
      paddingLeft: () => mm(1.4),
      paddingRight: () => mm(1.4),
      paddingTop: () => mm(1),
      paddingBottom: () => mm(1),
    },
  };
}

function kelompokHeaderId(idSiswa: number, kelompokIndex: number): string {
  return `kelompok-header-${idSiswa}-${kelompokIndex}`;
}

function kelompokFirstRowId(idSiswa: number, kelompokIndex: number): string {
  return `kelompok-first-row-${idSiswa}-${kelompokIndex}`;
}

function buildSubjectTableChunk(
  siswa: SiswaSemesterRapor,
  kelompokEntries: Array<{ kelompok: SiswaSemesterRapor['kelompok_mapels'][number]; index: number }>,
  pageBreakBefore: boolean,
): Content {
  const headerColor = '#E4E6EB';
  const body: TableCell[][] = [[
    { text: 'No', bold: true, alignment: 'center', fillColor: headerColor },
    { text: 'Mata Pelajaran', bold: true, alignment: 'center', fillColor: headerColor },
    { text: 'Nilai', bold: true, alignment: 'center', fillColor: headerColor },
    { text: 'Capaian Kompetensi', bold: true, alignment: 'center', fillColor: headerColor },
  ]];
  const competenceRowIndices = new Set<number>();
  const pushMapel = (
    mapel: MapelSemester,
    nomor: number,
    options: { child?: boolean; firstRowId?: string } = {},
  ) => {
    const nilai = Math.round(Number(mapel.nilai) || 0);
    const nilaiColor = nilai === 0 || nilai < 75 ? '#ff0000' : '#000000';
    const labelMapel = options.child
      ? `${nomor}. ${value(mapel.nama_mapel)}`
      : value(mapel.nama_mapel);
    competenceRowIndices.add(body.length);
    body.push([
      options.child
        ? {}
        : { text: String(nomor), alignment: 'center', verticalAlignment: 'middle' },
      {
        ...(options.firstRowId ? { id: options.firstRowId } : {}),
        text: labelMapel,
        alignment: 'left',
        verticalAlignment: 'middle',
        margin: options.child ? [mm(4), mm(1), 0, mm(1)] : [0, mm(1), 0, mm(1)],
      },
      {
        text: String(nilai),
        alignment: 'center',
        color: nilaiColor,
        verticalAlignment: 'middle',
      },
      competenceTable(mapel),
    ]);
  };

  for (const { kelompok, index: kelompokIndex } of kelompokEntries) {
    const headerId = kelompokHeaderId(siswa.id_siswa, kelompokIndex);
    const firstRowId = kelompokFirstRowId(siswa.id_siswa, kelompokIndex);
    body.push([
      {
        id: headerId,
        text: `${value(kelompok.huruf)}. ${value(kelompok.kelompok)}`,
        colSpan: 4,
        bold: true,
      },
      {},
      {},
      {},
    ]);

    let nomor = 0;
    kelompok.mapels.forEach((mapel, mapelIndex) => {
      const children = mapel.children ?? [];
      const isFirstInKelompok = mapelIndex === 0;

      if (children.length > 0) {
        nomor += 1;
        body.push([
          {
            text: String(nomor),
            rowSpan: 1 + children.length,
            alignment: 'center',
            verticalAlignment: 'top',
            margin: [0, mm(1.2), 0, 0],
          },
          {
            text: value(mapel.nama_mapel),
            bold: true,
            alignment: 'left',
            verticalAlignment: 'middle',
            fillColor: '#F3F4F6',
            margin: [0, mm(2), 0, mm(2)],
          },
          { text: '—', alignment: 'center', verticalAlignment: 'middle', color: '#6B7280', fillColor: '#F3F4F6' },
          { text: '', fillColor: '#F3F4F6' },
        ]);

        children.forEach((child, childIndex) => {
          pushMapel(child, childIndex + 1, {
            child: true,
            firstRowId: isFirstInKelompok && childIndex === 0 ? firstRowId : undefined,
          });
        });
        return;
      }

      nomor += 1;
      pushMapel(mapel, nomor, {
        firstRowId: isFirstInKelompok ? firstRowId : undefined,
      });
    });
  }

  return {
    ...(pageBreakBefore ? { pageBreak: 'before' as const } : {}),
    table: {
      headerRows: 1,
      keepWithHeaderRows: 1,
      widths: [mm(9), mm(45), mm(18), '*'],
      body,
      dontBreakRows: true,
    },
    layout: {
      ...borderedLayout,
      paddingLeft: (columnIndex: number) => (columnIndex === 3 ? 0 : mm(1.4)),
      paddingRight: (columnIndex: number) => (columnIndex === 3 ? 0 : mm(1.4)),
      paddingTop: (rowIndex: number) => (competenceRowIndices.has(rowIndex) ? 0 : mm(1)),
      paddingBottom: (rowIndex: number) => (competenceRowIndices.has(rowIndex) ? 0 : mm(1)),
    },
    fontSize: 9,
  };
}

function subjectTables(
  siswa: SiswaSemesterRapor,
  breakBeforeKelompok: ReadonlySet<string> = new Set(),
): Content[] {
  if (siswa.kelompok_mapels.length === 0) {
    return [buildSubjectTableChunk(siswa, [], false)];
  }

  const chunks: Array<{
    entries: Array<{ kelompok: SiswaSemesterRapor['kelompok_mapels'][number]; index: number }>;
    pageBreakBefore: boolean;
  }> = [];

  siswa.kelompok_mapels.forEach((kelompok, index) => {
    const headerId = kelompokHeaderId(siswa.id_siswa, index);
    const shouldBreak = index > 0 && breakBeforeKelompok.has(headerId);
    if (chunks.length === 0 || shouldBreak) {
      chunks.push({ entries: [{ kelompok, index }], pageBreakBefore: shouldBreak });
    } else {
      chunks[chunks.length - 1].entries.push({ kelompok, index });
    }
  });

  return chunks.map((chunk) => buildSubjectTableChunk(siswa, chunk.entries, chunk.pageBreakBefore));
}

function heading(text: string, top = 5): Content {
  return {
    text,
    bold: true,
    margin: [0, mm(top), 0, mm(2.5)],
  };
}

function prakerinTable(siswa: SiswaSemesterRapor): Content[] {
  const rows: TableCell[][] = [[
    { text: 'No', bold: true, alignment: 'center' },
    { text: 'Mitra DU/DI', bold: true, alignment: 'center' },
    { text: 'Lokasi', bold: true, alignment: 'center' },
    { text: 'Lamanya (Bulan)', bold: true, alignment: 'center' },
    { text: 'Keterangan', bold: true, alignment: 'center' },
  ]];

  if (siswa.prakerin.length === 0) {
    rows.push(Array.from({ length: 5 }, () => ({ text: '-', alignment: 'center' })));
  } else {
    siswa.prakerin.forEach((item, index) => {
      rows.push([
        { text: String(index + 1), alignment: 'center' },
        { text: value(item.mitra) },
        { text: value(item.lokasi), alignment: 'center' },
        { text: value(item.durasi), alignment: 'center' },
        { text: value(item.keterangan) },
      ]);
    });
  }

  return [
    heading('PRAKTIK KERJA INDUSTRI'),
    {
      table: {
        headerRows: 1,
        keepWithHeaderRows: 1,
        widths: [mm(9), mm(35), mm(26), mm(24), '*'],
        body: rows,
        dontBreakRows: true,
      },
      layout: borderedLayout,
    },
  ];
}

function cocurricularBlock(siswa: SiswaSemesterRapor): Content[] {
  return [{
    stack: [
      heading('Kokurikuler'),
      {
        table: {
          widths: ['*'],
          heights: [mm(12)],
          body: [[{ text: siswa.kokurikuler_text || '-' }]],
          dontBreakRows: true,
        },
        layout: borderedLayout,
      },
    ],
    unbreakable: true,
  }];
}

function extracurricularTable(siswa: SiswaSemesterRapor): Content {
  const headerColor = '#E4E6EB';
  const rows: TableCell[][] = [[
    { text: 'No', bold: true, alignment: 'center', fillColor: headerColor },
    { text: 'Ekstrakurikuler', bold: true, alignment: 'center', fillColor: headerColor },
    { text: 'Predikat', bold: true, alignment: 'center', fillColor: headerColor },
    { text: 'Keterangan', bold: true, alignment: 'center', fillColor: headerColor },
  ]];

  if (siswa.eskul.length === 0) {
    rows.push(Array.from({ length: 4 }, () => ({ text: '-', alignment: 'center' })));
  } else {
    siswa.eskul.forEach((item, index) => {
      rows.push([
        { text: String(index + 1), alignment: 'center' },
        { text: value(item.nama_eskul), alignment: 'center' },
        { text: value(item.predikat), alignment: 'center' },
        { text: value(item.keterangan) },
      ]);
    });
  }

  return {
    table: {
      headerRows: 1,
      keepWithHeaderRows: 1,
      widths: [mm(9), mm(50), mm(25), '*'],
      body: rows,
      dontBreakRows: true,
    },
    layout: borderedLayout,
    margin: [0, mm(4), 0, 0],
  };
}

function organizationTable(siswa: SiswaSemesterRapor): Content {
  const headerColor = '#E4E6EB';
  const rows: TableCell[][] = [[
    { text: 'No', bold: true, alignment: 'center', fillColor: headerColor },
    { text: 'Organisasi', bold: true, alignment: 'center', fillColor: headerColor },
  ]];

  if (siswa.organisasi.length === 0) {
    rows.push([
      { text: '-', alignment: 'center' },
      { text: '-', alignment: 'center' },
    ]);
  } else {
    siswa.organisasi.forEach((item, index) => {
      rows.push([
        { text: String(index + 1), alignment: 'center' },
        { text: value(item.nama_organisasi) },
      ]);
    });
  }

  return {
    table: {
      headerRows: 1,
      keepWithHeaderRows: 1,
      widths: [mm(9), '*'],
      body: rows,
      dontBreakRows: true,
    },
    layout: borderedLayout,
    margin: [0, mm(4), 0, 0],
  };
}

function attendanceTable(siswa: SiswaSemesterRapor): Content {
  const headerColor = '#E4E6EB';
  const rows: TableCell[][] = [[
    { text: 'Absen', bold: true, fillColor: headerColor },
    { text: 'Jumlah', bold: true, fillColor: headerColor },
  ]];

  siswa.presensi.forEach((item) => {
    rows.push([
      { text: value(item.absen) },
      { text: `${item.jumlah > 0 ? item.jumlah : '-'} Hari` },
    ]);
  });

  return {
    unbreakable: true,
    table: {
      widths: ['60%', '40%'],
      body: rows,
    },
    layout: borderedLayout,
    margin: [0, mm(4), 0, 0],
  };
}

function notesAndDecision(siswa: SiswaSemesterRapor): Content[] {
  const content: Content[] = [
    {
      stack: [
        heading('CATATAN WALI KELAS', 4),
        {
          table: {
            widths: ['*'],
            heights: [mm(18)],
            body: [[{ text: siswa.catatan_wali || '' }]],
          },
          layout: borderedLayout,
        },
      ],
      unbreakable: true,
    },
  ];

  if (siswa.isSemester2) {
    content.push({
      stack: [
        heading('Keputusan'),
        {
          table: {
            widths: ['*'],
            body: [[{
              text: [
                `Berdasarkan Hasil Penilaian Semester Ganjil dan Genap Tahun Pelajaran ${value(siswa.tahunPelajaran)}, maka Peserta Didik\n`,
                'dinyatakan : ',
                { text: `Naik Ke Tingkat ${value(siswa.tingkatNaik)}`, bold: true },
                ' / ',
                { text: `Tinggal di Kelas ${value(siswa.nama_kelas)}`, bold: true },
              ],
            }]],
          },
          layout: borderedLayout,
        },
      ],
      unbreakable: true,
    });
  }

  return content;
}

function signatureArea(
  siswa: SiswaSemesterRapor,
  sekolah: SekolahInfo,
  waliKelas: { nama: string; nip: string },
): Content {
  return {
    stack: [
      {
        columns: [
          {
            width: '40%',
            stack: [
              { text: 'Mengetahui,' },
              { text: 'Orang Tua / Wali Peserta Didik', margin: [0, mm(2), 0, 0] },
              { text: ' ', margin: [0, 0, 0, mm(12)] },
              { text: '(....................................................)' },
            ],
            alignment: 'center',
          },
          { text: '', width: '20%' },
          {
            width: '40%',
            stack: [
              { text: `${value(siswa.lokasi)}, ${value(siswa.tanggal_rapor)}` },
              { text: 'Wali Kelas', margin: [0, mm(2), 0, 0] },
              { text: ' ', margin: [0, 0, 0, mm(12)] },
              {
                text: value(waliKelas.nama),
                bold: true,
                decoration: 'underline',
              },
              { text: `NIP. ${value(waliKelas.nip)}`, margin: [0, mm(1), 0, 0] },
            ],
            alignment: 'center',
          },
        ],
      },
      {
        stack: [
          { text: 'Mengesahkan,' },
          { text: 'Kepala Sekolah,', margin: [0, mm(2), 0, 0] },
          { text: ' ', margin: [0, 0, 0, mm(12)] },
          {
            text: value(sekolah.nama_kepsek),
            bold: true,
            decoration: 'underline',
          },
          { text: `NIP. ${value(sekolah.nip_kepsek)}`, margin: [0, mm(1), 0, 0] },
        ],
        alignment: 'center',
        margin: [0, mm(5), 0, 0],
      },
    ],
    unbreakable: true,
    margin: [0, mm(7), 0, 0],
  };
}

function studentFooter(siswa: SiswaSemesterRapor): DynamicContent {
  const identity = `${value(siswa.nama_kelas)} | ${value(siswa.nama_siswa).toUpperCase()} | ${value(siswa.nis)}${siswa.nisn ? `/${siswa.nisn}` : ''}`;
  return (currentPage, pageCount) => ({
    stack: [
      {
        canvas: [
          {
            type: 'line',
            x1: 0,
            y1: 0,
            x2: mm(179.8),
            y2: 0,
            lineWidth: 0.75,
            lineColor: '#555555',
          },
          {
            type: 'line',
            x1: 0,
            y1: 2,
            x2: mm(179.8),
            y2: 2,
            lineWidth: 0.75,
            lineColor: '#555555',
          },
        ],
      },
      {
        columns: [
          { text: identity, width: '*' },
          { text: `Halaman: ${currentPage} / ${pageCount}`, width: 'auto', alignment: 'right' },
        ],
        margin: [0, mm(3.4), 0, 0],
      },
    ],
    italics: true,
    fontSize: 9,
    margin: [mm(14.5), 0, mm(15.7), 0],
  });
}

function studentContent(
  siswa: SiswaSemesterRapor,
  sekolah: SekolahInfo,
  tahunPelajaran: string,
  semesterLabel: string,
  waliKelas: { nama: string; nip: string },
  standaloneSignatures: boolean,
  breakBeforeKelompok: ReadonlySet<string>,
): Content {
  const signatures = signatureArea(siswa, sekolah, waliKelas);
  return {
    stack: [
      studentInformation(siswa, sekolah, tahunPelajaran, semesterLabel),
      divider(),
      {
        text: 'LAPORAN HASIL BELAJAR',
        alignment: 'center',
        bold: true,
        fontSize: 13.5,
        margin: [0, 0, 0, mm(3)],
      },
      ...subjectTables(siswa, breakBeforeKelompok),
      ...prakerinTable(siswa),
      ...cocurricularBlock(siswa),
      extracurricularTable(siswa),
      organizationTable(siswa),
      attendanceTable(siswa),
      ...notesAndDecision(siswa),
      ...(standaloneSignatures ? [{
        pageBreak: 'before' as const,
        stack: [studentInformation(siswa, sekolah, tahunPelajaran, semesterLabel), divider(), signatures],
        unbreakable: true,
      }] : [
        pageMarker(`before-signatures-${siswa.id_siswa}`),
        signatures,
        pageMarker(`after-signatures-${siswa.id_siswa}`),
      ]),
    ],
  };
}

// Measure outside the unbreakable block, after pdfmake has placed it on a physical page.
function pageMarker(id: string): Content {
  return { id, text: '\u00a0', fontSize: 0, lineHeight: 0 };
}

export function createSemesterRaporDefinition(
  siswaList: SiswaSemesterRapor[],
  sekolah: SekolahInfo,
  tahunPelajaran: string,
  semesterLabel: string,
  waliKelas: { nama: string; nip: string },
  standaloneSignatures: ReadonlySet<number> = new Set(),
  breakBeforeKelompok: ReadonlySet<string> = new Set(),
): TDocumentDefinitions {
  if (siswaList.length === 0) {
    throw new Error('Tidak ada data siswa untuk Rapor Semester');
  }

  return {
    pageSize: PAGE_SIZE,
    pageMargins: PAGE_MARGINS,
    defaultStyle: {
      font: 'Roboto',
      fontSize: 9,
      lineHeight: 1.1,
      color: '#000000',
    },
    info: {
      title: 'Rapor Semester',
      subject: 'Laporan Hasil Belajar',
      author: value(sekolah.nama_sekolah),
      creator: 'E-Rapor SMK',
    },
    content: siswaList.map((siswa) => ({
      section: studentContent(
        siswa,
        sekolah,
        tahunPelajaran,
        semesterLabel,
        waliKelas,
        standaloneSignatures.has(siswa.id_siswa),
        breakBeforeKelompok,
      ),
      pageSize: PAGE_SIZE,
      pageMargins: PAGE_MARGINS,
      footer: studentFooter(siswa),
    })),
  };
}

export async function generateSemesterRaporPdf(
  siswaList: SiswaSemesterRapor[],
  sekolah: SekolahInfo,
  tahunPelajaran: string,
  semesterLabel: string,
  waliKelas: { nama: string; nip: string },
): Promise<Buffer> {
  const standalone = new Set<number>();
  const breakBeforeKelompok = new Set<string>();
  const definition = () => createSemesterRaporDefinition(
    siswaList,
    sekolah,
    tahunPelajaran,
    semesterLabel,
    waliKelas,
    standalone,
    breakBeforeKelompok,
  );

  const measureAndRender = async () => {
    const layout = definition();
    const pages = new Map<string, number>();
    layout.pageBreakBefore = (node) => {
      if (node.id) pages.set(node.id, node.startPosition.pageNumber);
      return false;
    };
    const pdf = await pdfMake.createPdf(layout).getBuffer();
    return { pdf, pages };
  };

  let { pdf, pages } = await measureAndRender();

  const maxKelompok = Math.max(0, ...siswaList.map((s) => s.kelompok_mapels.length));
  for (let pass = 1; pass < maxKelompok; pass += 1) {
    let added = false;
    for (const siswa of siswaList) {
      siswa.kelompok_mapels.forEach((_kelompok, kelompokIndex) => {
        if (kelompokIndex === 0) return;
        const headerId = kelompokHeaderId(siswa.id_siswa, kelompokIndex);
        if (breakBeforeKelompok.has(headerId)) return;
        const firstRowId = kelompokFirstRowId(siswa.id_siswa, kelompokIndex);
        const headerPage = pages.get(headerId);
        const firstRowPage = pages.get(firstRowId);
        if (headerPage !== undefined && firstRowPage !== undefined && firstRowPage > headerPage) {
          breakBeforeKelompok.add(headerId);
          added = true;
        }
      });
    }
    if (!added) break;
    ({ pdf, pages } = await measureAndRender());
  }

  for (const { id_siswa } of siswaList) {
    const before = pages.get(`before-signatures-${id_siswa}`);
    const after = pages.get(`after-signatures-${id_siswa}`);
    if (before !== undefined && after !== undefined && after > before) standalone.add(id_siswa);
  }

  return standalone.size ? pdfMake.createPdf(definition()).getBuffer() : pdf;
}
