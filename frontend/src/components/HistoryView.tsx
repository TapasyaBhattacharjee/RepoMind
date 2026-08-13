import React from 'react';
import { Workspace } from '../types';

interface HistoryViewProps {
  workspace: Workspace;
}

export const HistoryView: React.FC<HistoryViewProps> = ({ workspace }) => {
  const historyLogs = [
    { id: '1', date: 'Just now', action: 'Full Workspace Indexing Completed', status: 'SUCCESS', details: '1,284 files parsed, 8,901 symbols linked.' },
    { id: '2', date: '10 minutes ago', action: 'Semantic Query Analysis', status: 'COMPLETED', details: '"What happens when a user places an order?"' },
    { id: '3', date: '2 hours ago', action: 'Git Commit Pull & Incremental AST Refresh', status: 'SUCCESS', details: 'Commit #f4a21e updated OrderService.' },
    { id: '4', date: '1 day ago', action: 'Change Impact Evaluation', status: 'COMPLETED', details: 'PaymentService.processPayment() evaluated.' },
  ];

  return (
    <div className="flex-1 p-4 max-w-[1400px] mx-auto flex flex-col gap-4 text-[#1a1c1b] h-[calc(100vh-40px)]">
      <div className="border-b border-[#c4c7c7] pb-3 shrink-0">
        <h1 className="font-sans text-xl font-bold text-black">{workspace.name} Scan & Query History</h1>
        <p className="font-mono text-xs text-[#747878]">Audit trail of repository indexes and AI analyses</p>
      </div>

      <div className="flex-1 border border-[#c4c7c7] bg-white overflow-y-auto">
        <div className="divide-y divide-[#c4c7c7]">
          {historyLogs.map((log) => (
            <div key={log.id} className="p-4 hover:bg-[#f4f3f1] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-black">{log.action}</span>
                  <span className="font-mono text-[9px] bg-[#dce1ff] text-[#001551] font-bold px-1.5 py-0.5 rounded">
                    {log.status}
                  </span>
                </div>
                <div className="font-mono text-xs text-[#444748]">{log.details}</div>
              </div>
              <span className="font-mono text-xs text-[#747878] shrink-0">{log.date}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
