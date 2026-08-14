import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { SemanticQueryResult, Workspace } from '../types';
import { apiFetch } from '../api';

interface AskViewProps {
  workspace: Workspace;
  initialQuery?: string;
}

export const AskView: React.FC<AskViewProps> = ({ workspace, initialQuery }) => {
  const [queryInput, setQueryInput] = useState<string>(initialQuery || "");
  const [currentResult, setCurrentResult] = useState<SemanticQueryResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [activeTabFile, setActiveTabFile] = useState<string>("");
  const [copied, setCopied] = useState<boolean>(false);

  const presets = [
    `Explain the architecture of ${workspace.name}`,
    `Where are the main entry points for this ${workspace.languages[0] || 'code'} app?`,
    "What dependencies does this project use?",
  ];

  // When activeTabFile changes, fetch the file code if we have a currentResult
  useEffect(() => {
    if (!activeTabFile || !currentResult) return;
    
    if (currentResult.activeFileCode && currentResult.activeFileCode.filePath === activeTabFile) return;

    const fetchCode = async () => {
      try {
        const res = await apiFetch(`/api/repositories/${workspace.id}/files/content?path=${encodeURIComponent(activeTabFile)}`);
        if (res.ok) {
          const data = await res.json();
          const lines = data.content.split('\n');
          const citation = currentResult.references.find(r => r.file === activeTabFile);
          let highlightStart = -1;
          let highlightEnd = -1;
          
          if (citation) {
             const match = citation.lines.match(/Lines (\d+)-(\d+|EOF)/);
             if (match) {
               highlightStart = parseInt(match[1], 10);
               highlightEnd = match[2] === 'EOF' ? lines.length : parseInt(match[2], 10);
             }
          }

          setCurrentResult(prev => {
            if (!prev) return prev;
            return {
              ...prev,
              activeFileCode: {
                filename: activeTabFile,
                startLine: 1,
                codeLines: lines.map((text: string, i: number) => {
                  const num = i + 1;
                  return {
                    num,
                    text,
                    highlight: highlightStart !== -1 && num >= highlightStart && num <= highlightEnd
                  };
                })
              }
            };
          });
        }
      } catch (e) {
        console.error("Failed to load file content", e);
      }
    };
    fetchCode();
  }, [activeTabFile, workspace.id]);

  // initialQuery is only used to populate the input initially.
  // We no longer auto-execute it so the user can edit before querying.

  const handleRunQuery = async (queryToRun: string) => {
    setQueryInput(queryToRun);
    setIsAnalyzing(true);
    setCurrentResult(null);
    setActiveTabFile("");

    try {
      const response = await apiFetch(`/api/repositories/${workspace.id}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: queryToRun,
          history: []
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const result: SemanticQueryResult = {
          timeMs: data.time_ms || 1100,
          query: queryToRun,
          summary: data.answer,
          steps: [],
          references: data.citations?.map((c: any) => ({
            file: c.file_path,
            lines: `Lines ${c.start_line || 1}-${c.end_line || 'EOF'}`
          })) || [],
          callers: [],
          usedTypes: [],
          activeFileCode: undefined,
        };
        setCurrentResult(result);
        if (result.references.length > 0) {
           setActiveTabFile(result.references[0].file);
        }
      } else {
        const err = await response.json();
        setCurrentResult({
          timeMs: 0, query: queryToRun, summary: `Error: ${err.detail || 'Request failed'}`,
          steps: [], references: [], callers: [], usedTypes: []
        });
      }
    } catch (e: any) {
      console.error(e);
      setCurrentResult({
        timeMs: 0, query: queryToRun, summary: `Error: ${e.message}`,
        steps: [], references: [], callers: [], usedTypes: []
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyCode = () => {
    if (!currentResult?.activeFileCode) return;
    const codeText = currentResult.activeFileCode.codeLines
      .map((l) => l.text)
      .join('\n');
    navigator.clipboard.writeText(codeText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex-1 flex flex-col h-[calc(100vh-40px)] bg-[#faf9f7] text-[#1a1c1b]">
      {/* Command/Search Console Header */}
      <header className="border-b border-[#c4c7c7] bg-white p-3 flex flex-col gap-2 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (queryInput.trim()) handleRunQuery(queryInput.trim());
          }}
          className="flex-1 flex items-center bg-white border border-[#c4c7c7] rounded focus-within:border-[#537aff] focus-within:ring-1 focus-within:ring-[#537aff] transition-all"
        >
          <div className="pl-3 pr-2 flex items-center justify-center text-[#747878]">
            <span className="material-symbols-outlined text-[20px]">
              {isAnalyzing ? "sync" : "search"}
            </span>
          </div>
          <input
            type="text"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder="Ask anything about this repository (e.g. Where is auth implemented?)..."
            className="flex-1 bg-transparent border-none py-2 px-1 font-mono text-xs text-[#1a1c1b] placeholder:text-[#747878] focus:outline-none focus:ring-0"
            spellCheck={false}
          />
          <div className="pr-3 pl-1 flex items-center gap-1.5">
            <span className="font-mono text-[10px] text-[#747878] border border-[#c4c7c7] rounded-sm px-1.5 bg-[#f4f3f1]">
              ⌘
            </span>
            <span className="font-mono text-[10px] text-[#747878] border border-[#c4c7c7] rounded-sm px-1.5 bg-[#f4f3f1]">
              ↵
            </span>
            <button
              type="submit"
              disabled={isAnalyzing}
              className="bg-black text-white font-mono text-[10px] px-2.5 py-1 hover:bg-[#2f3130] transition-colors ml-1"
            >
              QUERY
            </button>
          </div>
        </form>

        {/* Preset Query Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          <span className="font-mono text-[10px] text-[#747878] shrink-0">Presets:</span>
          {presets.map((p) => (
            <button
              key={p}
              onClick={() => setQueryInput(p)}
              className={`font-mono text-[10px] px-2 py-0.5 border rounded-sm shrink-0 transition-colors ${
                queryInput === p
                  ? "bg-[#537aff] text-white border-[#537aff]"
                  : "bg-[#f4f3f1] text-[#444748] border-[#c4c7c7] hover:border-black"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </header>

      {/* Dense 3-Pane Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Pane 1: Explanation & References */}
        <section className="w-[32%] min-w-[300px] border-r border-[#c4c7c7] bg-[#f4f3f1] flex flex-col">
          <div className="p-3 border-b border-[#c4c7c7] bg-[#efeeec] flex items-center justify-between shrink-0 font-mono text-xs">
            <h2 className="font-bold text-[#1a1c1b] flex items-center gap-1.5 uppercase tracking-wider text-[11px]">
              <span className="material-symbols-outlined text-[16px]">psychology</span>
              Analysis
            </h2>
            <span className="text-[#444748] text-[10px]">
              ~{((currentResult?.timeMs || 0) / 1000).toFixed(1)}s
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Answer Summary */}
            <div className="font-sans text-xs text-[#1a1c1b] leading-relaxed">
              {isAnalyzing && !currentResult ? (
                <div className="flex items-center gap-2 mb-3 text-[#537aff] font-mono text-[10px] uppercase tracking-wider font-bold">
                  <span className="material-symbols-outlined text-[14px] animate-spin">sync</span>
                  Analyzing codebase...
                </div>
              ) : (
                <div className="mb-3 text-[#444748] prose prose-sm prose-neutral max-w-none prose-p:leading-relaxed prose-pre:bg-[#efeeec] prose-pre:text-black">
                  {currentResult ? (
                    <ReactMarkdown>{currentResult.summary}</ReactMarkdown>
                  ) : (
                    <p>No response yet.</p>
                  )}
                </div>
              )}

              <ol className="list-none space-y-3 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[1px] before:bg-[#c4c7c7]">
                {currentResult?.steps.map((step) => (
                  <li key={step.num} className="relative pl-6">
                    <span className="absolute left-0 top-[2px] w-5 h-5 bg-white border border-[#c4c7c7] rounded-full flex items-center justify-center font-mono text-[10px] font-bold text-black z-10">
                      {step.num}
                    </span>
                    <strong className="text-black block font-sans text-xs mb-0.5 font-bold">
                      {step.title}
                    </strong>
                    <span className="text-[#444748] text-[11px] leading-normal">
                      {step.description}
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {/* Referenced Context */}
            <div className="border-t border-[#c4c7c7] pt-3">
              <h3 className="font-mono text-[10px] font-bold text-[#747878] uppercase tracking-wider mb-2">
                Referenced Context
              </h3>
              <div className="flex flex-col gap-1.5">
                {currentResult?.references.map((ref, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveTabFile(ref.file)}
                    className={`flex flex-col text-left p-2 bg-white border ${activeTabFile === ref.file ? 'border-[#537aff]' : 'border-[#c4c7c7]'} hover:border-[#537aff] transition-colors rounded-sm relative overflow-hidden group`}
                  >
                    {activeTabFile === ref.file && <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-[#537aff]"></div>}
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="material-symbols-outlined text-[14px] text-[#444748]">
                        description
                      </span>
                      <span className="font-mono text-xs text-black font-bold truncate">
                        {ref.file}
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-[#747878] pl-[18px]">
                      {ref.lines}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Pane 2: Code Viewer */}
        <section className="flex-1 flex flex-col bg-white min-w-[380px]">
          <div className="flex items-center border-b border-[#c4c7c7] bg-[#f4f3f1] shrink-0 h-[36px]">
            {activeTabFile && (
              <div className="px-3 h-full flex items-center gap-2 bg-white border-r border-[#c4c7c7] relative font-mono text-xs">
                <div className="absolute top-0 left-0 w-full h-[2px] bg-[#537aff]"></div>
                <span className="material-symbols-outlined text-[14px] text-[#537aff]">
                  data_object
                </span>
                <span className="text-black font-bold">{activeTabFile.split('/').pop()}</span>
              </div>
            )}
            <div className="flex-1"></div>
            <div className="px-3 flex items-center gap-2 border-l border-[#c4c7c7] h-full text-[#444748]">
              <button
                onClick={handleCopyCode}
                className="hover:text-black transition-colors"
                title="Copy code"
              >
                <span className="material-symbols-outlined text-[16px]">
                  {copied ? "check" : "content_copy"}
                </span>
              </button>
            </div>
          </div>

          {/* Code Area */}
          <div className="flex-1 overflow-auto bg-white flex font-mono text-xs leading-[22px]">
            {/* Line Number Gutter */}
            <div className="w-[42px] shrink-0 bg-[#f4f3f1] border-r border-[#c4c7c7] text-right py-3 pr-2 text-[#747878] font-mono text-[10px] select-none">
              {currentResult?.activeFileCode?.codeLines.map((line) => (
                <div key={line.num} className={line.highlight ? "text-black font-bold" : ""}>
                  {line.num}
                </div>
              ))}
            </div>

            {/* Source Code */}
            <pre className="flex-1 py-3 px-3 overflow-x-auto text-[#1a1c1b] m-0 tab-size-4">
              {currentResult?.activeFileCode?.codeLines.map((line) => (
                <div
                  key={line.num}
                  className={line.highlight ? "bg-[#dce1ff]/50 px-1 font-semibold text-black" : ""}
                >
                  {line.text}
                </div>
              ))}
            </pre>
          </div>
        </section>

        {/* Pane 3: Symbol Context */}
        <aside className="w-[240px] shrink-0 border-l border-[#c4c7c7] bg-[#f4f3f1] flex flex-col font-mono text-xs">
          <div className="p-3 border-b border-[#c4c7c7] bg-[#efeeec] shrink-0">
            <h3 className="font-bold text-[#1a1c1b] uppercase tracking-wider text-[11px]">
              Symbol Context
            </h3>
          </div>

          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-4">
            {/* Callers */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <span className="material-symbols-outlined text-[14px] text-[#444748]">
                  call_made
                </span>
                <h4 className="text-[10px] text-[#444748] font-bold uppercase tracking-wider">
                  Called By ({currentResult?.callers.length || 0})
                </h4>
              </div>
              <ul className="space-y-1">
                {currentResult?.callers.map((caller, i) => (
                  <li key={i}>
                    <a
                      href="#"
                      onClick={(e) => e.preventDefault()}
                      className="block p-1.5 hover:bg-white border border-transparent hover:border-[#c4c7c7] rounded-sm transition-colors group"
                    >
                      <div className="font-mono text-xs text-[#537aff] font-bold truncate">
                        {caller.name}
                      </div>
                      <div className="font-mono text-[10px] text-[#747878] truncate">
                        {caller.path}
                      </div>
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            {/* Related Types */}
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <span className="material-symbols-outlined text-[14px] text-[#444748]">
                  data_array
                </span>
                <h4 className="text-[10px] text-[#444748] font-bold uppercase tracking-wider">
                  Used Types
                </h4>
              </div>
              <div className="flex flex-wrap gap-1">
                {currentResult?.usedTypes.map((t) => (
                  <span
                    key={t}
                    className="font-mono text-[10px] bg-white border border-[#c4c7c7] text-[#1a1c1b] px-1.5 py-0.5 rounded-sm"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
