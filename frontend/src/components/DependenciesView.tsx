import React, { useState, useEffect } from 'react';
import { Workspace } from '../types';
import { apiFetch } from '../api';

interface DependenciesViewProps {
  workspace: Workspace;
}

interface DependencySummary {
  direct_count: number;
  transitive_count: number;
  vulnerability_count: number;
}

interface DependencyItem {
  name: string;
  version: string | null;
  dependency_type: string | null;
  status: string;
  manifest_file: string | null;
}

export const DependenciesView: React.FC<DependenciesViewProps> = ({ workspace }) => {
  const [packages, setPackages] = useState<DependencyItem[]>([]);
  const [summary, setSummary] = useState<DependencySummary>({
    direct_count: 0,
    transitive_count: 0,
    vulnerability_count: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    setLoading(true);
    apiFetch(`/api/repositories/${workspace.id}/dependencies`)
      .then(res => res.json())
      .then(data => {
        if (data.summary) setSummary(data.summary);
        if (data.packages) setPackages(data.packages);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [workspace.id]);

  return (
    <div className="flex-1 p-4 max-w-[1400px] mx-auto flex flex-col gap-4 text-[#1a1c1b] h-[calc(100vh-40px)]">
      <div className="border-b border-[#c4c7c7] pb-3 shrink-0">
        <h1 className="font-sans text-xl font-bold text-black">{workspace.name} External Dependencies</h1>
        <p className="font-mono text-xs text-[#747878]">Package manifest and third-party import health</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#c4c7c7] p-4 font-mono text-xs">
          <span className="text-[#747878] uppercase text-[10px] block mb-1">Direct Packages</span>
          <span className="text-2xl font-bold text-black">
            {loading ? '-' : summary.direct_count}
          </span>
        </div>
        <div className="bg-white border border-[#c4c7c7] p-4 font-mono text-xs">
          <span className="text-[#747878] uppercase text-[10px] block mb-1">Transitive Packages</span>
          <span className="text-2xl font-bold text-black">
            {loading ? '-' : summary.transitive_count}
          </span>
        </div>
        <div className="bg-white border border-[#c4c7c7] p-4 font-mono text-xs">
          <span className="text-[#747878] uppercase text-[10px] block mb-1">Vulnerability Alerts</span>
          <span className={`text-2xl font-bold ${summary.vulnerability_count > 0 ? 'text-[#c62828]' : 'text-[#3e6b57]'}`}>
            {loading ? '-' : `${summary.vulnerability_count} Found`}
          </span>
        </div>
      </div>

      <div className="flex-1 border border-[#c4c7c7] bg-white overflow-y-auto">
        <table className="w-full text-left border-collapse font-mono text-xs">
          <thead>
            <tr className="bg-[#f4f3f1] border-b border-[#c4c7c7] text-[#747878] uppercase text-[10px]">
              <th className="p-3">Package Name</th>
              <th className="p-3">Specified Version</th>
              <th className="p-3">Type</th>
              <th className="p-3 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#c4c7c7]">
            {loading ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-[#747878]">
                  <span className="material-symbols-outlined text-[24px] animate-spin inline-block align-middle mr-2">sync</span>
                  Loading dependencies...
                </td>
              </tr>
            ) : packages.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-8 text-center text-[#747878]">
                  <span className="material-symbols-outlined text-[24px] inline-block align-middle mr-2">info</span>
                  {workspace.status === 'FAILED' 
                    ? 'Dependency extraction failed. No dependencies found.'
                    : 'No external dependencies detected in this repository.'}
                </td>
              </tr>
            ) : (
              packages.map((dep, i) => (
                <tr key={`${dep.name}-${i}`} className="hover:bg-[#f4f3f1] transition-colors">
                  <td className="p-3">
                    <div className="font-bold text-black">{dep.name}</div>
                    {dep.manifest_file && <div className="text-[10px] text-[#747878]">via {dep.manifest_file}</div>}
                  </td>
                  <td className="p-3 text-[#444748]">{dep.version || 'Any'}</td>
                  <td className="p-3">
                    <span className="px-1.5 py-0.5 bg-[#e3e2e0] border border-[#c4c7c7] text-[10px] rounded-sm">
                      {dep.dependency_type || 'unknown'}
                    </span>
                  </td>
                  <td className="p-3 text-right font-bold text-[#3e6b57]">{dep.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
