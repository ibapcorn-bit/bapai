import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { AccentId, Conversation, RoleId } from '../types';
import { ACCENT_PALETTES, ASSISTANT_ROLES, getRoleById } from '../data/roles';

interface RoleSelectorProps {
  selectedRole: RoleId;
  accent: AccentId;
  onSelect: (roleId: RoleId) => void;
  align?: 'left' | 'right';
  fullWidth?: boolean;
}

export function RoleSelector({
  selectedRole,
  accent,
  onSelect,
  align = 'right',
  fullWidth = false,
}: RoleSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const current = getRoleById(selectedRole);
  const palette = ACCENT_PALETTES[accent];

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  return (
    <div ref={containerRef} className={`relative ${fullWidth ? 'w-full' : ''}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={`Role: ${current.name}`}
        className={`${fullWidth ? 'w-full justify-between' : ''} inline-flex items-center gap-1.5 px-2 py-1.5 sm:py-1 border border-white/[0.14] bg-[#040507] hover:border-white/30 text-[11px] font-mono text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
      >
        <span className="text-slate-500 hidden xl:inline">Role</span>
        <span className="text-slate-600 hidden xl:inline">/</span>
        <span className="text-slate-200">{current.name.split(' ')[1] || current.name}</span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>

      {open && (
        <div
          className={`fixed inset-x-3 top-12 sm:absolute sm:inset-x-auto sm:top-auto ${
            align === 'left' ? 'sm:left-0' : 'sm:right-0'
          } sm:mt-1 sm:w-72 border border-white/15 bg-[#040507] shadow-2xl z-50 overflow-hidden`}
        >
          <div className="px-3 py-2 border-b border-white/10 font-mono text-[10.5px] text-slate-400 flex items-center justify-between">
            <span>Operator Persona</span>
            <span>System Prompt</span>
          </div>
          <div className="max-h-[70dvh] sm:max-h-96 overflow-y-auto p-1.5 space-y-1">
            {ASSISTANT_ROLES.map((role) => {
              const active = role.id === selectedRole;
              return (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => {
                    onSelect(role.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-start justify-between gap-2 px-2.5 py-2.5 sm:py-1.5 text-left transition-colors cursor-pointer ${
                    active ? 'bg-white/[0.08] text-white' : 'text-slate-300 hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-medium">{role.name}</div>
                    <div className="text-[11px] text-slate-500 leading-snug mt-0.5">
                      {role.subtitle}
                    </div>
                  </div>
                  {active && (
                    <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: palette.hex }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface ThreadSelectorProps {
  conversations: Conversation[];
  activeId: string;
  accent: AccentId;
  onSelect: (id: string) => void;
  onNewThread: () => void;
  onDeleteThread: (id: string) => void;
}

export function ThreadSelector({
  conversations,
  activeId,
  accent,
  onSelect,
  onNewThread,
  onDeleteThread,
}: ThreadSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const palette = ACCENT_PALETTES[accent];

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Manage chat sessions"
        className="inline-flex items-center gap-1.5 px-2 py-1.5 sm:py-1 border border-white/[0.14] bg-[#040507] hover:border-white/30 text-[11px] font-mono text-slate-300 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <MessageSquare className="w-3 h-3" style={{ color: palette.hex }} />
        <span className="tabular-nums">{conversations.length}</span>
        <ChevronDown className="w-3 h-3 text-slate-400" />
      </button>

      {open && (
        <div className="fixed inset-x-3 top-12 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-1 sm:w-72 border border-white/15 bg-[#040507] shadow-2xl z-50 overflow-hidden">
          <div className="px-3 py-2 border-b border-white/10 font-mono text-[10.5px] text-slate-400 flex items-center justify-between">
            <span>Saved Threads</span>
            <button
              type="button"
              onClick={() => {
                onNewThread();
                setOpen(false);
              }}
              className="inline-flex items-center gap-1 text-white hover:underline cursor-pointer py-0.5 px-1"
              style={{ color: palette.hex }}
            >
              <Plus className="w-3 h-3" />
              <span>New</span>
            </button>
          </div>

          <div className="max-h-[65dvh] sm:max-h-72 overflow-y-auto p-1.5 space-y-1">
            {conversations.map((conv) => {
              const active = conv.id === activeId;
              return (
                <div
                  key={conv.id}
                  className={`flex items-center justify-between gap-1 px-2 py-2 sm:py-1.5 transition-colors ${
                    active ? 'bg-white/[0.08] text-white' : 'text-slate-300 hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(conv.id);
                      setOpen(false);
                    }}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="font-mono text-[11px] truncate">{conv.title}</div>
                    <div className="font-mono text-[9.5px] text-slate-500 tabular-nums">
                      {conv.messages.length} msg{conv.messages.length === 1 ? '' : 's'} · {conv.model}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteThread(conv.id);
                    }}
                    aria-label={`Delete ${conv.title}`}
                    className="p-2 sm:p-1 text-slate-500 hover:text-rose-400 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
