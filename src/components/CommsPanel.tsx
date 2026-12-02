import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Edit3, Hash, Send, Users } from 'lucide-react';
import { PeerInfo, PeerMessage } from '../types';

interface CommsPanelProps {
  room: string;
  clientId: string;
  handle: string;
  peers: PeerInfo[];
  messages: PeerMessage[];
  typingPeers: string[];
  primaryCol: string;
  secondaryCol: string;
  lightTheme: boolean;
  onChangeHandle: (nextHandle: string) => void;
  onSwitchRoom: (nextRoom: string) => void;
}

function formatMsgTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function CommsPanel({
  room,
  clientId,
  handle,
  peers,
  messages,
  typingPeers,
  primaryCol,
  secondaryCol,
  lightTheme,
  onChangeHandle,
  onSwitchRoom,
}: CommsPanelProps) {
  const [editingHandle, setEditingHandle] = useState(false);
  const [handleDraft, setHandleDraft] = useState(handle);
  const [editingRoom, setEditingRoom] = useState(false);
  const [roomDraft, setRoomDraft] = useState(room);
  const [copiedLink, setCopiedLink] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setHandleDraft(handle);
  }, [handle]);

  useEffect(() => {
    setRoomDraft(room);
  }, [room]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, typingPeers.length]);

  const submitHandle = () => {
    const trimmed = handleDraft.trim();
    if (trimmed) onChangeHandle(trimmed);
    setEditingHandle(false);
  };

  const submitRoom = () => {
    const cleaned = roomDraft
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    if (cleaned) onSwitchRoom(cleaned);
    setEditingRoom(false);
  };

  const handleCopyInvite = async () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('room', room);
      await navigator.clipboard.writeText(url.toString());
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col overflow-hidden font-mono">
      {/* Room, Handle & Invite Bar */}
      <div
        className={`px-2.5 sm:px-3 py-1.5 border-b flex flex-wrap items-center justify-between gap-2 text-[10px] shrink-0 ${
          lightTheme
            ? 'border-zinc-300 bg-[#eff1f5] text-zinc-700'
            : 'border-[#161b26] bg-[#080a10] text-[#cfd8e3]'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          {editingRoom ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitRoom();
              }}
              className="inline-flex items-center gap-1"
            >
              <Hash className="w-3 h-3 shrink-0" style={{ color: primaryCol }} />
              <input
                type="text"
                value={roomDraft}
                onChange={(e) => setRoomDraft(e.target.value)}
                onBlur={submitRoom}
                autoFocus
                maxLength={32}
                placeholder="ops-main"
                className={`w-28 px-1.5 py-0.5 border text-[16px] sm:text-[10px] focus:outline-none ${
                  lightTheme
                    ? 'border-zinc-400 bg-white text-zinc-950'
                    : 'border-white/25 bg-[#040508] text-white'
                }`}
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingRoom(true)}
              title="Switch or create room channel"
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 border cursor-pointer transition-colors ${
                lightTheme
                  ? 'border-zinc-300 bg-white text-zinc-900 hover:border-zinc-500'
                  : 'border-[#161b26] bg-[#040508] text-white hover:border-white/25'
              }`}
            >
              <Hash className="w-3 h-3 shrink-0" style={{ color: primaryCol }} />
              <span className="truncate max-w-[110px]">{room}</span>
            </button>
          )}

          {editingHandle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitHandle();
              }}
              className="inline-flex items-center gap-1"
            >
              <input
                type="text"
                value={handleDraft}
                onChange={(e) => setHandleDraft(e.target.value)}
                onBlur={submitHandle}
                autoFocus
                maxLength={24}
                placeholder="Your name"
                className={`w-28 px-1.5 py-0.5 border text-[16px] sm:text-[10px] focus:outline-none ${
                  lightTheme
                    ? 'border-zinc-400 bg-white text-zinc-950'
                    : 'border-white/25 bg-[#040508] text-white'
                }`}
              />
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingHandle(true)}
              title="Change your operator handle"
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 border cursor-pointer transition-colors ${
                lightTheme
                  ? 'border-zinc-300 bg-white text-zinc-700 hover:text-zinc-950'
                  : 'border-[#161b26] bg-[#040508] text-[#cfd8e3] hover:text-white'
              }`}
            >
              <Edit3 className="w-2.5 h-2.5 shrink-0" style={{ color: secondaryCol }} />
              <span className="truncate max-w-[100px]">{handle}</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 tabular-nums text-[#5b6676]">
            <Users className="w-3 h-3" style={{ color: primaryCol }} />
            <span>{peers.length} in room</span>
          </span>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            title="Copy room link to open on another device or tab"
            className={`inline-flex items-center gap-1 px-2 py-0.5 border cursor-pointer transition-colors whitespace-nowrap ${
              lightTheme
                ? 'border-zinc-300 bg-white text-zinc-700 hover:text-zinc-950'
                : 'border-[#161b26] bg-[#040508] text-[#cfd8e3] hover:text-white hover:border-white/25'
            }`}
          >
            {copiedLink ? (
              <>
                <Check className="w-3 h-3 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3 h-3" />
                <span>Invite</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Connected Peers Strip */}
      {peers.length > 0 && (
        <div
          className={`px-2.5 sm:px-3 py-1 border-b flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[9.5px] shrink-0 ${
            lightTheme
              ? 'border-zinc-200 bg-[#f8f9fb] text-zinc-600'
              : 'border-[#161b26] bg-[#040508] text-[#5b6676]'
          }`}
        >
          <span className="shrink-0 uppercase tracking-wider">Peers:</span>
          {peers.map((p) => {
            const isSelf = p.clientId === clientId;
            return (
              <span
                key={p.clientId}
                className={`px-1.5 py-0.5 border whitespace-nowrap shrink-0 ${
                  isSelf
                    ? lightTheme
                      ? 'border-zinc-400 text-zinc-950 bg-zinc-200/70'
                      : 'border-white/25 text-white bg-white/[0.06]'
                    : lightTheme
                      ? 'border-zinc-300 text-zinc-700'
                      : 'border-[#161b26] text-[#cfd8e3]'
                }`}
                style={isSelf ? { borderColor: primaryCol } : undefined}
              >
                {p.handle}
                {isSelf ? ' (you)' : ''}
              </span>
            );
          })}
        </div>
      )}

      {/* Peer-to-Peer Messages Feed */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2.5">
        {messages.length === 0 ? (
          <div
            className={`border border-dashed p-3 text-[11px] space-y-2 ${
              lightTheme
                ? 'border-zinc-300 bg-white text-zinc-700'
                : 'border-[#161b26] bg-[#080a10] text-[#cfd8e3]'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold" style={{ color: primaryCol }}>
              <Send className="w-3.5 h-3.5" />
              <span>Direct Text Channel #{room}</span>
            </div>
            <p className={lightTheme ? 'text-zinc-600 leading-relaxed' : 'text-[#5b6676] leading-relaxed'}>
              Send real-time text messages with anyone in room <strong className={lightTheme ? 'text-zinc-900' : 'text-white'}>#{room}</strong>.
              Tap <strong className={lightTheme ? 'text-zinc-900' : 'text-white'}>Invite</strong> to copy the room link and open it on your phone, tablet, or another browser tab to text back and forth.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isSelf = msg.senderId === clientId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isSelf ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 text-[9.5px] mb-0.5 text-[#5b6676]">
                  <span
                    className="font-semibold"
                    style={{ color: isSelf ? primaryCol : secondaryCol }}
                  >
                    {msg.senderHandle}
                    {isSelf ? ' (you)' : ''}
                  </span>
                  <span className="tabular-nums">{formatMsgTime(msg.createdAt)}</span>
                </div>
                <div
                  className={`max-w-[85%] px-2.5 py-1.5 border text-[11.5px] leading-relaxed whitespace-pre-wrap break-words ${
                    isSelf
                      ? lightTheme
                        ? 'bg-white text-zinc-950 border-zinc-400'
                        : 'bg-[#0c1018] text-white'
                      : lightTheme
                        ? 'bg-[#eff1f5] text-zinc-900 border-zinc-300'
                        : 'bg-[#080a10] text-[#cfd8e3] border-[#161b26]'
                  }`}
                  style={isSelf && !lightTheme ? { borderColor: `${primaryCol}66` } : undefined}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}

        {typingPeers.length > 0 && (
          <div className="text-[10px] text-[#5b6676] italic">
            {typingPeers.join(', ')} typing...
          </div>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
