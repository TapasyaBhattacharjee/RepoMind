import React, { useState, useEffect } from 'react';
import { Workspace } from '../types';
import { apiFetch } from '../api';

interface ArchitectureViewProps {
  workspace: Workspace;
  onSelectSymbol: (symbol: string) => void;
}

interface ArchNode {
  name: string;
  layer: string;
  tech: string;
  file: string;
  files_count: number;
  symbols_count: number;
  endpoints: number;
}

interface ArchEdge {
  source: string;
  target: string;
  relation: string;
}

export const ArchitectureView: React.FC<ArchitectureViewProps> = ({
  workspace,
  onSelectSymbol,
}) => {
  const [selectedLayer, setSelectedLayer] = useState<string>('ALL');
  const [activeNode, setActiveNode] = useState<ArchNode | null>(null);
  const [nodes, setNodes] = useState<ArchNode[]>([]);
  const [edges, setEdges] = useState<ArchEdge[]>([]);
  const [layers, setLayers] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/api/repositories/${workspace.id}/architecture`)
      .then(res => res.json())
      .then(data => {
        if (data.nodes) {
          setNodes(data.nodes);
          if (data.nodes.length > 0) {
            setActiveNode(data.nodes[0]);
          }
        }
        if (data.edges) setEdges(data.edges);
        if (data.layers) setLayers(data.layers);
        setLoading(false);
      })
      .catch(err => {
        console.error('Architecture fetch error:', err);
        setLoading(false);
      });
  }, [workspace.id]);

  const allLayers = ['ALL', ...layers];
  const filteredNodes = selectedLayer === 'ALL' ? nodes : nodes.filter((n) => n.layer === selectedLayer);

  // Get edges relevant to filtered nodes
  const filteredNodeNames = new Set(filteredNodes.map(n => n.name));
  const filteredEdges = edges.filter(e => filteredNodeNames.has(e.source) && filteredNodeNames.has(e.target));

  return (
    <div className="flex-1 p-4 max-w-[1400px] mx-auto flex flex-col gap-4 text-[#1a1c1b] h-[calc(100vh-40px)]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#c4c7c7] pb-3 shrink-0 gap-2">
        <div>
          <h1 className="font-sans text-xl font-bold text-black">Architecture Visualizer</h1>
          <p className="font-mono text-xs text-[#747878]">Full system node relationship map for {workspace.name}</p>
        </div>

        {/* Filter Layer Buttons */}
        <div className="flex items-center gap-1 overflow-x-auto">
          {allLayers.map((layer) => (
            <button
              key={layer}
              onClick={() => setSelectedLayer(layer)}
              className={`font-mono text-xs px-2.5 py-1 border transition-colors shrink-0 ${
                selectedLayer === layer
                  ? 'bg-black text-white border-black font-bold'
                  : 'bg-white text-[#444748] border-[#c4c7c7] hover:border-black'
              }`}
            >
              {layer}
            </button>
          ))}
        </div>
      </div>

      {/* Main Canvas & Detail Sidebar */}
      <div className="flex-1 flex flex-col lg:flex-row gap-4 overflow-hidden">
        {/* Interactive Architecture Canvas */}
        <div className="flex-1 border border-[#c4c7c7] bg-white relative p-6 flex items-center justify-center overflow-auto min-h-[400px]">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-[#747878] font-mono text-xs">
              <span className="material-symbols-outlined text-[24px] animate-spin">sync</span>
              <span>Loading architecture...</span>
            </div>
          ) : filteredNodes.length === 0 ? (
            <div className="flex flex-col items-center gap-2 text-[#747878] font-mono text-xs">
              <span className="material-symbols-outlined text-[24px]">info</span>
              <span>No components found{selectedLayer !== 'ALL' ? ` in layer "${selectedLayer}"` : ''}</span>
            </div>
          ) : (
            <div className="w-full max-w-2xl grid grid-cols-1 md:grid-cols-2 gap-4 relative">
              {filteredNodes.map((node) => {
                const isSelected = activeNode?.name === node.name;
                const outEdges = filteredEdges.filter(e => e.source === node.name).length;
                const inEdges = filteredEdges.filter(e => e.target === node.name).length;
                return (
                  <div
                    key={node.name}
                    onClick={() => {
                      setActiveNode(node);
                      onSelectSymbol(node.name);
                    }}
                    className={`p-4 bg-white border cursor-pointer transition-all shadow-sm ${
                      isSelected
                        ? 'border-2 border-[#537aff] ring-2 ring-[#537aff]/20'
                        : 'border-[#c4c7c7] hover:border-black'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-[9px] bg-[#f4f3f1] border border-[#c4c7c7] text-[#444748] px-1.5 py-0.5 uppercase">
                        {node.layer}
                      </span>
                      <span className="font-mono text-[10px] text-[#747878]">{node.tech}</span>
                    </div>
                    <h3 className="font-mono text-sm font-bold text-black mb-1">{node.name}</h3>
                    <div className="font-mono text-[10px] text-[#747878] flex items-center justify-between mt-3 pt-2 border-t border-[#c4c7c7]/50">
                      <span>
                        {node.files_count} files · {node.symbols_count} symbols
                      </span>
                      <span className="text-[#537aff] font-bold flex items-center gap-0.5">
                        Inspect <span className="material-symbols-outlined text-[12px]">chevron_right</span>
                      </span>
                    </div>
                    {(outEdges > 0 || inEdges > 0) && (
                      <div className="font-mono text-[9px] text-[#747878] mt-1">
                        {outEdges > 0 && <span>{outEdges} outgoing</span>}
                        {outEdges > 0 && inEdges > 0 && <span> · </span>}
                        {inEdges > 0 && <span>{inEdges} incoming</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Node Inspector Panel */}
        <div className="w-full lg:w-[320px] border border-[#c4c7c7] bg-[#f4f3f1] p-4 flex flex-col gap-4 font-mono text-xs shrink-0">
          {activeNode ? (
            <>
              <div className="border-b border-[#c4c7c7] pb-2">
                <span className="text-[10px] text-[#747878] uppercase">Component Details</span>
                <h2 className="text-sm font-bold text-black mt-0.5">{activeNode.name}</h2>
              </div>

              <div className="space-y-3">
                <div>
                  <span className="text-[#747878] text-[10px] block">Layer</span>
                  <span className="font-bold text-black">{activeNode.layer}</span>
                </div>
                <div>
                  <span className="text-[#747878] text-[10px] block">Tech Stack</span>
                  <span className="font-bold text-black">{activeNode.tech}</span>
                </div>
                <div>
                  <span className="text-[#747878] text-[10px] block">Entry Point File</span>
                  <span className="font-bold text-[#537aff]">{activeNode.file}</span>
                </div>
                <div>
                  <span className="text-[#747878] text-[10px] block">Files</span>
                  <span className="font-bold text-black">{activeNode.files_count}</span>
                </div>
                <div>
                  <span className="text-[#747878] text-[10px] block">Symbols</span>
                  <span className="font-bold text-black">{activeNode.symbols_count}</span>
                </div>
              </div>

              {/* Connections */}
              {edges.filter(e => e.source === activeNode.name || e.target === activeNode.name).length > 0 && (
                <div className="border-t border-[#c4c7c7] pt-3">
                  <span className="text-[10px] text-[#747878] uppercase block mb-2">Connections</span>
                  <div className="space-y-1.5">
                    {edges
                      .filter(e => e.source === activeNode.name)
                      .map(e => (
                        <div key={`out-${e.target}`} className="flex items-center gap-1.5 text-[10px]">
                          <span className="material-symbols-outlined text-[12px] text-[#747878]">arrow_forward</span>
                          <span className="text-black">{e.target}</span>
                          <span className="text-[#747878]">({e.relation})</span>
                        </div>
                      ))}
                    {edges
                      .filter(e => e.target === activeNode.name)
                      .map(e => (
                        <div key={`in-${e.source}`} className="flex items-center gap-1.5 text-[10px]">
                          <span className="material-symbols-outlined text-[12px] text-[#747878]">arrow_back</span>
                          <span className="text-black">{e.source}</span>
                          <span className="text-[#747878]">({e.relation})</span>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className="border-t border-[#c4c7c7] pt-3 mt-auto">
                <button
                  onClick={() => onSelectSymbol(activeNode.name)}
                  className="w-full bg-black text-white font-mono text-xs font-bold py-2 border border-black hover:bg-[#2f3130] transition-colors"
                >
                  EXPLORE SYMBOL CALLERS
                </button>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[#747878] text-center">
              <p>Select a component to inspect</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
