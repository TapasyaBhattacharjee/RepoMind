import React from 'react';
import { NavTab, Workspace } from '../types';

interface NavbarProps {
  currentTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  selectedWorkspace: Workspace;
  onSelectWorkspace: (ws: Workspace) => void;
  workspaces: Workspace[];
  onOpenCommandPalette: () => void;
  onConnectRepo: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  selectedWorkspace,
  onSelectWorkspace,
  workspaces,
  onOpenCommandPalette,
  onConnectRepo,
}) => {
  const isLanding = currentTab === 'landing';

  return (
    <nav className="fixed top-0 left-0 w-full h-[40px] z-50 flex items-center justify-between px-4 bg-[#efeeec] border-b border-[#c4c7c7] text-[#1a1c1b] text-sm font-sans select-none">
      {/* Brand & Landing links or Workspace switcher */}
      <div className="flex items-center gap-6">
        <button 
          onClick={() => onSelectTab(isLanding ? 'overview' : 'landing')}
          className="flex items-center gap-2 font-extrabold text-lg text-black tracking-tight hover:opacity-80 transition-opacity"
        >
          <span>RepoMind</span>
        </button>

        {isLanding ? (
          <div className="hidden md:flex items-center gap-6 text-sm font-medium">
            <button 
              onClick={() => onSelectTab('overview')} 
              className="text-black font-bold border-b-2 border-black pt-0.5"
            >
              Product
            </button>
            <a href="#pipeline" className="text-[#444748] hover:text-black transition-colors">
              Pricing
            </a>
            <button 
              onClick={() => onSelectTab('docs')}
              className="text-[#444748] hover:text-black transition-colors"
            >
              Docs
            </button>
          </div>
        ) : (
          <div className="hidden sm:flex items-center gap-2">
            <div className="relative group">
              <button className="flex items-center gap-1.5 px-2 py-0.5 bg-[#ffffff] border border-[#c4c7c7] rounded text-xs font-mono text-[#1a1c1b] hover:border-[#537aff] transition-colors">
                <span className="text-[#747878]">ws:</span>
                <span className="font-bold">{selectedWorkspace.name}</span>
                <span className="material-symbols-outlined text-[14px]">arrow_drop_down</span>
              </button>
              <div className="absolute top-full left-0 pt-1 w-48 hidden group-hover:block z-50">
                <div className="bg-white border border-[#c4c7c7] rounded shadow-md py-1">
                  {workspaces.map((ws) => (
                    <button
                      key={ws.id}
                      onClick={() => onSelectWorkspace(ws)}
                      className={`w-full text-left px-3 py-1.5 text-xs font-mono hover:bg-[#efeeec] flex items-center justify-between ${
                        ws.id === selectedWorkspace.id ? 'bg-[#e3e2e0] font-bold text-black' : 'text-[#444748]'
                      }`}
                    >
                      <span className="truncate mr-2">{ws.name}</span>
                      <span className="text-[10px] text-[#747878] shrink-0">{ws.branch}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <span className="text-xs font-mono text-[#747878]">v1.0.4</span>
          </div>
        )}
      </div>

      {/* Middle search bar if in app workspace */}
      {!isLanding && (
        <div className="flex-1 max-w-md mx-6">
          <button
            onClick={onOpenCommandPalette}
            className="w-full flex items-center justify-between px-2.5 py-1 bg-[#ffffff] border border-[#c4c7c7] rounded text-xs font-mono text-[#747878] hover:border-[#537aff] transition-colors group"
          >
            <div className="flex items-center gap-2 truncate">
              <span className="material-symbols-outlined text-[16px] text-[#747878] group-hover:text-[#537aff]">
                search
              </span>
              <span className="truncate">Search files, symbols, queries...</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="px-1 bg-[#f4f3f1] border border-[#c4c7c7] rounded text-[10px]">⌘K</span>
            </div>
          </button>
        </div>
      )}

      {/* Actions / Utilities */}
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenCommandPalette}
          className="p-1 text-[#444748] hover:bg-[#e9e8e6] hover:text-black rounded transition-colors"
          title="Terminal console"
        >
          <span className="material-symbols-outlined text-[18px]">terminal</span>
        </button>

        <button
          onClick={() => onSelectTab('docs')}
          className="p-1 text-[#444748] hover:bg-[#e9e8e6] hover:text-black rounded transition-colors"
          title="Help & Documentation"
        >
          <span className="material-symbols-outlined text-[18px]">help</span>
        </button>

        {!isLanding && (
          <button
            onClick={() => onSelectTab('history')}
            className="p-1 text-[#444748] hover:bg-[#e9e8e6] hover:text-black rounded transition-colors relative"
            title="Notifications & Scan logs"
          >
            <span className="material-symbols-outlined text-[18px]">notifications</span>
            <span className="absolute top-1 right-1 w-1.5 h-1.5 bg-[#537aff] rounded-full"></span>
          </button>
        )}

        <div className="h-4 w-[1px] bg-[#c4c7c7] mx-1"></div>

        {isLanding ? (
          <button
            onClick={() => onSelectTab('overview')}
            className="font-mono text-xs font-semibold bg-black text-white px-3 py-1 border border-black hover:bg-[#2f3130] transition-colors tracking-wider"
          >
            SIGN IN
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <button
              onClick={onConnectRepo}
              className="hidden sm:flex items-center gap-1 font-mono text-[10px] bg-[#3e6b57] text-white px-2 py-1 hover:bg-[#214f3d] transition-colors rounded-sm"
            >
              <span className="material-symbols-outlined text-[12px]">add</span>
              <span>CONNECT REPO</span>
            </button>
            <div
              onClick={() => onSelectTab('settings')}
              className="w-6 h-6 rounded bg-[#c8c6c5] border border-[#747878] flex items-center justify-center cursor-pointer hover:border-black transition-colors overflow-hidden"
              title="User profile settings"
            >
              <span className="material-symbols-outlined text-[14px] text-black">person</span>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};
