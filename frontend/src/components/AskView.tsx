import React, { useState } from 'react';
import { SemanticQueryResult, Workspace } from '../types';
import { MOCK_QUERY_PRESETS } from '../data';
import { apiFetch } from '../api';

interface AskViewProps {
  workspace: Workspace;
  initialQuery?: string;
}

export const AskView: React.FC<AskViewProps> = ({ workspace, initialQuery }) => {
  const [queryInput, setQueryInput] = useState<string>(
    initialQuery || "What happens when a user places an order?"
  );
  const [currentResult, setCurrentResult] = useState<SemanticQueryResult>(
    MOCK_QUERY_PRESETS[initialQuery || "What happens when a user places an order?"] ||
      MOCK_QUERY_PRESETS["What happens when a user places an order?"]
  );
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [activeTabFile, setActiveTabFile] = useState<string>("order_service.ts");
  const [copied, setCopied] = useState<boolean>(false);

  const presets = [
    "What happens when a user places an order?",
    "Where is authentication implemented?",
    "Which services depend on PaymentService?",
  ];

  const handleRunQuery = async (queryToRun: string) => {
    setQueryInput(queryToRun);
    setIsAnalyzing(true);

    // Check if preset exists for instant response
    if (MOCK_QUERY_PRESETS[queryToRun]) {
      setTimeout(() => {
        setCurrentResult(MOCK_QUERY_PRESETS[queryToRun]);
        setIsAnalyzing(false);
      }, 400);
      return;
    }

    // Call server Gemini endpoint via FastAPI backend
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
        setCurrentResult({
          timeMs: data.time_ms || 1100,
          query: queryToRun,
          summary: data.answer,
          steps: [], // Real backend returns markdown answer, not steps
          references: data.citations?.map((c: any) => ({
            file: c.file_path,
            lines: `Lines ${c.start_line || 1}-${c.end_line || 'EOF'}`
          })) || [],
          callers: [],
          usedTypes: [],
          activeFileCode: undefined, // Requires separate fetch to load the actual code
        });
      } else {
        setCurrentResult(MOCK_QUERY_PRESETS["What happens when a user places an order?"]);
      }
    } catch (e) {
      console.error(e);
      setCurrentResult(MOCK_QUERY_PRESETS["What happens when a user places an order?"]);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyCode = () => {
    if (!currentResult.activeFileCode) return;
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
              onClick={() => handleRunQuery(p)}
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
              ~{(currentResult.timeMs / 1000).toFixed(1)}s
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {/* Answer Summary */}
            <div className="font-sans text-xs text-[#1a1c1b] leading-relaxed">
              <p className="mb-3 text-[#444748]">{currentResult.summary}</p>

              <ol className="list-none space-y-3 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[1px] before:bg-[#c4c7c7]">
                {currentResult.steps.map((step) => (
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
                {currentResult.references.map((ref, idx) => (
                  <button
                    key={idx}
                    onClick={() => setActiveTabFile(ref.file.split('/').pop() || ref.file)}
                    className="flex flex-col text-left p-2 bg-white border border-[#c4c7c7] hover:border-[#537aff] transition-colors rounded-sm relative overflow-hidden group"
                  >
                    <div className="absolute left-0 top-0 bottom-0 w-[2px] bg-[#537aff]"></div>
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
          {/* Editor Tabs */}
          <div className="flex items-center border-b border-[#c4c7c7] bg-[#f4f3f1] shrink-0 h-[36px]">
            <div className="px-3 h-full flex items-center gap-2 bg-white border-r border-[#c4c7c7] relative font-mono text-xs">
              <div className="absolute top-0 left-0 w-full h-[2px] bg-[#537aff]"></div>
              <span className="material-symbols-outlined text-[14px] text-[#537aff]">
                data_object
              </span>
              <span className="text-black font-bold">{activeTabFile}</span>
            </div>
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
              {currentResult.activeFileCode?.codeLines.map((line) => (
                <div key={line.num} className={line.highlight ? "text-black font-bold" : ""}>
                  {line.num}
                </div>
              ))}
            </div>

            {/* Source Code */}
            <pre className="flex-1 py-3 px-3 overflow-x-auto text-[#1a1c1b] m-0 tab-size-4">
              {currentResult.activeFileCode?.codeLines.map((line) => (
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
                  Called By ({currentResult.callers.length})
                </h4>
              </div>
              <ul className="space-y-1">
                {currentResult.callers.map((caller, i) => (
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
                {currentResult.usedTypes.map((t) => (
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
