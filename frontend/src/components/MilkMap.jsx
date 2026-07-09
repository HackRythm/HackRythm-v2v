// frontend/src/components/MilkMap.jsx
import React, { useState } from "react";
import { postMilkMapQuery } from "../utils/api";

export default function MilkMap() {
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState(null);
  const [groundedPrompt, setGroundedPrompt] = useState(null);
  const [sourceCitations, setSourceCitations] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!query.trim()) {
      setError("Enter a compound or medication name to look up.");
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      const payload = await postMilkMapQuery(query.trim());
      setGroundedPrompt(payload.grounded_prompt_payload ?? null);
      setSourceCitations(payload.source_citations ?? null);
    } catch (err) {
      setError(err.message);
      setGroundedPrompt(null);
      setSourceCitations(null);
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <div className="max-w-3xl">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
        <h2 className="text-slate-100 font-semibold text-lg mb-1">
          MilkMap Drug &amp; Compound Checker
        </h2>
        <p className="text-sm text-slate-500 mb-4">
          Citation-anchored lactation safety lookup, grounded against a
          retrieval-backed reference index.
        </p>

        <form onSubmit={handleSubmit} className="flex gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. ibuprofen, sertraline, caffeine…"
            className="flex-1 bg-slate-800 border border-slate-700 text-slate-100 rounded-lg px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <button
            type="submit"
            disabled={isSearching}
            className="bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 disabled:text-slate-400 text-white font-medium rounded-lg px-5 py-2.5 transition-colors"
          >
            {isSearching ? "Searching…" : "Look Up"}
          </button>
        </form>

        {error && <p className="text-amber-400 text-xs mt-3">{error}</p>}
      </div>

      {groundedPrompt && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 mb-6">
          <h3 className="text-slate-200 font-semibold mb-3 text-sm uppercase tracking-wide">
            Grounded System Prompt
          </h3>
          <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 text-cyan-200 text-sm overflow-x-auto whitespace-pre-wrap">
            {groundedPrompt}
          </pre>
        </div>
      )}

      {sourceCitations && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h3 className="text-slate-200 font-semibold mb-3 text-sm uppercase tracking-wide">
            Source Citations
          </h3>
          <pre className="bg-slate-950 border border-slate-800 rounded-lg p-4 text-slate-300 text-xs overflow-x-auto">
            {JSON.stringify(sourceCitations, null, 2)}
          </pre>
        </div>
      )}

      {!groundedPrompt && !sourceCitations && !error && (
        <p className="text-slate-500 text-sm">
          Results, including the grounded prompt and source citations, will
          appear here after a lookup.
        </p>
      )}
    </div>
  );
}
