import React, { useState, useEffect } from 'react';
import { NavTab } from '../types';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTab: (tab: NavTab) => void;
  onRunQuery: (query: string) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  onSelectTab,
  onRunQuery,
}) => {
  const [searchTerm, setSearchTerm] = useState<string>('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (isOpen) onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const actions = [
    { title: 'Ask AI: What happens when a user places an order?', type: 'Query', action: () => { onRunQuery('What happens when a user places an order?'); onSelectTab('ask'); onClose(); } },
    { title: 'Ask AI: Where is authentication implemented?', type: 'Query', action: () => { onRunQuery('Where is authentication implemented?'); onSelectTab('ask'); onClose(); } },
    { title: 'Evaluate Impact: PaymentService.processPayment()', type: 'Impact', action: () => { onSelectTab('impact'); onClose(); } },
    { title: 'View Architecture Visualizer', type: 'View', action: () => { onSelectTab('architecture'); onClose(); } },
    { title: 'Open File Explorer', type: 'View', action: () => { onSelectTab('files'); onClose(); } },
    { title: 'Open Symbol Index', type: 'View', action: () => { onSelectTab('symbols'); onClose(); } },
    { title: 'View External Dependencies', type: 'View', action: () => { onSelectTab('dependencies'); onClose(); } },
  ];

  const filtered = actions.filter((a) => a.title.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-start justify-center pt-20 p-4">
      <div className="bg-white border border-[#c4c7c7] w-full max-w-lg shadow-2xl overflow-hidden font-mono text-xs">
        <div className="p-3 border-b border-[#c4c7c7] flex items-center gap-2 bg-[#f4f3f1]">
          <span className="material-symbols-outlined text-[18px] text-[#747878]">search</span>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Type a query or command..."
            className="flex-1 bg-transparent border-none text-xs text-black focus:outline-none"
            autoFocus
          />
          <button onClick={onClose} className="text-[10px] text-[#747878] border border-[#c4c7c7] px-1.5 py-0.5">
            ESC
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[#c4c7c7]">
          {filtered.map((item, idx) => (
            <div
              key={idx}
              onClick={item.action}
              className="p-3 hover:bg-[#efeeec] cursor-pointer flex items-center justify-between transition-colors"
            >
              <span className="font-bold text-black">{item.title}</span>
              <span className="text-[9px] bg-[#e3e2e0] text-[#444748] px-1.5 py-0.5 rounded uppercase">
                {item.type}
              </span>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="p-4 text-center text-[#747878]">No commands matching "{searchTerm}"</div>
          )}
        </div>
      </div>
    </div>
  );
};
