import { auth } from '@/lib/auth';
import { setViewFilter, clearViewFilter } from '@/lib/view-filter';
import { getRequestOrigin } from '@/lib/url-helper';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const session = await auth();
  const jabatan = session?.user?.jabatan;
  if (!session?.user || (jabatan !== 1 && jabatan !== 2 && jabatan !== 3)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await req.formData();
  const action = formData.get('action') as string;

  const defaultRedirect = jabatan === 3 ? '/guru' : '/tu';
  const redirectTo = (formData.get('redirect') as string) || defaultRedirect;
  // Prevent open redirect — only allow relative paths
  const safeRedirect = redirectTo.startsWith('/') && !redirectTo.startsWith('//') ? redirectTo : defaultRedirect;
  const origin = getRequestOrigin(req);

  if (action === 'clear') {
    await clearViewFilter();
    return NextResponse.redirect(new URL(safeRedirect, origin));
  }

  const tahun = formData.get('tahun') as string;
  const semester = formData.get('semester') as string;

  if (!tahun || !semester) {
    return NextResponse.json({ error: 'Missing tahun or semester' }, { status: 400 });
  }

  const result = await setViewFilter(tahun, semester);
  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.redirect(new URL(safeRedirect, origin));
}
