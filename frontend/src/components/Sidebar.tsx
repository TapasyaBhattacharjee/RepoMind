import React from 'react';
import { NavTab, Workspace } from '../types';

interface SidebarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  selectedWorkspace: Workspace;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  selectedWorkspace,
}) => {
  const navItems = [
    { id: 'overview' as NavTab, label: 'Overview', icon: 'dashboard' },
    { id: 'ask' as NavTab, label: 'Ask', icon: 'chat_bubble' },
    { id: 'architecture' as NavTab, label: 'Architecture', icon: 'account_tree' },
    { id: 'files' as NavTab, label: 'Files', icon: 'folder_open' },
    { id: 'symbols' as NavTab, label: 'Symbols', icon: 'code' },
    { id: 'dependencies' as NavTab, label: 'Dependencies', icon: 'hub' },
    { id: 'impact' as NavTab, label: 'Impact', icon: 'alt_route' },
    { id: 'history' as NavTab, label: 'History', icon: 'history' },
    { id: 'settings' as NavTab, label: 'Settings', icon: 'settings' },
  ];

  return (
    <aside className="fixed left-0 top-[40px] h-[calc(100vh-40px)] w-[240px] z-40 flex flex-col bg-[#f4f3f1] border-r border-[#c4c7c7] font-mono text-[10px] uppercase font-semibold select-none">
      {/* Workspace indicator header */}
      <div className="p-4 border-b border-[#c4c7c7] flex flex-col gap-1 bg-[#efeeec]">
        <div className="flex items-center gap-1.5">
          <span className="text-[#444748] text-[10px]">workspace:</span>
          <span className="bg-[#ffffff] text-black border border-[#c4c7c7] px-1.5 py-0.5 rounded-sm font-bold tracking-tight text-[10px]">
            {selectedWorkspace.name}
          </span>
        </div>
        <div className="text-[#747878] text-[10px]">v1.0.4</div>
      </div>

      {/* Main navigation list */}
      <nav className="flex-1 overflow-y-auto py-2 flex flex-col gap-0.5">
        {navItems.map((item) => {
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full px-4 py-2 flex items-center gap-3 transition-colors text-left ${
                isActive
                  ? 'bg-[#e3e2e0] text-black border-r-2 border-[#537aff] font-bold'
                  : 'text-[#444748] hover:bg-[#e9e8e6] hover:text-black'
              }`}
            >
              <span 
                className="material-symbols-outlined text-[16px]"
                style={isActive && item.id === 'ask' ? { fontVariationSettings: "'FILL' 1" } : {}}
              >
                {item.icon}
              </span>
              <span className="tracking-wider">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom utility links */}
      <div className="border-t border-[#c4c7c7] py-2 flex flex-col gap-0.5 bg-[#efeeec]">
        <button
          onClick={() => onSelectTab('docs')}
          className={`w-full px-4 py-2 flex items-center gap-3 transition-colors text-left ${
            currentTab === 'docs'
              ? 'bg-[#e3e2e0] text-black border-r-2 border-[#537aff] font-bold'
              : 'text-[#444748] hover:bg-[#e9e8e6] hover:text-black'
          }`}
        >
          <span className="material-symbols-outlined text-[16px]">description</span>
          <span className="tracking-wider">Docs</span>
        </button>

        <button
          onClick={() => onSelectTab('landing')}
          className="w-full px-4 py-2 flex items-center gap-3 text-[#444748] hover:bg-[#e9e8e6] hover:text-black transition-colors text-left"
        >
          <span className="material-symbols-outlined text-[16px]">logout</span>
          <span className="tracking-wider">Logout</span>
        </button>
      </div>
    </aside>
  );
};
