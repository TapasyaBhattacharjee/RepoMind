import React, { useState } from 'react';
import { Workspace } from '../types';
import { apiFetch } from '../api';

interface ConnectRepoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddWorkspace: (newWs: Workspace) => void;
}

export const ConnectRepoModal: React.FC<ConnectRepoModalProps> = ({
  isOpen,
  onClose,
  onAddWorkspace,
}) => {
  const [repoUrl, setRepoUrl] = useState<string>('');
  const [isIndexing, setIsIndexing] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleConnect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoUrl.trim()) return;

    setIsIndexing(true);
    
    apiFetch('/api/repositories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: repoUrl, branch: 'main' })
    })
    .then(async res => {
      if (!res.ok) {
        let msg = "Failed to connect repository";
        try {
          const errData = await res.json();
          if (errData.error && errData.error.message) msg = errData.error.message;
        } catch(e) {}
        throw new Error(msg);
      }
      return res.json();
    })
    .then(data => {
      const newWs: Workspace = {
        id: data.id,
        name: data.name,
        branch: data.branch || 'main',
        filesCount: 0,
        classesCount: 0,
        functionsCount: 0,
        languages: ['Python'],
        testsCount: 0,
        modulesCount: 0,
        coverage: 85,
        complexity: 'Avg 3.0',
        maxDependencyDepth: 2,
        status: data.status
      };

      onAddWorkspace(newWs);
      setIsIndexing(false);
      setRepoUrl('');
      onClose();
    })
    .catch(err => {
      console.error(err);
      alert("Failed to add repository: " + err.message);
      setIsIndexing(false);
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-[#c4c7c7] w-full max-w-md p-6 shadow-xl relative font-sans text-[#1a1c1b]">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-[#747878] hover:text-black"
        >
          <span className="material-symbols-outlined text-[18px]">close</span>
        </button>

        <div className="flex items-center gap-2 mb-4">
          <span className="material-symbols-outlined text-[20px] text-[#3e6b57]">account_tree</span>
          <h2 className="font-mono text-sm font-bold text-black uppercase">Connect Repository</h2>
        </div>

        <form onSubmit={handleConnect} className="flex flex-col gap-4 font-mono text-xs">
          <div>
            <label className="block text-[#444748] mb-1 font-bold">GitHub / Git Repository URL</label>
            <input
              type="text"
              value={repoUrl}
              onChange={(e) => setRepoUrl(e.target.value)}
              placeholder="https://github.com/organization/repository"
              className="w-full bg-[#f4f3f1] border border-[#c4c7c7] px-3 py-2 font-mono text-xs focus:outline-none focus:border-[#537aff]"
              required
            />
          </div>

          <p className="text-[#747878] text-[10px]">
            RepoMind will immediately pull AST metadata, build class &amp; function symbol graphs, and enable semantic AI queries.
          </p>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-[#c4c7c7] hover:bg-[#efeeec] text-[#444748]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isIndexing}
              className="bg-[#3e6b57] text-white px-5 py-2 font-bold hover:bg-[#214f3d] transition-colors flex items-center gap-2"
            >
              {isIndexing ? (
                <>
                  <span className="material-symbols-outlined text-[14px] animate-spin">sync</span>
                  <span>INDEXING...</span>
                </>
              ) : (
                <span>INDEX REPOSITORY</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
