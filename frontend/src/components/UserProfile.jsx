// frontend/src/components/UserProfile.jsx
import React, { useState } from "react";

export default function UserProfile({ user }) {
  const [isOpen, setIsOpen] = useState(false);

  if (!user) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 hover:bg-slate-900/80 transition-all focus:outline-none"
      >
        <div className="h-8 w-8 rounded-full bg-cyan-600 flex items-center justify-center text-slate-100 font-bold text-sm shadow-md shadow-cyan-600/30">
          {user.name ? user.name.charAt(0).toUpperCase() : "U"}
        </div>
        <div className="text-left hidden sm:block">
          <p className="text-sm font-semibold text-slate-200">{user.name}</p>
          <p className="text-xs text-slate-500 font-mono">{user.user_id}</p>
        </div>
        <span className="text-slate-400 text-xs transition-transform duration-200">
          {isOpen ? "▲" : "▼"}
        </span>
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-2 w-72 bg-slate-900 border border-slate-800 rounded-xl p-5 shadow-2xl z-30 space-y-4 font-sans animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="border-b border-slate-800 pb-3">
              <h4 className="font-bold text-slate-200 text-base">{user.name}</h4>
              <p className="text-xs text-slate-500 font-mono">{user.user_id}</p>
            </div>
            
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-550 uppercase font-semibold tracking-wider font-mono">Age</p>
                <p className="text-slate-300 font-mono mt-0.5">{user.age} yrs</p>
              </div>
              <div>
                <p className="text-slate-550 uppercase font-semibold tracking-wider font-mono">Sex</p>
                <p className="text-slate-300 mt-0.5">{user.sex}</p>
              </div>
              <div>
                <p className="text-slate-550 uppercase font-semibold tracking-wider font-mono">Weight</p>
                <p className="text-slate-300 font-mono mt-0.5">{user.weight} kg</p>
              </div>
              <div>
                <p className="text-slate-550 uppercase font-semibold tracking-wider font-mono">Height</p>
                <p className="text-slate-300 font-mono mt-0.5">{user.height} cm</p>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 space-y-2 text-xs">
              <div>
                <p className="text-slate-550 uppercase font-semibold tracking-wider font-mono">Gyno Contact</p>
                <p className="text-slate-300 mt-0.5">{user.gyno_contact || "Not specified"}</p>
              </div>
              <div>
                <p className="text-slate-550 uppercase font-semibold tracking-wider font-mono">Alt Number</p>
                <p className="text-slate-300 mt-0.5">{user.alternative_number}</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
