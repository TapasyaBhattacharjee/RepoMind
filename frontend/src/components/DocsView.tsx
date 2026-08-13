import React from 'react';

export const DocsView: React.FC = () => {
  return (
    <div className="flex-1 p-6 max-w-[900px] mx-auto flex flex-col gap-6 text-[#1a1c1b] h-[calc(100vh-40px)] overflow-y-auto">
      <div className="border-b border-[#c4c7c7] pb-4">
        <h1 className="font-sans text-2xl font-bold text-black">RepoMind Documentation</h1>
        <p className="font-mono text-xs text-[#747878] mt-1">Guide to indexing, semantic search, and change impact analysis</p>
      </div>

      <div className="space-y-6 font-sans text-sm text-[#444748] leading-relaxed">
        <section className="bg-white border border-[#c4c7c7] p-5">
          <h2 className="font-mono text-sm font-bold text-black mb-2 flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px] text-[#537aff]">account_tree</span>
            1. Architecture Mapping &amp; Indexing
          </h2>
          <p>
            RepoMind automatically builds an Abstract Syntax Tree (AST) of your repository. It extracts classes, functions, and interface declarations, mapping explicit callers across files to present visual dependency propagation trees.
          </p>
        </section>

        <section className="bg-white border border-[#c4c7c7] p-5">
          <h2 className="font-mono text-sm font-bold text-black mb-2 flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px] text-[#537aff]">chat</span>
            2. Natural Language Semantic Queries
          </h2>
          <p>
            You can ask RepoMind questions in plain English, such as <em>"What happens when a user places an order?"</em> or <em>"Where is authentication implemented?"</em>. Powered by server-side Gemini 3.6 Flash, RepoMind synthesizes step-by-step execution flows tied directly to relevant source code lines.
          </p>
        </section>

        <section className="bg-white border border-[#c4c7c7] p-5">
          <h2 className="font-mono text-sm font-bold text-black mb-2 flex items-center gap-2">
            <span className="material-symbols-outlined text-[16px] text-[#537aff]">alt_route</span>
            3. Change Impact Evaluation
          </h2>
          <p>
            Before modifying a critical function or class (like <code>PaymentService.processPayment()</code>), run an Impact Analysis. RepoMind computes direct call locations, transitive dependents, and flags any public HTTP endpoint exposed to external clients.
          </p>
        </section>
      </div>
    </div>
  );
};
