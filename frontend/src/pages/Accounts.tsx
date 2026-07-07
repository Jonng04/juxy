import { useEffect } from 'react';
import { Routes, Route, useNavigate, useLocation, Navigate } from 'react-router-dom';
import Kiro from '../features/accounts/components/Kiro';
import Codex from '../features/accounts/components/Codex';
import Antigravity from '../features/accounts/components/Antigravity';

export default function Accounts() {
  const navigate = useNavigate();
  const location = useLocation();

  // Redirect /accounts exactly to /accounts/kiro
  useEffect(() => {
    if (location.pathname === '/accounts' || location.pathname === '/accounts/') {
      navigate('/accounts/kiro', { replace: true });
    }
  }, [location.pathname, navigate]);

  // Extract the active tab from the URL
  const activeKey = location.pathname.split('/')[2] || 'kiro';

  const items = [
    {
      key: 'kiro',
      label: (
        <>
          <img src="/brand/kiro.svg" alt="Kiro" className="w-5 h-5 object-contain" />
          Kiro
        </>
      ),
    },
    {
      key: 'codex',
      label: (
        <>
          <img src="/brand/codex.png" alt="Codex" className="w-5 h-5 object-contain rounded" />
          Codex
        </>
      ),
    },
    {
      key: 'antigravity',
      label: (
        <>
            <img src="/brand/antigravity.png" alt="Antigravity" className="w-3.5 h-3.5 object-contain" />
          Antigravity
        </>
      ),
    },
  ];

  const handleTabChange = (key: string) => {
    navigate(`/accounts/${key}`);
  };

  return (
    <div className="flex flex-col h-full gap-4">
      {/* Custom Tab Navigation */}
      <div className="flex flex-wrap items-center gap-2">
        {items.map(item => {
          const isActive = activeKey === item.key;
          return (
            <button
              key={item.key}
              onClick={() => handleTabChange(item.key)}
              className={`
                flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm transition-all duration-200 border
                ${isActive 
                  ? 'bg-white border-slate-200 text-slate-800' 
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100/50'}
              `}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 rounded-lg overflow-hidden relative">
        <Routes>
          <Route path="kiro" element={<Kiro />} />
          <Route path="codex" element={<Codex />} />
          <Route path="antigravity" element={<Antigravity />} />
          <Route path="*" element={<Navigate to="kiro" replace />} />
        </Routes>
      </div>
    </div>
  );
}
