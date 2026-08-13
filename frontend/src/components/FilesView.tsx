import React, { useState } from 'react';
import { Workspace, FileItem } from '../types';
import { MOCK_FILES } from '../data';
import { apiFetch } from '../api';

interface FilesViewProps {
  workspace: Workspace;
  initialFilePath?: string;
}

export const FilesView: React.FC<FilesViewProps> = ({ workspace, initialFilePath }) => {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);
  const [searchFilter, setSearchFilter] = useState<string>('');

  React.useEffect(() => {
    apiFetch(`/api/repositories/${workspace.id}/files`)
      .then(res => res.json())
      .then(data => {
        if (data.items) {
          const fetchedFiles = data.items.map((f: any) => ({
            path: f.path,
            size: f.size_bytes ? `${f.size_bytes} B` : '0 B',
            lines: f.line_count || 0,
            language: f.language || 'text',
            content: 'Select to load content...',
          }));
          setFiles(fetchedFiles);
          if (fetchedFiles.length > 0) {
            handleSelectFile(fetchedFiles[0]);
          }
        }
      })
      .catch(console.error);
  }, [workspace.id]);

  React.useEffect(() => {
    if (initialFilePath && files.length > 0) {
      const match = files.find(f => f.path === initialFilePath);
      if (match) {
        handleSelectFile(match);
        setSearchFilter(initialFilePath);
      }
    }
  }, [initialFilePath, files]);

  const handleSelectFile = (file: FileItem) => {
    setSelectedFile(file);
    apiFetch(`/api/repositories/${workspace.id}/files/content?path=${encodeURIComponent(file.path)}`)
      .then(res => res.json())
      .then(data => {
        setSelectedFile(prev => prev ? { ...prev, content: data.content } : null);
      })
      .catch(console.error);
  };

  const filtered = files.filter((f) => f.path.toLowerCase().includes(searchFilter.toLowerCase()));

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-40px)] bg-[#faf9f7] text-[#1a1c1b]">
      <div className="border-b border-[#c4c7c7] bg-white p-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-[#747878]">folder_open</span>
          <h1 className="font-mono text-sm font-bold text-black">{workspace.name} File Explorer</h1>
        </div>
        <span className="font-mono text-xs text-[#747878]">{files.length} indexed source files</span>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* File Tree */}
        <div className="w-[300px] border-r border-[#c4c7c7] bg-[#f4f3f1] flex flex-col">
          <div className="p-2 border-b border-[#c4c7c7]">
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search files..."
              className="w-full bg-white border border-[#c4c7c7] px-2 py-1 font-mono text-xs focus:outline-none focus:border-[#537aff]"
            />
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-[#c4c7c7]/50 font-mono text-xs">
            {filtered.map((file) => {
              const isSelected = selectedFile?.path === file.path;
              return (
                <div
                  key={file.path}
                  onClick={() => handleSelectFile(file)}
                  className={`p-2.5 cursor-pointer flex items-center justify-between transition-colors ${
                    isSelected ? 'bg-white border-l-2 border-[#537aff] font-bold text-black' : 'hover:bg-white text-[#444748]'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="material-symbols-outlined text-[14px] text-[#747878]">description</span>
                    <span className="truncate">{file.path}</span>
                  </div>
                  <span className="text-[10px] text-[#747878]">{file.size}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* File Content Preview */}
        <div className="flex-1 bg-white flex flex-col overflow-hidden">
          {selectedFile ? (
            <>
              <div className="border-b border-[#c4c7c7] bg-[#f4f3f1] p-2.5 flex items-center justify-between font-mono text-xs">
                <div className="flex items-center gap-2 font-bold text-black">
                  <span>{selectedFile.path}</span>
                  <span className="text-[#747878] text-[10px]">({selectedFile.lines} lines • {selectedFile.language})</span>
                </div>
              </div>
              <div className="flex-1 overflow-auto p-4 bg-white font-mono text-xs leading-[22px]">
                <pre className="text-[#1a1c1b]">{selectedFile.content}</pre>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-[#747878] font-mono text-sm">
              Select a file to view contents
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
