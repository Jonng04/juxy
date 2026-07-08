import { Icon } from '@iconify/react';

export interface HeaderProps {
  onMenuToggle?: () => void;
}

export default function Header({ onMenuToggle }: HeaderProps) {
  return (
    <>
      {/* Mobile Top Bar */}
      <div className="lg:hidden h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 z-30 sticky top-0">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center text-white shadow-md">
            <Icon icon="solar:bolt-circle-line-duotone" className="text-xl" />
          </div>
          <h1 className="text-md font-bold text-gray-900">Kiro Pool</h1>
        </div>
        <button onClick={() => onMenuToggle?.()} className="p-1 hover:bg-gray-100 rounded text-gray-500">
          <Icon icon="solar:hamburger-menu-line-duotone" width={24} />
        </button>
      </div>

      {/* Desktop Header */}
      <header className="hidden lg:flex h-16 bg-white border-b border-gray-200 items-center justify-between px-8 sticky top-0 z-20">
        <div className="flex items-center gap-2">
        </div>
      </header>
    </>
  );
}
