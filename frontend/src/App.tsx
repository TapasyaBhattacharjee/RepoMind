import React, { useState, useEffect } from 'react';
import { NavTab, Workspace } from './types';
import { apiFetch } from './api';
import { WORKSPACES } from './data';
import { Navbar } from './components/Navbar';
import { Sidebar } from './components/Sidebar';
import { LandingView } from './components/LandingView';
import { OverviewView } from './components/OverviewView';
import { AskView } from './components/AskView';
import { ImpactView } from './components/ImpactView';
import { ArchitectureView } from './components/ArchitectureView';
import { FilesView } from './components/FilesView';
import { SymbolsView } from './components/SymbolsView';
import { DependenciesView } from './components/DependenciesView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { DocsView } from './components/DocsView';
import { ConnectRepoModal } from './components/ConnectRepoModal';
import { CommandPalette } from './components/CommandPalette';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('landing');
  const [workspaces, setWorkspaces] = useState<Workspace[]>(WORKSPACES);
  const [selectedWorkspace, setSelectedWorkspace] = useState<Workspace>(WORKSPACES[0]);
  const [initialAskQuery, setInitialAskQuery] = useState<string>('');
  const [initialImpactSymbol, setInitialImpactSymbol] = useState<string>('');
  const [initialFilePath, setInitialFilePath] = useState<string>('');
  
  useEffect(() => {
    apiFetch('/api/repositories')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          const mappedWorkspaces = data.map((repo: any) => {
            const stats = repo.statistics || {};
            return {
              id: repo.id,
              name: repo.name,
              branch: repo.default_branch || 'main',
              filesCount: stats.files_count || 0,
              classesCount: stats.classes_count || 0,
              functionsCount: stats.functions_count || 0,
              languages: stats.languages?.length ? stats.languages : ['Python'],
              testsCount: stats.tests_count || 0,
              modulesCount: stats.modules_count || 0,
              coverage: stats.coverage || 85,
              complexity: stats.avg_complexity ? `Avg ${stats.avg_complexity.toFixed(1)}` : 'Avg 3.0',
              maxDependencyDepth: stats.max_dependency_depth || 2,
              status: repo.status
            };
          });
          setWorkspaces(mappedWorkspaces);
          setSelectedWorkspace(mappedWorkspaces[0]);
        }
      })
      .catch(err => console.error("Failed to fetch repositories:", err));
  }, []);
  
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState<boolean>(false);
  const [isConnectModalOpen, setIsConnectModalOpen] = useState<boolean>(false);

  const handleRunPresetQuery = (query: string) => {
    setInitialAskQuery(query);
    setCurrentTab('ask');
  };

  const handleAddWorkspace = (newWs: Workspace) => {
    setWorkspaces((prev) => [newWs, ...prev]);
    setSelectedWorkspace(newWs);
    setCurrentTab('overview');
  };

  const handleUpdateWorkspace = (updated: Partial<Workspace>) => {
    const newWs = { ...selectedWorkspace, ...updated };
    setSelectedWorkspace(newWs);
    setWorkspaces((prev) => prev.map((w) => (w.id === newWs.id ? newWs : w)));
  };

  const handleDeleteWorkspace = (id: string) => {
    setWorkspaces((prev) => {
      const updated = prev.filter((w) => w.id !== id);
      if (selectedWorkspace.id === id) {
        if (updated.length > 0) {
          setSelectedWorkspace(updated[0]);
          setCurrentTab('overview');
        } else {
          setCurrentTab('landing');
        }
      }
      return updated;
    });
  };

  const isLanding = currentTab === 'landing';

  return (
    <div className="min-h-screen bg-[#faf9f7] text-[#1a1c1b] flex flex-col font-sans selection:bg-[#b6c4ff] selection:text-[#001551]">
      {/* Top Navbar */}
      <Navbar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        selectedWorkspace={selectedWorkspace}
        onSelectWorkspace={setSelectedWorkspace}
        workspaces={workspaces}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onConnectRepo={() => setIsConnectModalOpen(true)}
      />

      {/* Main Container */}
      {isLanding ? (
        <LandingView
          onExploreDemo={() => setCurrentTab('overview')}
          onConnectRepo={() => setIsConnectModalOpen(true)}
          onRunPresetQuery={handleRunPresetQuery}
          onSelectTab={setCurrentTab}
        />
      ) : (
        <div className="flex pt-[40px] min-h-[calc(100vh-40px)]">
          {/* Left Navigation Sidebar */}
          <Sidebar
            currentTab={currentTab}
            onSelectTab={setCurrentTab}
            selectedWorkspace={selectedWorkspace}
          />

          {/* View Content Area */}
          <main className="flex-1 ml-[240px] flex flex-col overflow-y-auto">
            {currentTab === 'overview' && (
              <OverviewView
                key={selectedWorkspace.id}
                workspace={selectedWorkspace}
                onSelectTab={setCurrentTab}
                onSelectSymbol={(sym) => {
                  setInitialAskQuery(`Which services call ${sym}?`);
                  setCurrentTab('ask');
                }}
                onUpdateWorkspace={handleUpdateWorkspace}
              />
            )}

            {currentTab === 'ask' && (
              <AskView
                key={selectedWorkspace.id}
                workspace={selectedWorkspace}
                initialQuery={initialAskQuery}
              />
            )}

            {currentTab === 'impact' && (
              <ImpactView
                key={selectedWorkspace.id}
                workspace={selectedWorkspace}
                initialSymbol={initialImpactSymbol}
                onSelectFile={(filePath) => {
                  setInitialFilePath(filePath);
                  setCurrentTab('files');
                }}
              />
            )}

            {currentTab === 'architecture' && (
              <ArchitectureView
                key={selectedWorkspace.id}
                workspace={selectedWorkspace}
                onSelectSymbol={(sym) => {
                  setInitialAskQuery(`What is the role of ${sym}?`);
                  setCurrentTab('ask');
                }}
              />
            )}

            {currentTab === 'files' && (
              <FilesView key={selectedWorkspace.id} workspace={selectedWorkspace} initialFilePath={initialFilePath} />
            )}

            {currentTab === 'symbols' && (
              <SymbolsView
                key={selectedWorkspace.id}
                workspace={selectedWorkspace}
                onSelectSymbol={(sym) => {
                  setInitialImpactSymbol(sym);
                  setCurrentTab('impact');
                }}
              />
            )}

            {currentTab === 'dependencies' && (
              <DependenciesView key={selectedWorkspace.id} workspace={selectedWorkspace} />
            )}

            {currentTab === 'history' && (
              <HistoryView key={selectedWorkspace.id} workspace={selectedWorkspace} />
            )}

            {currentTab === 'settings' && (
              <SettingsView
                key={selectedWorkspace.id}
                workspace={selectedWorkspace}
                onUpdateWorkspace={handleUpdateWorkspace}
                onDeleteWorkspace={handleDeleteWorkspace}
              />
            )}

            {currentTab === 'docs' && (
              <DocsView />
            )}
          </main>
        </div>
      )}

      {/* Modals */}
      <ConnectRepoModal
        isOpen={isConnectModalOpen}
        onClose={() => setIsConnectModalOpen(false)}
        onAddWorkspace={handleAddWorkspace}
      />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSelectTab={setCurrentTab}
        onRunQuery={handleRunPresetQuery}
      />
    </div>
  );
}
