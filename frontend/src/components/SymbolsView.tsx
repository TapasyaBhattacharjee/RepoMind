import React, { useState, useEffect } from 'react';
import { Workspace, CodeSymbol } from '../types';
import { apiFetch } from '../api';

interface SymbolsViewProps {
  workspace: Workspace;
  onSelectSymbol?: (symbolName: string) => void;
}

export const SymbolsView: React.FC<SymbolsViewProps> = ({ workspace, onSelectSymbol }) => {
  const [symbols, setSymbols] = useState<CodeSymbol[]>([]);
  const [filterText, setFilterText] = useState<string>('');
  const [kindFilter, setKindFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState<boolean>(true);

  // Debounce search text
  const [debouncedSearch, setDebouncedSearch] = useState(filterText);
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filterText), 300);
    return () => clearTimeout(timer);
  }, [filterText]);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ limit: '100' });
    if (debouncedSearch) {
      params.append('search', debouncedSearch);
    }
    if (kindFilter !== 'ALL') {
      params.append('kind', kindFilter);
    }

    apiFetch(`/api/repositories/${workspace.id}/symbols?${params.toString()}`)
      .then(res => res.json())
      .then(data => {
        if (data.items) {
          setSymbols(data.items);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [workspace.id, debouncedSearch, kindFilter]);

  return (
    <div className="flex-1 p-4 max-w-[1400px] mx-auto flex flex-col gap-4 text-[#1a1c1b] h-[calc(100vh-40px)]">
      <div className="border-b border-[#c4c7c7] pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
        <div>
          <h1 className="font-sans text-xl font-bold text-black">{workspace.name} Symbol Index</h1>
          <p className="font-mono text-xs text-[#747878]">Indexed classes, functions, and interfaces</p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Search symbols..."
            className="bg-white border border-[#c4c7c7] px-2.5 py-1 font-mono text-xs focus:outline-none focus:border-[#537aff]"
          />
          <select
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value)}
            className="bg-white border border-[#c4c7c7] px-2 py-1 font-mono text-xs focus:outline-none"
          >
            <option value="ALL">All Kinds</option>
            <option value="class">Classes</option>
            <option value="function">Functions</option>
            <option value="interface">Interfaces</option>
            <option value="variable">Variables</option>
          </select>
        </div>
      </div>

      <div className="flex-1 border border-[#c4c7c7] bg-white overflow-y-auto">
        <table className="w-full text-left border-collapse font-mono text-xs">
          <thead>
            <tr className="bg-[#f4f3f1] border-b border-[#c4c7c7] text-[#747878] uppercase text-[10px]">
              <th className="p-3">Symbol Name</th>
              <th className="p-3">Kind</th>
              <th className="p-3">File Location</th>
              <th className="p-3">Visibility</th>
              <th className="p-3 text-right">Callers</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#c4c7c7]">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-[#747878]">
                  <span className="material-symbols-outlined text-[24px] animate-spin inline-block align-middle mr-2">sync</span>
                  Loading symbols...
                </td>
              </tr>
            ) : symbols.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-[#747878]">
                  <span className="material-symbols-outlined text-[24px] inline-block align-middle mr-2">info</span>
                  {workspace.status === 'FAILED' 
                    ? 'Symbol extraction failed. No symbols found.'
                    : 'No symbols found matching your criteria.'}
                </td>
              </tr>
            ) : (
              symbols.map((sym) => (
                <tr 
                  key={sym.id} 
                  onClick={() => onSelectSymbol?.(sym.name)}
                  className="hover:bg-[#f4f3f1] cursor-pointer transition-colors"
                >
                  <td className="p-3 font-bold text-black flex items-center gap-2">
                    <span className="material-symbols-outlined text-[14px] text-[#537aff]">code</span>
                    <span>{sym.name}</span>
                  </td>
                  <td className="p-3">
                    <span className="px-1.5 py-0.5 bg-[#e3e2e0] border border-[#c4c7c7] text-[10px] rounded-sm">
                      {sym.kind}
                    </span>
                  </td>
                  <td className="p-3 text-[#444748]">{sym.file}:{sym.line}</td>
                  <td className="p-3 text-[#747878]">{sym.visibility}</td>
                  <td className="p-3 text-right font-bold text-[#537aff]">{sym.callersCount} callers</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
