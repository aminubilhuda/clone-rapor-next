import { auth } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const state = request.nextUrl.searchParams.get('state');
  if (!state || !/^[a-zA-Z0-9]{64}$/.test(state)) {
    return NextResponse.json({ error: 'Permintaan SSO tidak valid.' }, { status: 400 });
  }
  const secret = process.env.SPP_SSO_SECRET;
  const destination = process.env.SPP_URL;
  if (!destination || !secret || secret.length < 32) {
    return NextResponse.json({ error: 'Koneksi SPP belum dikonfigurasi.' }, { status: 503 });
  }
  const session = await auth();
  if (!session?.user) {
    const login = new URL('/login', request.url);
    login.searchParams.set('spp', state);
    return NextResponse.redirect(login);
  }
  const { jabatan, id_user, id_siswa, name } = session.user;
  const id = jabatan === 4 ? id_siswa : id_user;
  if (!id || !jabatan || ![1, 2, 3, 4].includes(jabatan)) {
    return NextResponse.json({ error: 'Akun tidak tersedia.' }, { status: 403 });
  }
  try {
    const response = await fetch(new URL('/sso/grant', destination), {
      method: 'POST',
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ state, id, level: jabatan, name }),
      signal: AbortSignal.timeout(8000),
      redirect: 'error',
    });
    const grant = await response.json();
    if (!response.ok || !/^[a-zA-Z0-9]{64}$/.test(grant.code)) throw new Error();
    const callback = new URL('/sso/finish', destination);
    callback.searchParams.set('code', grant.code);
    return NextResponse.redirect(callback, { headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  } catch {
    return NextResponse.json({ error: 'Koneksi SSO SPP gagal. Silakan coba lagi.' }, { status: 502 });
  }
}
