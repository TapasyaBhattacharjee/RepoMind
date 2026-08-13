import React, { useState, useEffect } from 'react';
import { Workspace, NavTab } from '../types';
import { apiFetch } from '../api';

interface OverviewViewProps {
  workspace: Workspace;
  onSelectTab: (tab: NavTab) => void;
  onSelectSymbol?: (symbolName: string) => void;
  onUpdateWorkspace?: (updated: Partial<Workspace>) => void;
}

interface ModuleData {
  name: string;
  cov: string;
  active: boolean;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  workspace,
  onSelectTab,
  onSelectSymbol,
  onUpdateWorkspace,
}) => {
  const [selectedNode, setSelectedNode] = useState<string>('');
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [modules, setModules] = useState<ModuleData[]>([]);
  const [status, setStatus] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  // Local stats state — initialized from workspace, updated from API
  const [stats, setStats] = useState({
    filesCount: workspace.filesCount,
    classesCount: workspace.classesCount,
    functionsCount: workspace.functionsCount,
    languages: workspace.languages,
    testsCount: workspace.testsCount,
    modulesCount: workspace.modulesCount,
    coverage: workspace.coverage,
    complexity: workspace.complexity,
    maxDependencyDepth: workspace.maxDependencyDepth,
  });

  useEffect(() => {
    setLoading(true);
    apiFetch(`/api/repositories/${workspace.id}/overview`)
      .then(res => res.json())
      .then(data => {
        // Update modules
        if (data.modules) {
          const sortedModules = data.modules
            .sort((a: any, b: any) => b.files_count - a.files_count)
            .slice(0, 5)
            .map((m: any) => ({
              name: m.name,
              cov: `${m.files_count} files`,
              active: false
            }));
          setModules(sortedModules);
          if (sortedModules.length > 0) setSelectedNode(sortedModules[0].name);
        }

        // Update statistics from API response
        if (data.statistics) {
          const s = data.statistics;
          const updatedStats = {
            filesCount: s.files_count || 0,
            classesCount: s.classes_count || 0,
            functionsCount: s.functions_count || 0,
            languages: s.languages?.length ? s.languages : workspace.languages,
            testsCount: s.tests_count || 0,
            modulesCount: s.modules_count || 0,
            coverage: s.coverage || 0,
            complexity: s.avg_complexity ? `Avg ${s.avg_complexity.toFixed(1)}` : 'Avg 0',
            maxDependencyDepth: s.max_dependency_depth || 0,
          };
          setStats(updatedStats);

          // Propagate back to App.tsx so other tabs also see updated data
          if (onUpdateWorkspace) {
            onUpdateWorkspace(updatedStats);
          }
        }

        if (data.status) {
          setStatus(data.status);
        }
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [workspace.id]);

  const handleZoomIn = () => setZoomLevel((prev) => Math.min(prev + 0.2, 1.8));
  const handleZoomFit = () => setZoomLevel(1);

  return (
    <div className="flex-1 p-4 max-w-[1400px] mx-auto flex flex-col gap-4 text-[#1a1c1b]">
      {/* Page Header Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#c4c7c7] pb-4 gap-2">
        <div className="flex items-baseline gap-3">
          <h1 className="font-sans text-2xl font-bold text-black tracking-tight">{workspace.name}</h1>
          <div className="flex items-center gap-1 bg-[#efeeec] px-2 py-0.5 border border-[#c4c7c7] font-mono text-xs text-[#444748]">
            <span className="material-symbols-outlined text-[14px]">call_split</span>
            <span>{workspace.branch}</span>
          </div>
          {status && !['READY', 'FAILED', ''].includes(status) && (
            <div className="flex items-center gap-1 bg-[#fff3cd] px-2 py-0.5 border border-[#ffc107] font-mono text-xs text-[#856404]">
              <span className="material-symbols-outlined text-[14px] animate-spin">sync</span>
              <span>{status}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-4 font-mono text-xs text-[#444748]">
          <div className="flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px] text-[#747878]">folder</span>
            <span>{stats.filesCount.toLocaleString()} files</span>
          </div>
          <div className="flex items-center gap-1">
            <span className="material-symbols-outlined text-[16px] text-[#747878]">data_object</span>
            <span>{stats.classesCount + stats.functionsCount} symbols</span>
          </div>
        </div>
      </div>

      {/* Horizontal Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 border border-[#c4c7c7] bg-white">
        <div className="flex flex-col p-3 border-r border-[#c4c7c7] last:border-r-0 hover:bg-[#f4f3f1] transition-colors">
          <span className="font-mono text-[10px] text-[#747878] uppercase tracking-wider mb-1">Files</span>
          <span className="font-mono text-xs font-bold text-black">
            {stats.filesCount >= 1000 ? (stats.filesCount / 1000).toFixed(1) + 'k' : stats.filesCount}
          </span>
        </div>
        <div className="flex flex-col p-3 border-r border-[#c4c7c7] last:border-r-0 hover:bg-[#f4f3f1] transition-colors">
          <span className="font-mono text-[10px] text-[#747878] uppercase tracking-wider mb-1">Classes</span>
          <span className="font-mono text-xs font-bold text-black">{stats.classesCount}</span>
        </div>
        <div className="flex flex-col p-3 border-r border-[#c4c7c7] last:border-r-0 hover:bg-[#f4f3f1] transition-colors">
          <span className="font-mono text-[10px] text-[#747878] uppercase tracking-wider mb-1">Functions</span>
          <span className="font-mono text-xs font-bold text-black">{stats.functionsCount.toLocaleString()}</span>
        </div>
        <div className="flex flex-col p-3 border-r border-[#c4c7c7] last:border-r-0 hover:bg-[#f4f3f1] transition-colors">
          <span className="font-mono text-[10px] text-[#747878] uppercase tracking-wider mb-1">Languages</span>
          <span className="font-mono text-xs font-bold text-black">{stats.languages.join(', ')}</span>
        </div>
        <div className="flex flex-col p-3 border-r border-[#c4c7c7] last:border-r-0 hover:bg-[#f4f3f1] transition-colors">
          <span className="font-mono text-[10px] text-[#747878] uppercase tracking-wider mb-1">Tests</span>
          <span className="font-mono text-xs font-bold text-black">{stats.testsCount.toLocaleString()}</span>
        </div>
        <div className="flex flex-col p-3 border-r border-[#c4c7c7] last:border-r-0 hover:bg-[#f4f3f1] transition-colors">
          <span className="font-mono text-[10px] text-[#747878] uppercase tracking-wider mb-1">Modules</span>
          <span className="font-mono text-xs font-bold text-black">{stats.modulesCount}</span>
        </div>
      </div>

      {/* Main Split View */}
      <div className="flex flex-col lg:flex-row gap-4 flex-1 min-h-[480px]">
        {/* Architecture Snapshot */}
        <div className="flex-1 border border-[#c4c7c7] bg-white flex flex-col">
          <div className="border-b border-[#c4c7c7] px-3 py-2 flex justify-between items-center bg-[#f4f3f1]">
            <h2 className="font-mono text-xs font-bold text-black uppercase tracking-wider flex items-center gap-2">
              <span className="material-symbols-outlined text-[16px]">account_tree</span>
              Architecture Snapshot
            </h2>
            <div className="flex gap-2">
              <button
                onClick={handleZoomIn}
                className="font-mono text-[11px] text-[#444748] hover:text-black border border-[#c4c7c7] px-2 py-0.5 bg-white"
              >
                Zoom In
              </button>
              <button
                onClick={handleZoomFit}
                className="font-mono text-[11px] text-[#444748] hover:text-black border border-[#c4c7c7] px-2 py-0.5 bg-white"
              >
                Fit
              </button>
            </div>
          </div>

          {/* Interactive Graph Canvas */}
          <div className="flex-1 relative overflow-hidden bg-white p-4 flex items-center justify-center min-h-[360px]">
            {loading ? (
              <div className="flex flex-col items-center gap-2 text-[#747878] font-mono text-xs">
                <span className="material-symbols-outlined text-[24px] animate-spin">sync</span>
                <span>Loading architecture...</span>
              </div>
            ) : modules.length === 0 ? (
              <div className="flex flex-col items-center gap-2 text-[#747878] font-mono text-xs">
                <span className="material-symbols-outlined text-[24px]">info</span>
                <span>{status === 'READY' ? 'No modules detected' : `Analysis status: ${status || 'PENDING'}`}</span>
              </div>
            ) : (
              <div 
                className="w-full h-full max-w-[500px] max-h-[380px] transition-transform duration-200"
                style={{ transform: `scale(${zoomLevel})` }}
              >
                <svg className="w-full h-full opacity-90" viewBox="0 0 500 380">
                  <defs>
                    <pattern id="gridPattern" width="20" height="20" patternUnits="userSpaceOnUse">
                      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#e3e2e0" strokeWidth="0.5" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#gridPattern)" />

                  {/* Dynamic Edges */}
                  {modules.map((m, i) => {
                    if (i === 0) return null;
                    const pos0 = { cx: 250, cy: 190 };
                    const pos = [
                      { cx: 250, cy: 190 },
                      { cx: 150, cy: 100 },
                      { cx: 350, cy: 100 },
                      { cx: 150, cy: 280 },
                      { cx: 350, cy: 280 },
                    ][i % 5];
                    return (
                      <path key={`edge-${m.name}`} d={`M ${pos0.cx} ${pos0.cy} L ${pos.cx} ${pos.cy}`} fill="none" stroke="#c4c7c7" strokeWidth="1.5" />
                    );
                  })}

                  {/* Dynamic Nodes */}
                  {modules.map((m, i) => {
                    const pos = [
                      { cx: 250, cy: 190 },
                      { cx: 150, cy: 100 },
                      { cx: 350, cy: 100 },
                      { cx: 150, cy: 280 },
                      { cx: 350, cy: 280 },
                    ][i % 5];
                    const isActive = selectedNode === m.name;
                    return (
                      <g 
                        key={m.name}
                        onClick={() => setSelectedNode(m.name)}
                        className="cursor-pointer group"
                      >
                        <circle cx={pos.cx} cy={pos.cy} r={isActive ? 22 : 18} fill="#ffffff" stroke={isActive ? '#537aff' : '#747878'} strokeWidth={isActive ? 2 : 1.5} />
                        <text x={pos.cx} y={pos.cy} dominantBaseline="central" textAnchor="middle" className={`font-mono ${isActive ? 'text-[10px] font-bold fill-black' : 'text-[9px] fill-[#444748]'}`}>
                          {m.name.substring(0, 7)}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            {/* Canvas Legend */}
            {selectedNode && (
              <div className="absolute bottom-3 left-3 bg-[#f4f3f1] border border-[#c4c7c7] p-2 font-mono text-[10px] text-[#444748] flex flex-col gap-1 pointer-events-none select-none">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full border border-[#537aff] bg-white inline-block"></span>
                  <span>Active Focus ({selectedNode})</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Key Modules & Repomind Health */}
        <div className="w-full lg:w-[320px] flex flex-col gap-4">
          {/* Key Modules */}
          <div className="border border-[#c4c7c7] bg-white flex flex-col">
            <div className="border-b border-[#c4c7c7] px-3 py-2 bg-[#f4f3f1]">
              <h2 className="font-mono text-xs font-bold text-black uppercase tracking-wider flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]">view_module</span>
                Key Modules
              </h2>
            </div>
            {modules.length === 0 ? (
              <div className="p-4 font-mono text-xs text-[#747878] text-center">
                {loading ? 'Loading...' : 'No modules detected yet'}
              </div>
            ) : (
              <ul className="flex flex-col font-mono text-xs divide-y divide-[#c4c7c7]">
                {modules.map((m) => {
                  const isActive = selectedNode === m.name;
                  return (
                    <li
                      key={m.name}
                      onClick={() => {
                        setSelectedNode(m.name);
                        onSelectTab('files');
                      }}
                      className={`flex items-center justify-between p-2.5 cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#e3e2e0] border-l-2 border-[#537aff] font-bold text-black'
                          : 'hover:bg-[#f4f3f1] text-[#1a1c1b]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="material-symbols-outlined text-[14px] text-[#747878]">
                          {isActive ? 'folder_open' : 'folder'}
                        </span>
                        <span>{m.name}</span>
                      </div>
                      <span className="text-[#747878] text-[10px]">{m.cov}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Repomind Health Indicators */}
          <div className="border border-[#c4c7c7] bg-white flex flex-col flex-1">
            <div className="border-b border-[#c4c7c7] px-3 py-2 bg-[#f4f3f1]">
              <h2 className="font-mono text-xs font-bold text-black uppercase tracking-wider flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]">monitor_heart</span>
                Repomind Health
              </h2>
            </div>
            <div className="p-3.5 flex flex-col gap-4 font-mono text-xs">
              {/* Test Coverage */}
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-[#444748]">
                  <span>Test Coverage</span>
                  <span className="text-black font-bold">{stats.coverage}%</span>
                </div>
                <div className="w-full h-1.5 bg-[#e9e8e6] overflow-hidden">
                  <div 
                    className="h-full bg-[#537aff]" 
                    style={{ width: `${stats.coverage}%` }}
                  ></div>
                </div>
              </div>

              {/* Cyclomatic Complexity */}
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-[#444748]">
                  <span>Cyclomatic Complexity</span>
                  <span className="text-black font-bold">{stats.complexity}</span>
                </div>
                <div className="w-full h-1.5 bg-[#e9e8e6] overflow-hidden flex">
                  <div className="h-full bg-[#c4c7c7] w-1/3 border-r border-white"></div>
                  <div className="h-full bg-[#747878] w-[15%]"></div>
                </div>
                <span className="text-[9px] text-[#747878]">Low complexity overall.</span>
              </div>

              {/* Dependency Depth */}
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-[#444748]">
                  <span>Dependency Depth</span>
                  <span className="text-black font-bold">Max {stats.maxDependencyDepth}</span>
                </div>
                <div className="flex gap-1 h-3 items-end pt-1">
                  <div className="w-4 bg-[#c4c7c7] h-1"></div>
                  <div className="w-4 bg-[#c4c7c7] h-2"></div>
                  <div className="w-4 bg-[#747878] h-full"></div>
                  <div className="w-4 bg-[#c4c7c7] h-2"></div>
                  <div className="w-4 bg-[#c4c7c7] h-1"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
