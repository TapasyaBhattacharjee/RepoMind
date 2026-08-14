import React, { useState } from 'react';
import { Workspace } from '../types';
import { apiFetch } from '../api';

interface SettingsViewProps {
  workspace: Workspace;
  onUpdateWorkspace: (updated: Partial<Workspace>) => void;
  onDeleteWorkspace: (id: string) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ workspace, onUpdateWorkspace, onDeleteWorkspace }) => {
  const [repoName, setRepoName] = useState<string>(workspace.name);
  const [branchName, setBranchName] = useState<string>(workspace.branch);
  const [githubToken, setGithubToken] = useState<string>('');
  const [saved, setSaved] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [deleting, setDeleting] = useState<boolean>(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const payload: any = {
        name: repoName,
        branch: branchName,
      };
      if (githubToken) {
        payload.github_token = githubToken;
      }

      const res = await apiFetch(`/api/repositories/${workspace.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload)
      });

      if (!res.ok) {
        throw new Error('Failed to update settings');
      }

      onUpdateWorkspace({ name: repoName, branch: branchName });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      setGithubToken(''); // Clear token input after successful save
    } catch (err: any) {
      setError(err.message || 'An error occurred while saving.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Are you sure you want to delete the repository "${workspace.name}"? This action cannot be undone.`)) {
      return;
    }

    setDeleting(true);
    setError(null);

    try {
      const res = await apiFetch(`/api/repositories/${workspace.id}`, {
        method: 'DELETE'
      });

      if (!res.ok) {
        throw new Error('Failed to delete repository');
      }

      onDeleteWorkspace(workspace.id);
    } catch (err: any) {
      setError(err.message || 'An error occurred while deleting.');
      setDeleting(false);
    }
  };

  return (
    <div className="flex-1 p-4 max-w-[800px] mx-auto flex flex-col gap-6 text-[#1a1c1b] h-[calc(100vh-40px)]">
      <div className="border-b border-[#c4c7c7] pb-3 shrink-0">
        <h1 className="font-sans text-xl font-bold text-black">Workspace Settings</h1>
        <p className="font-mono text-xs text-[#747878]">Configure repository index parameters and credentials</p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#c4c7c7] p-6 flex flex-col gap-4 font-mono text-xs">
        {error && (
          <div className="p-3 bg-[#fdf2f2] text-[#d32f2f] border border-[#f8c9c9] rounded">
            {error}
          </div>
        )}

        <div>
          <label className="block text-[#444748] font-bold mb-1">Repository Name</label>
          <input
            type="text"
            value={repoName}
            onChange={(e) => setRepoName(e.target.value)}
            className="w-full bg-[#f4f3f1] border border-[#c4c7c7] px-3 py-2 font-mono text-xs focus:outline-none focus:border-[#537aff]"
            disabled={saving || deleting}
          />
        </div>

        <div>
          <label className="block text-[#444748] font-bold mb-1">Default Branch</label>
          <input
            type="text"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            className="w-full bg-[#f4f3f1] border border-[#c4c7c7] px-3 py-2 font-mono text-xs focus:outline-none focus:border-[#537aff]"
            disabled={saving || deleting}
          />
        </div>

        <div>
          <label className="block text-[#444748] font-bold mb-1">GitHub Access Token (Optional for Private Repos)</label>
          <input
            type="password"
            placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
            value={githubToken}
            onChange={(e) => setGithubToken(e.target.value)}
            className="w-full bg-[#f4f3f1] border border-[#c4c7c7] px-3 py-2 font-mono text-xs focus:outline-none focus:border-[#537aff]"
            disabled={saving || deleting}
          />
        </div>

        <div className="pt-2 flex items-center gap-4">
          <button
            type="submit"
            disabled={saving || deleting}
            className="bg-black text-white font-mono text-xs font-bold px-4 py-2 border border-black hover:bg-[#2f3130] transition-colors disabled:opacity-50"
          >
            {saving ? 'SAVING...' : 'SAVE SETTINGS'}
          </button>
          {saved && <span className="text-[#3e6b57] font-bold">Settings saved successfully!</span>}
        </div>
      </form>

      <div className="mt-4 border border-[#f8c9c9] bg-[#fdf2f2] p-6 flex flex-col gap-4 font-mono text-xs">
        <div>
          <h2 className="font-bold text-[#d32f2f] text-sm mb-1">Danger Zone</h2>
          <p className="text-[#747878]">Permanently delete this repository and all its indexed data. This action cannot be undone.</p>
        </div>
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="bg-[#d32f2f] text-white font-mono text-xs font-bold px-4 py-2 border border-[#d32f2f] hover:bg-[#b71c1c] transition-colors disabled:opacity-50"
          >
            {deleting ? 'DELETING...' : 'DELETE REPOSITORY'}
          </button>
        </div>
      </div>
    </div>
  );
};
