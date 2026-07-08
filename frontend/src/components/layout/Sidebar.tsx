import { Icon } from '@iconify/react';
import { NavLink } from 'react-router-dom';

export interface SidebarProps {
  mobileOpen?: boolean;
  onMobileToggle?: (open?: boolean) => void;
}

export default function Sidebar({ mobileOpen, onMobileToggle }: SidebarProps) {
  const menuItems = [
    { href: '/dashboard', label: 'Dashboard', icon: 'solar:chart-square-line-duotone' },
    { href: '/accounts', label: 'Tài khoản', icon: 'solar:users-group-two-rounded-line-duotone' },
    { href: '/models', label: 'Models Cấu hình', icon: 'solar:cpu-bolt-line-duotone' },
    { href: '/apikeys', label: 'API Keys', icon: 'solar:key-minimalistic-line-duotone' },
    { href: '/proxy-providers', label: 'Proxy Providers', icon: 'solar:shield-network-line-duotone' },
    { href: '/docs', label: 'Tài liệu & Kết nối', icon: 'solar:code-file-line-duotone' },
    { href: '/logs', label: 'Logs', icon: 'solar:clipboard-list-line-duotone' },
    { href: '/system/update', label: 'Cập nhật', icon: 'solar:download-square-line-duotone' },
    { href: '/settings', label: 'Cài đặt hệ thống', icon: 'solar:settings-line-duotone' },
  ];

  return (
    <>
      {/* Backdrop for Mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => onMobileToggle?.(false)} />
      )}

      {/* Sidebar Container */}
      <div className={`
        w-64 h-screen bg-white border-r border-gray-200 fixed left-0 top-0 flex flex-col z-50 transition-transform duration-300
        ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        lg:sticky lg:h-screen
      `}>
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <h1 className="text-md font-bold text-gray-900">Admin Panel</h1>
          </div>
          <button onClick={() => onMobileToggle?.(false)} className="lg:hidden p-1 hover:bg-gray-100 rounded text-gray-500">
            <Icon icon="solar:close-circle-line-duotone" width={24} />
          </button>
        </div>

        {/* Navigation Menu */}
        <div className="flex-1 overflow-y-auto py-6 px-3 space-y-1">
          <div className="px-3 mb-2">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">QUẢN LÝ POOL</span>
          </div>
          <nav className="space-y-1">
            {menuItems.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                onClick={() => onMobileToggle?.(false)}
                className={({ isActive }) => `
                  relative w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-left cursor-pointer
                  ${isActive
                    ? 'bg-primary-50 text-primary-700 font-semibold'
                    : 'text-gray-600 hover:bg-gray-50'
                  }
                `}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <div className="absolute left-1 top-1/2 -translate-y-1/2 w-1 h-6 bg-primary-600 rounded-full" />
                    )}
                    <Icon icon={item.icon} width={20} className={isActive ? "text-primary-600" : "text-gray-400"} />
                    <span className="text-sm font-medium">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
        
        {/* Footer actions */}
        <div className="p-4 border-t border-gray-200">
           <button 
             onClick={() => {
               localStorage.removeItem('adminToken');
               window.location.href = '/login';
             }}
             className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-rose-50 text-rose-600 hover:bg-rose-100 font-semibold text-sm rounded-xl transition-colors"
           >
             <Icon icon="solar:logout-2-line-duotone" className="text-lg" />
             Đăng xuất
           </button>
        </div>
      </div>
    </>
  );
}
