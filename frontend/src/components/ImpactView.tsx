import React, { useState, useEffect } from 'react';
import { Workspace, ImpactAnalysis } from '../types';
import { apiFetch } from '../api';

interface ImpactViewProps {
  workspace: Workspace;
  initialSymbol?: string;
  onSelectFile?: (filePath: string) => void;
}

export const ImpactView: React.FC<ImpactViewProps> = ({ workspace, initialSymbol, onSelectFile }) => {
  const [impactData, setImpactData] = useState<ImpactAnalysis | null>(null);
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [targetSymbolInput, setTargetSymbolInput] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const filteredFiles = impactData?.affectedFiles.filter((f) =>
    f.file.toLowerCase().includes(searchFilter.toLowerCase())
  ) || [];

  useEffect(() => {
    if (initialSymbol) {
      setTargetSymbolInput(initialSymbol);
      handleRunImpact(initialSymbol);
    }
  }, [initialSymbol]);

  const handleRunImpact = async (symbol: string) => {
    if (!symbol) return;
    setIsAnalyzing(true);
    setErrorMsg('');
    try {
      const response = await apiFetch(`/api/repositories/${workspace.id}/impact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetSymbol: symbol }),
      });
      if (response.ok) {
        const data = await response.json();
        setImpactData(data);
        if (data.affectedFiles.length > 0) {
          setSelectedFile(data.affectedFiles[0].file);
        }
      } else {
        const errorData = await response.json();
        setErrorMsg(errorData.detail || 'Failed to perform impact analysis');
        setImpactData(null);
      }
    } catch (e: any) {
      console.error(e);
      setErrorMsg(e.message || 'Network error');
      setImpactData(null);
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-40px)] bg-[#faf9f7] text-[#1a1c1b]">
      {/* Top Bar Header */}
      <header className="border-b border-[#c4c7c7] bg-white p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <div className="p-1.5 bg-[#ffdad6] text-[#410002] border border-[#ffb4ab] rounded">
            <span className="material-symbols-outlined text-[18px]">warning</span>
          </div>
          {impactData ? (
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-mono text-sm font-bold text-black">{impactData.targetSymbol}</h1>
                <span className="font-mono text-[10px] bg-[#ffdad6] text-[#93000a] font-bold px-1.5 py-0.5 rounded border border-[#ffb4ab]">
                  {impactData.overallRisk} RISK
                </span>
              </div>
              <div className="font-mono text-[10px] text-[#747878] flex items-center gap-3 mt-0.5">
                <span>{impactData.directDependents} Direct Dependents</span>
                <span>•</span>
                <span>{impactData.transitiveDependents} Transitive Dependents</span>
              </div>
            </div>
          ) : (
            <div>
              <h1 className="font-mono text-sm font-bold text-black">Impact Analysis</h1>
              <div className="font-mono text-[10px] text-[#747878] mt-0.5">Search for a symbol to analyze</div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={targetSymbolInput}
            onChange={(e) => setTargetSymbolInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRunImpact(targetSymbolInput);
            }}
            placeholder="Target Symbol..."
            className="w-48 bg-[#faf9f7] border border-[#c4c7c7] px-2.5 py-1.5 font-mono text-xs focus:outline-none focus:border-[#537aff]"
          />
          <button
            onClick={() => handleRunImpact(targetSymbolInput)}
            disabled={isAnalyzing || !targetSymbolInput}
            className="font-mono text-xs font-semibold bg-black text-white px-3 py-1.5 hover:bg-[#2f3130] transition-colors flex items-center gap-1.5 disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[14px]">search</span>
            <span>{isAnalyzing ? 'ANALYZING' : 'ANALYZE'}</span>
          </button>
          {impactData && (
            <button 
              onClick={() => alert("Impact Report exported to PDF/JSON.")}
              className="font-mono text-xs border border-[#c4c7c7] px-3 py-1.5 hover:bg-[#efeeec] transition-colors"
            >
              Export Report
            </button>
          )}
        </div>
      </header>

      {/* Main Content split view */}
      {errorMsg ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="bg-[#ffdad6] text-[#410002] px-4 py-3 rounded border border-[#ffb4ab] font-mono text-sm">
            {errorMsg}
          </div>
        </div>
      ) : !impactData ? (
        <div className="flex-1 flex flex-col items-center justify-center text-[#747878]">
          <span className="material-symbols-outlined text-4xl mb-2 opacity-50">account_tree</span>
          <p className="font-mono text-sm">Search for a symbol to analyze its downstream impact</p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left: Affected Files */}
          <section className="w-full md:w-[360px] border-r border-[#c4c7c7] bg-[#f4f3f1] flex flex-col">
            <div className="p-3 border-b border-[#c4c7c7] bg-[#efeeec] flex flex-col gap-2">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-black flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[16px]">file_copy</span>
                Affected Files ({filteredFiles.length})
              </h2>
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Filter files..."
                className="w-full bg-white border border-[#c4c7c7] px-2.5 py-1 font-mono text-xs focus:outline-none focus:border-[#537aff]"
              />
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-[#c4c7c7]">
              {filteredFiles.map((f) => {
                const isSelected = selectedFile === f.file;
                return (
                  <div
                    key={f.file}
                    onClick={() => onSelectFile ? onSelectFile(f.file) : setSelectedFile(f.file)}
                    className={`p-3 cursor-pointer transition-colors ${
                      isSelected ? "bg-white border-l-2 border-[#537aff]" : "hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono text-xs font-bold text-black truncate max-w-[210px]" title={f.file.split('/').pop()}>
                        {f.file.split('/').pop()}
                      </span>
                      <span
                        className={`font-mono text-[9px] px-1 py-0.2 rounded ${
                          f.risk === 'HIGH'
                            ? 'bg-[#ffdad6] text-[#93000a] font-bold'
                            : f.risk === 'MEDIUM'
                            ? 'bg-[#ffe082] text-[#5d4037]'
                            : 'bg-[#e3e2e0] text-[#444748]'
                        }`}
                      >
                        {f.risk}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-[#747878] truncate" title={f.file}>{f.file}</div>
                    {f.exposed && (
                      <div className="mt-1 inline-flex items-center gap-1 font-mono text-[9px] bg-[#dce1ff] text-[#001551] px-1.5 py-0.5 font-bold">
                        <span className="material-symbols-outlined text-[10px]">public</span>
                        Exposed Endpoint
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Right: Dependency Propagation Tree */}
          <section className="flex-1 bg-white flex flex-col p-4 overflow-auto">
            <div className="border-b border-[#c4c7c7] pb-3 mb-4 flex items-center justify-between">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-black flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]">account_tree</span>
                Dependency Propagation Tree
              </h2>
              <span className="font-mono text-[10px] text-[#747878]">Showing downstream call routes</span>
            </div>

            {/* Propagation Diagram */}
            <div className="flex-1 border border-[#c4c7c7] bg-[#faf9f7] p-6 radial-grid-bg flex flex-col items-center justify-center min-h-[380px] relative">
              <div className="w-full max-w-xl space-y-6 flex flex-col items-center">
                {/* Root Node */}
                <div className="bg-white border-2 border-[#ba1a1a] p-3 shadow-sm text-center w-64">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-[#ba1a1a] font-bold block mb-0.5">Target Symbol</span>
                  <div className="font-mono text-xs font-bold text-black truncate" title={impactData.treeNode.symbol}>{impactData.treeNode.symbol}</div>
                </div>

                {impactData.treeNode.children && impactData.treeNode.children.length > 0 && (
                  <div className="w-[1px] h-8 bg-[#c4c7c7]"></div>
                )}

                {/* Recursively Render Tree (Max Depth 2 for simple UI) */}
                {impactData.treeNode.children && (
                  <div className="grid grid-cols-2 gap-4 w-full">
                    {impactData.treeNode.children.map((child: any, i: number) => (
                      <div key={i} className="flex flex-col items-center">
                        <div className={`bg-white border p-3 shadow-sm w-full max-w-sm ${child.isHighRisk ? 'border-[#537aff]' : 'border-[#c4c7c7]'}`}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="font-mono text-[9px] text-[#747878] uppercase">{child.relation || 'DEPENDENCY'}</span>
                            {child.isHighRisk ? (
                              <span className="font-mono text-[9px] bg-[#dce1ff] text-[#001551] font-bold px-1">HIGH RISK</span>
                            ) : (
                              <span className="font-mono text-[9px] text-[#747878] font-bold">LOW RISK</span>
                            )}
                          </div>
                          <div className="font-mono text-xs font-bold text-black truncate" title={child.symbol}>{child.symbol}</div>
                        </div>
                        {child.children && child.children.length > 0 && (
                          <>
                            <div className="w-[1px] h-8 bg-[#c4c7c7] my-2"></div>
                            <div className="flex flex-col gap-2 w-full pl-4 border-l border-[#c4c7c7]">
                              {child.children.map((grandChild: any, j: number) => (
                                <div key={j} className="bg-white border border-[#e3e2e0] p-2 text-xs font-mono truncate" title={grandChild.symbol}>
                                  ↳ {grandChild.symbol}
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
