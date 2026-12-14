import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Column, Content, CustomTableLayout, TDocumentDefinitions, TableCell } from 'pdfmake/interfaces';
import { mm, pdfMake } from './pdfmake-runtime';

const PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
const UPLOAD_SEKOLAH_DIR = path.join(process.cwd(), 'storage', 'uploads', 'sekolah');

export interface KartuPegawaiItem {
  id_user: number;
  nama: string;
  jabatan: string;
  nip: string;
  username: string;
  password: string;
}

export interface KartuPegawaiSekolah {
  nama_sekolah: string;
  logo?: string | null;
}

/**
 * Generate password acak tanpa karakter ambigu (0/O/o/1/l/I).
 */
export function generateRandomPassword(length = 8): string {
  const safeLength = Math.max(6, Math.min(32, Math.floor(length)));
  let result = '';
  for (let i = 0; i < safeLength; i++) {
    result += PASSWORD_ALPHABET[crypto.randomInt(0, PASSWORD_ALPHABET.length)];
  }
  return result;
}

function loadLogoDataUri(filename?: string | null): string | null {
  if (!filename) return null;
  const clean = path.basename(filename);
  const fullPath = path.join(UPLOAD_SEKOLAH_DIR, clean);
  if (!fs.existsSync(fullPath)) return null;
  const ext = path.extname(clean).toLowerCase();
  const mime =
    ext === '.png'
      ? 'image/png'
      : ext === '.jpg' || ext === '.jpeg'
        ? 'image/jpeg'
        : null;
  if (!mime) return null;
  try {
    const buf = fs.readFileSync(fullPath);
    return `data:${mime};base64,${buf.toString('base64')}`;
  } catch {
    return null;
  }
}

const cardOuterLayout: CustomTableLayout = {
  hLineWidth: () => 0.75,
  vLineWidth: () => 0.75,
  hLineColor: () => '#94A3B8',
  vLineColor: () => '#94A3B8',
  hLineStyle: () => ({ dash: { length: 3, space: 2 } }),
  vLineStyle: () => ({ dash: { length: 3, space: 2 } }),
  paddingLeft: () => mm(3.5),
  paddingRight: () => mm(3.5),
  paddingTop: () => mm(3),
  paddingBottom: () => mm(3),
};

const credBoxLayout: CustomTableLayout = {
  hLineWidth: () => 0.5,
  vLineWidth: () => 0.5,
  hLineColor: () => '#CBD5E1',
  vLineColor: () => '#CBD5E1',
  fillColor: () => '#F8FAFC',
  paddingLeft: () => mm(2.5),
  paddingRight: () => mm(2.5),
  paddingTop: () => mm(1.8),
  paddingBottom: () => mm(1.8),
};

const borderlessTightLayout: CustomTableLayout = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 1,
  paddingBottom: () => 1,
};

function buildSingleCard(
  item: KartuPegawaiItem,
  sekolahNama: string,
  logoDataUri: string | null,
  loginUrl: string
): Content {
  const headerColumns: Column[] = [];
  if (logoDataUri) {
    headerColumns.push({
      image: logoDataUri,
      fit: [mm(8), mm(8)],
      width: mm(9.5),
    });
  }
  headerColumns.push({
    stack: [
      {
        text: 'KARTU AKUN PEGAWAI',
        fontSize: 8.5,
        bold: true,
        color: '#DC2626',
      },
      {
        text: sekolahNama || 'E-Rapor Sekolah',
        fontSize: 7.5,
        bold: true,
        color: '#1E293B',
        margin: [0, 1, 0, 0],
      },
    ],
    width: '*',
  });

  const infoRows: TableCell[][] = [
    [
      { text: 'Nama', fontSize: 7.5, color: '#64748B' },
      { text: ':', fontSize: 7.5, color: '#64748B' },
      { text: item.nama || '-', fontSize: 8, bold: true, color: '#0F172A' },
    ],
    [
      { text: 'Jabatan', fontSize: 7.5, color: '#64748B' },
      { text: ':', fontSize: 7.5, color: '#64748B' },
      { text: item.jabatan || '-', fontSize: 7.5, color: '#1E293B' },
    ],
    [
      { text: 'NIP', fontSize: 7.5, color: '#64748B' },
      { text: ':', fontSize: 7.5, color: '#64748B' },
      { text: item.nip || '-', fontSize: 7.5, color: '#1E293B' },
    ],
  ];

  const credRows: TableCell[][] = [
    [
      { text: 'URL Login', fontSize: 7, color: '#64748B' },
      { text: ':', fontSize: 7, color: '#64748B' },
      { text: loginUrl, fontSize: 7, color: '#2563EB' },
    ],
    [
      { text: 'Username', fontSize: 7.5, color: '#475569', bold: true },
      { text: ':', fontSize: 7.5, color: '#475569' },
      { text: item.username, fontSize: 8.5, bold: true, color: '#0F172A' },
    ],
    [
      { text: 'Password', fontSize: 7.5, color: '#475569', bold: true },
      { text: ':', fontSize: 7.5, color: '#475569' },
      { text: item.password, fontSize: 8.5, bold: true, color: '#DC2626' },
    ],
  ];

  return {
    table: {
      widths: ['*'],
      heights: [mm(58)],
      body: [
        [
          {
            stack: [
              {
                columns: headerColumns,
                columnGap: mm(2),
                margin: [0, 0, 0, mm(2)],
              },
              {
                canvas: [
                  {
                    type: 'line',
                    x1: 0,
                    y1: 0,
                    x2: mm(82),
                    y2: 0,
                    lineWidth: 0.6,
                    lineColor: '#E2E8F0',
                  },
                ],
                margin: [0, 0, 0, mm(2)],
              },
              {
                table: {
                  widths: [mm(14), mm(2.5), '*'],
                  body: infoRows,
                },
                layout: borderlessTightLayout,
                margin: [0, 0, 0, mm(2.5)],
              },
              {
                table: {
                  widths: ['*'],
                  body: [
                    [
                      {
                        table: {
                          widths: [mm(16), mm(2.5), '*'],
                          body: credRows,
                        },
                        layout: borderlessTightLayout,
                      },
                    ],
                  ],
                },
                layout: credBoxLayout,
              },
              {
                text: 'Segera ganti password setelah login pertama.',
                fontSize: 6.5,
                italics: true,
                color: '#64748B',
                margin: [0, mm(2), 0, 0],
              },
            ],
          },
        ],
      ],
    },
    layout: cardOuterLayout,
  };
}

/**
 * Bangun definisi dokumen pdfmake untuk grid kartu akun pegawai (2 kolom x 4 baris = 8 kartu/halaman A4).
 */
export function createKartuPegawaiDefinition(
  cards: KartuPegawaiItem[],
  sekolah: KartuPegawaiSekolah,
  loginUrl: string
): TDocumentDefinitions {
  const logoDataUri = loadLogoDataUri(sekolah.logo);
  const content: Content[] = [];
  const CARDS_PER_PAGE = 8;

  for (let pageStart = 0; pageStart < cards.length; pageStart += CARDS_PER_PAGE) {
    const pageCards = cards.slice(pageStart, pageStart + CARDS_PER_PAGE);
    const gridRows: TableCell[][] = [];

    for (let i = 0; i < pageCards.length; i += 2) {
      const left = buildSingleCard(pageCards[i], sekolah.nama_sekolah, logoDataUri, loginUrl);
      const right = pageCards[i + 1]
        ? buildSingleCard(pageCards[i + 1], sekolah.nama_sekolah, logoDataUri, loginUrl)
        : { text: '' };
      gridRows.push([left, right]);
    }

    content.push({
      table: {
        widths: ['*', '*'],
        body: gridRows,
      },
      layout: {
        hLineWidth: () => 0,
        vLineWidth: () => 0,
        paddingLeft: (i) => (i === 0 ? 0 : mm(2.5)),
        paddingRight: (i) => (i === 1 ? 0 : mm(2.5)),
        paddingTop: () => mm(2),
        paddingBottom: () => mm(2),
      },
      ...(pageStart > 0 ? { pageBreak: 'before' as const } : {}),
    });
  }

  return {
    pageSize: 'A4',
    pageOrientation: 'portrait',
    pageMargins: [mm(10), mm(10), mm(10), mm(10)],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 8,
    },
    content,
  };
}

/**
 * Render kartu akun pegawai menjadi Buffer PDF siap unduh/cetak.
 */
export async function generateKartuPegawaiPdf(
  cards: KartuPegawaiItem[],
  sekolah: KartuPegawaiSekolah,
  loginUrl: string
): Promise<Buffer> {
  const definition = createKartuPegawaiDefinition(cards, sekolah, loginUrl);
  return pdfMake.createPdf(definition).getBuffer();
}
