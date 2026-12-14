import { describe, it, expect } from 'vitest';
import {
  createKartuPegawaiDefinition,
  generateKartuPegawaiPdf,
  generateRandomPassword,
  type KartuPegawaiItem,
} from '../pdf-templates/kartu-pegawai-pdfmake';

describe('kartu-pegawai pdfmake helpers', () => {
  it('generates unambiguous random passwords of requested length', () => {
    const pw = generateRandomPassword(8);
    expect(pw).toHaveLength(8);
    expect(pw).not.toMatch(/[0Oo1lI]/);

    const pw12 = generateRandomPassword(12);
    expect(pw12).toHaveLength(12);
  });

  it('paginates cards into 8 cards per page (2 columns x 4 rows)', () => {
    const cards: KartuPegawaiItem[] = Array.from({ length: 10 }, (_, idx) => ({
      id_user: idx + 1,
      nama: `Guru ${idx + 1}`,
      jabatan: 'Guru',
      nip: `1985010100000${idx}`,
      username: `guru${idx + 1}`,
      password: `Pass${idx + 1}Ab`,
    }));

    const def = createKartuPegawaiDefinition(
      cards,
      { nama_sekolah: 'SMK Abdi Negara Tuban', logo: null },
      'https://km.smkan.sch.id/login'
    );

    expect(Array.isArray(def.content)).toBe(true);
    const pages = def.content as any[];
    expect(pages).toHaveLength(2);
    expect(pages[0].table.body).toHaveLength(4);
    expect(pages[1].table.body).toHaveLength(1);
    expect(pages[1].pageBreak).toBe('before');
  });

  it('renders a valid PDF buffer', async () => {
    const buf = await generateKartuPegawaiPdf(
      [
        {
          id_user: 1,
          nama: 'Budi Santoso, S.Pd',
          jabatan: 'Guru',
          nip: '198501012010011001',
          username: 'budi',
          password: 'Abc234Xy',
        },
      ],
      { nama_sekolah: 'SMK Abdi Negara Tuban', logo: null },
      'https://km.smkan.sch.id/login'
    );

    expect(Buffer.isBuffer(buf)).toBe(true);
    expect(buf.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });
});
