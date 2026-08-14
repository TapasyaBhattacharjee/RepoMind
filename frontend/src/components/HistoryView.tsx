import React, { useEffect, useState } from 'react';
import { Workspace } from '../types';
import { apiFetch } from '../api';

interface HistoryViewProps {
  workspace: Workspace;
}

interface LogEntry {
  id: string;
  action: string;
  status: string;
  details: string | null;
  created_at: string;
  type: 'activity' | 'query';
}

export const HistoryView: React.FC<HistoryViewProps> = ({ workspace }) => {
  const [historyLogs, setHistoryLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHistory = async () => {
      setLoading(true);
      try {
        const [activityRes, queriesRes] = await Promise.all([
          apiFetch(`/api/repositories/${workspace.id}/history/activity?limit=50`),
          apiFetch(`/api/repositories/${workspace.id}/history/queries?limit=50`)
        ]);

        if (!activityRes.ok || !queriesRes.ok) {
          throw new Error('Failed to fetch history');
        }

        const activityData = await activityRes.json();
        const queriesData = await queriesRes.json();

        const formattedActivities: LogEntry[] = (activityData.items || []).map((item: any) => ({
          ...item,
          type: 'activity'
        }));

        const formattedQueries: LogEntry[] = (queriesData.items || []).map((item: any) => ({
          id: item.id,
          action: `Query: ${item.query_type}`,
          status: item.status,
          details: item.query_text,
          created_at: item.created_at,
          type: 'query'
        }));

        const combined = [...formattedActivities, ...formattedQueries].sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        setHistoryLogs(combined);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [workspace.id]);

  return (
    <div className="flex-1 p-4 max-w-[1400px] mx-auto flex flex-col gap-4 text-[#1a1c1b] h-[calc(100vh-40px)]">
      <div className="border-b border-[#c4c7c7] pb-3 shrink-0">
        <h1 className="font-sans text-xl font-bold text-black">{workspace.name} Scan & Query History</h1>
        <p className="font-mono text-xs text-[#747878]">Audit trail of repository indexes and AI analyses</p>
      </div>

      <div className="flex-1 border border-[#c4c7c7] bg-white overflow-y-auto">
        {loading ? (
          <div className="p-4 font-mono text-sm text-[#747878]">Loading history...</div>
        ) : error ? (
          <div className="p-4 font-mono text-sm text-red-600">Error: {error}</div>
        ) : historyLogs.length === 0 ? (
          <div className="p-4 font-mono text-sm text-[#747878]">No history logs found.</div>
        ) : (
          <div className="divide-y divide-[#c4c7c7]">
            {historyLogs.map((log) => (
              <div key={log.id} className="p-4 hover:bg-[#f4f3f1] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-bold text-black">{log.action}</span>
                    <span className="font-mono text-[9px] bg-[#dce1ff] text-[#001551] font-bold px-1.5 py-0.5 rounded uppercase">
                      {log.status}
                    </span>
                  </div>
                  {log.details && <div className="font-mono text-xs text-[#444748]">{log.details}</div>}
                </div>
                <span className="font-mono text-xs text-[#747878] shrink-0">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
