import React, { useState } from 'react';
import { Workspace } from '../types';

interface SettingsViewProps {
  workspace: Workspace;
  onUpdateWorkspace: (updated: Partial<Workspace>) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ workspace, onUpdateWorkspace }) => {
  const [repoName, setRepoName] = useState<string>(workspace.name);
  const [branchName, setBranchName] = useState<string>(workspace.branch);
  const [saved, setSaved] = useState<boolean>(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateWorkspace({ name: repoName, branch: branchName });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="flex-1 p-4 max-w-[800px] mx-auto flex flex-col gap-6 text-[#1a1c1b] h-[calc(100vh-40px)]">
      <div className="border-b border-[#c4c7c7] pb-3 shrink-0">
        <h1 className="font-sans text-xl font-bold text-black">Workspace Settings</h1>
        <p className="font-mono text-xs text-[#747878]">Configure repository index parameters and credentials</p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#c4c7c7] p-6 flex flex-col gap-4 font-mono text-xs">
        <div>
          <label className="block text-[#444748] font-bold mb-1">Repository Name</label>
          <input
            type="text"
            value={repoName}
            onChange={(e) => setRepoName(e.target.value)}
            className="w-full bg-[#f4f3f1] border border-[#c4c7c7] px-3 py-2 font-mono text-xs focus:outline-none focus:border-[#537aff]"
          />
        </div>

        <div>
          <label className="block text-[#444748] font-bold mb-1">Default Branch</label>
          <input
            type="text"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            className="w-full bg-[#f4f3f1] border border-[#c4c7c7] px-3 py-2 font-mono text-xs focus:outline-none focus:border-[#537aff]"
          />
        </div>

        <div>
          <label className="block text-[#444748] font-bold mb-1">GitHub Access Token (Optional for Private Repos)</label>
          <input
            type="password"
            placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
            className="w-full bg-[#f4f3f1] border border-[#c4c7c7] px-3 py-2 font-mono text-xs focus:outline-none focus:border-[#537aff]"
          />
        </div>

        <div className="pt-2 flex items-center justify-between">
          <button
            type="submit"
            className="bg-black text-white font-mono text-xs font-bold px-4 py-2 border border-black hover:bg-[#2f3130] transition-colors"
          >
            SAVE SETTINGS
          </button>
          {saved && <span className="text-[#3e6b57] font-bold">Settings saved successfully!</span>}
        </div>
      </form>
    </div>
  );
};
