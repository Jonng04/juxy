import { useState } from 'react';
import { message } from 'antd';
import { Icon } from '@iconify/react';
import { API_URL } from '../lib/api';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      message.warning('Vui lòng nhập mật khẩu quản trị!');
      return;
    }
    
    setLoading(true);
    try {
      const res = await window.fetch(`${API_URL}/api/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (data.success && data.token) {
        localStorage.setItem('adminToken', data.token);
        message.success('Đăng nhập thành công');
        window.location.href = '/dashboard';
      } else {
        message.error(data.error || 'Sai mật khẩu');
      }
    } catch {
      message.error('Lỗi kết nối đến máy chủ');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 fixed inset-0 z-100 bg-slate-50 font-sans">
      <div className="w-full max-w-[400px]">
        {/* Logo/Brand Header */}
        <div className="text-center mb-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-white border border-slate-200 shadow-sm mb-5">
            <img src="/brand/kiro.svg" alt="Kiro Pool" className="h-8 w-8 object-contain" />
          </div>
          <h1 className="text-2xl font-bold text-slate-800 mb-1">Kiro Pool Admin</h1>
          <p className="text-slate-500 text-sm">Vui lòng đăng nhập để tiếp tục</p>
        </div>

        {/* Login Card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-2">MẬT KHẨU QUẢN TRỊ</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Icon icon="solar:lock-password-linear" className="text-slate-400 group-focus-within:text-primary-600 transition-colors text-lg" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Nhập mật khẩu..."
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary-500/20 focus:border-primary-500 focus:bg-white transition-all text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors"
                >
                  <Icon icon={showPassword ? "solar:eye-linear" : "solar:eye-closed-linear"} className="text-lg" />
                </button>
              </div>
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center py-2.5 px-4 rounded-xl bg-primary-600 hover:bg-primary-700 text-white font-semibold text-sm transition-colors duration-200 disabled:opacity-70 disabled:cursor-not-allowed mt-2 shadow-sm"
            >
              {loading ? (
                <Icon icon="svg-spinners:ring-resize" className="text-xl" />
              ) : (
                'Đăng Nhập'
              )}
            </button>
          </form>
        </div>
        
        {/* Footer info */}
        <div className="mt-8 text-center text-slate-400 text-xs flex items-center justify-center gap-1.5">
          <Icon icon="solar:shield-check-bold-duotone" className="text-emerald-500 text-sm" />
          <span>Hệ thống quản trị nội bộ</span>
        </div>
      </div>
    </div>
  );
}
