import { LayoutList, PieChart, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MobileBottomNavProps {
  activeTab: 'list' | 'summary';
  onTabChange: (tab: 'list' | 'summary') => void;
  onAdd: () => void;
  addDisabled?: boolean;
}

export function MobileBottomNav({
  activeTab,
  onTabChange,
  onAdd,
  addDisabled,
}: MobileBottomNavProps) {
  return (
    <nav className='glass-nav fixed inset-x-0 bottom-0 z-50 border-t md:hidden'>
      <div className='mx-auto flex max-w-lg items-stretch px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2'>
        <button
          type='button'
          onClick={() => onTabChange('list')}
          className={cn(
            'flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium transition-colors',
            activeTab === 'list' ? 'text-primary' : 'text-muted-foreground',
          )}>
          <span className='inline-flex items-center gap-1.5'>
            <LayoutList className='h-4 w-4 shrink-0' />
            Daftar
          </span>
        </button>

        <button
          type='button'
          onClick={onAdd}
          disabled={addDisabled}
          aria-label='Tambah pengeluaran'
          className='mx-2 -mt-5 flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-white/20 bg-[linear-gradient(135deg,hsl(220_70%_50%)_0%,hsl(200_100%_60%)_100%)] text-primary-foreground shadow-glow backdrop-blur-sm disabled:opacity-50'>
          <Plus className='h-6 w-6' />
        </button>

        <button
          type='button'
          onClick={() => onTabChange('summary')}
          className={cn(
            'flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-xs font-medium transition-colors',
            activeTab === 'summary' ? 'text-primary' : 'text-muted-foreground',
          )}>
          <span className='inline-flex items-center gap-1.5'>
            <PieChart className='h-4 w-4 shrink-0' />
            Ringkasan
          </span>
        </button>
      </div>
    </nav>
  );
}
