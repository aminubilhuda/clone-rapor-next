'use client';

import { useState, FormEvent, useEffect } from 'react';
import { signIn } from 'next-auth/react';
import InstallPrompt from '@/components/pwa/install-prompt';

export default function LoginPage() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [logo, setLogo] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    // Fetch logo from API
    fetch('/api/sekolah-logo')
      .then(res => res.json())
      .then(data => {
        if (data.logo) {
          setLogo(`/api/uploads/sekolah/${data.logo}`);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const formData = new FormData(e.currentTarget);
    const username = formData.get('username') as string;
    const password = formData.get('password') as string;

    try {
      const spp = new URLSearchParams(window.location.search).get('spp');
      const result = await signIn('credentials', {
        username,
        password,
        redirect: false,
        redirectTo: spp && /^[a-zA-Z0-9]{64}$/.test(spp) ? `/api/spp/sso?state=${spp}` : '/',
      });

      if (!result.ok || result.error) {
        setError('Username atau Password Salah!');
        setLoading(false);
        return;
      }

      window.location.replace(result.url || '/');
    } catch (err: unknown) {
      console.error('Login submit error:', err);
      setError('Terjadi kesalahan saat masuk. Silakan coba lagi.');
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#F8F9FB]">
      <div className="flex min-h-full items-center justify-center px-4 py-6">
        <div className="w-full max-w-sm">
          <div className="bg-white rounded-2xl p-8 premium-shadow-lg border border-[rgba(0,0,0,0.04)]">
          {/* Brand */}
          <div className="text-center mb-8">
            <div className="mx-auto w-20 h-20 rounded-xl bg-[#F8F9FB] flex items-center justify-center mb-4 overflow-hidden">
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- gambar dinamis dari /api/uploads, tidak lewat optimizer
                <img
                  src={logo}
                  alt="Logo Sekolah"
                  className="w-full h-full object-contain"
                  onError={() => setLogo(null)}
                />
              ) : (
                <svg className="w-10 h-10 text-[#1A1A2E]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              )}
            </div>
            <h2 className="text-xl font-bold text-[#1A1A2E] tracking-tight">E-Rapor SMK</h2>
            <p className="text-sm text-[#6B7280] mt-1">Masuk ke akun Anda</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="username" className="block text-sm font-medium text-[#1A1A2E]/80 mb-1.5">
                Username
              </label>
              <input
                id="username"
                name="username"
                type="text"
                required
                autoFocus
                className="w-full px-3.5 py-2.5 bg-[#F8F9FB] border border-[rgba(0,0,0,0.08)] rounded-xl text-sm text-[#1A1A2E] placeholder-[#6B7280]/50 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500/40 transition-all"
                placeholder="Masukkan username"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#1A1A2E]/80 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  className="w-full pl-3.5 pr-10 py-2.5 bg-[#F8F9FB] border border-[rgba(0,0,0,0.08)] rounded-xl text-sm text-[#1A1A2E] placeholder-[#6B7280]/50 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500/40 transition-all"
                  placeholder="Masukkan password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#1A1A2E] focus:outline-none transition-colors p-0.5 rounded"
                  title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                >
                  {showPassword ? (
                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
                    </svg>
                  ) : (
                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-xl border border-red-100">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 text-white font-medium rounded-xl transition-all duration-150 flex items-center justify-center"
            >
              {loading ? (
                <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                'Login'
              )}
            </button>
          </form>

            <InstallPrompt />

            <div className="mt-8 text-center text-xs text-[#6B7280]/60">
              &copy; {new Date().getFullYear()} E-Rapor SMK Abdi Negara Tuban
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
