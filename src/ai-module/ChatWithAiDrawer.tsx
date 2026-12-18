import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  Check,
  CheckCircle2,
  GripHorizontal,
  Loader2,
  Mic,
  MicOff,
  Plus,
  Search,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AiSettings,
  ChatMessage,
  ChatThread,
  PlannedAction,
  ProviderInfo,
  VoiceMode,
  WorkspaceContextSnapshot,
} from '../shared/types';
import { AiSettingsPanel } from './AiSettingsPanel';
import { NotepadCard } from './NotepadCard';
import { useVoiceAssistant, type VoiceVisualState } from './useVoiceAssistant';

interface ChatWithAiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  contextSnapshot: WorkspaceContextSnapshot;
  onExecuteAction: (action: PlannedAction) => Promise<{
    summary: string;
    spokenSummary?: string;
    notepadFile?: ChatMessage['notepadFile'];
  }>;
  onNotify: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

const DEFAULT_SETTINGS: AiSettings = {
  voiceMode: 'full',
  language: 'roman-urdu',
  provider: 'gemini',
  model: 'gemini-helium',
  drawerMessageHeight: null,
  requireConfirmation: true,
  autoSpeakDone: true,
};

const AFFIRMATIVE_REGEX =
  /^(haan|han|hanji|ji|ji haan|yes|yep|yeah|ok|okay|theek hai|thik hai|kar do|kardo|shuru karo|proceed|confirm|bilkul|done)\b/i;

const NEGATIVE_REGEX =
  /^(nahi|nahin|no|nope|cancel|ruko|stop|mat karo|chodo|rehne do)\b/i;

const QUICK_PROMPTS = [
  'Sirf DoFollow dikhao',
  'Vendor sites hide karo',
  'Best sites suggest karo',
  'Toxic audit chalao',
  'Competitor audit chalao',
  'SERP rank check karo',
  'Keyword difficulty batao',
  'Result ki notepad file do',
];

export function ChatWithAiDrawer({
  isOpen,
  onClose,
  contextSnapshot,
  onExecuteAction,
  onNotify,
}: ChatWithAiDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>('default');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [settings, setSettings] = useState<AiSettings>(DEFAULT_SETTINGS);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [draft, setDraft] = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [doneFlash, setDoneFlash] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [showJumpLatest, setShowJumpLatest] = useState(false);
  const [drawerHeight, setDrawerHeight] = useState(720);
  const [dragging, setDragging] = useState(false);

  const drawerRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const stickToBottomRef = useRef(true);
  const dragHeightRef = useRef<number | null>(null);
  const pendingSendRef = useRef<(text: string) => void>(() => {});

  const refreshThreads = useCallback(async () => {
    try {
      const res = await fetch('/api/ai/threads');
      if (res.ok) {
        const data = (await res.json()) as { threads: ChatThread[] };
        setThreads(data.threads || []);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadThreadMessages = useCallback(async (threadId: string, q = '') => {
    try {
      const params = new URLSearchParams({ threadId });
      if (q.trim()) params.set('q', q.trim());
      const res = await fetch(`/api/ai/history?${params.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          messages: ChatMessage[];
          settings: AiSettings;
        };
        setMessages(data.messages || []);
        setSettings((prev) => ({ ...DEFAULT_SETTINGS, ...prev, ...(data.settings || {}) }));
      }
    } catch {
      // Non-blocking
    } finally {
      setHistoryLoaded(true);
    }
  }, []);

  // Load SQLite threads + history + settings + providers on mount
  useEffect(() => {
    let active = true;
    async function loadInitial() {
      try {
        const [threadsRes, historyRes, providersRes] = await Promise.all([
          fetch('/api/ai/threads'),
          fetch(`/api/ai/history?threadId=default`),
          fetch('/api/ai/providers'),
        ]);
        if (threadsRes.ok && active) {
          const data = (await threadsRes.json()) as { threads: ChatThread[] };
          setThreads(data.threads || []);
        }
        if (historyRes.ok && active) {
          const data = (await historyRes.json()) as {
            messages: ChatMessage[];
            settings: AiSettings;
          };
          setMessages(data.messages || []);
          setSettings({ ...DEFAULT_SETTINGS, ...(data.settings || {}) });
        }
        if (providersRes.ok && active) {
          const data = (await providersRes.json()) as { providers: ProviderInfo[] };
          setProviders(data.providers || []);
        }
      } catch {
        // Non-blocking: core tool remains unaffected
      } finally {
        if (active) setHistoryLoaded(true);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!historyLoaded) return;
    const t = window.setTimeout(() => {
      void loadThreadMessages(activeThreadId, searchQuery);
    }, 180);
    return () => window.clearTimeout(t);
  }, [activeThreadId, searchQuery, historyLoaded, loadThreadMessages]);

  // Measure drawer height so resize divider respects min 120px and max 90%
  useEffect(() => {
    const updateHeight = () => {
      if (drawerRef.current) {
        setDrawerHeight(drawerRef.current.clientHeight || window.innerHeight);
      }
    };
    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, [isOpen]);

  const persistMessage = useCallback(
    async (msg: ChatMessage) => {
      try {
        await fetch('/api/ai/history/message', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: msg.id,
            threadId: activeThreadId,
            role: msg.role,
            content: msg.content,
            createdAt: msg.createdAt,
            meta: {
              pendingAction: msg.pendingAction,
              actionStatus: msg.actionStatus,
              notepadFile: msg.notepadFile,
              provider: msg.provider,
              model: msg.model,
              isError: msg.isError,
            },
          }),
        });
        void refreshThreads();
      } catch {
        // Quietly keep in memory if network hiccups
      }
    },
    [activeThreadId, refreshThreads]
  );

  const persistMessageMeta = useCallback(
    async (id: string, meta: Partial<ChatMessage>) => {
      try {
        await fetch(`/api/ai/history/message/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ meta }),
        });
      } catch {
        // Ignore transient failure
      }
    },
    []
  );

  const updateSettings = useCallback(async (patch: Partial<AiSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    try {
      const res = await fetch('/api/ai/history/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = (await res.json()) as { settings: AiSettings };
        setSettings((prev) => ({ ...prev, ...data.settings }));
      }
    } catch {
      // Keep local state if persistence fails
    }
  }, []);

  const triggerDoneFlash = useCallback(() => {
    setDoneFlash(true);
    window.setTimeout(() => setDoneFlash(false), 1800);
  }, []);

  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
    stickToBottomRef.current = true;
    setShowJumpLatest(false);
  }, []);

  useEffect(() => {
    if (stickToBottomRef.current) {
      scrollToBottom(false);
    } else if (messages.length > 0) {
      setShowJumpLatest(true);
    }
  }, [messages, isThinking, scrollToBottom]);

  const handleMessageScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 64;
    stickToBottomRef.current = nearBottom;
    setShowJumpLatest(!nearBottom);
  };

  const voice = useVoiceAssistant({
    voiceMode: settings.voiceMode,
    language: settings.language,
    onFinalTranscript: (transcript) => {
      pendingSendRef.current(transcript);
    },
    onVoiceError: (msg) => {
      onNotify(msg, 'error');
    },
  });

  const appendMessage = useCallback(
    (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
      void persistMessage(msg);
    },
    [persistMessage]
  );

  const runConfirmedAction = useCallback(
    async (sourceMessageId: string, action: PlannedAction) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === sourceMessageId ? { ...m, actionStatus: 'confirmed' } : m
        )
      );
      void persistMessageMeta(sourceMessageId, { actionStatus: 'confirmed' });

      const workingText = 'Theek hai, main abhi yeh kar raha hoon...';
      const workingMsg: ChatMessage = {
        id: `msg-${Date.now()}-work`,
        role: 'assistant',
        content: workingText,
        createdAt: new Date().toISOString(),
      };
      appendMessage(workingMsg);
      voice.speak(workingText);

      setIsThinking(true);
      try {
        const result = await onExecuteAction(action);
        const doneMsg: ChatMessage = {
          id: `msg-${Date.now()}-done`,
          role: 'assistant',
          content: result.summary,
          createdAt: new Date().toISOString(),
          actionStatus: 'completed',
          notepadFile: result.notepadFile || null,
        };
        appendMessage(doneMsg);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === sourceMessageId ? { ...m, actionStatus: 'completed' } : m
          )
        );
        void persistMessageMeta(sourceMessageId, { actionStatus: 'completed' });
        voice.speak(result.spokenSummary || result.summary);
        triggerDoneFlash();
      } catch (err) {
        const errText =
          err instanceof Error ? err.message : 'Action execute nahi ho saka.';
        appendMessage({
          id: `msg-${Date.now()}-err`,
          role: 'assistant',
          content: errText,
          createdAt: new Date().toISOString(),
          isError: true,
        });
      } finally {
        setIsThinking(false);
      }
    },
    [appendMessage, onExecuteAction, persistMessageMeta, triggerDoneFlash, voice]
  );

  const cancelPendingAction = useCallback(
    (sourceMessageId: string) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === sourceMessageId ? { ...m, actionStatus: 'cancelled' } : m
        )
      );
      void persistMessageMeta(sourceMessageId, { actionStatus: 'cancelled' });
      const msgText = 'Theek hai, yeh action cancel kar diya gaya hai. Aur kya madad chahiye?';
      appendMessage({
        id: `msg-${Date.now()}-cancel`,
        role: 'assistant',
        content: msgText,
        createdAt: new Date().toISOString(),
      });
      voice.speak(msgText);
    },
    [appendMessage, persistMessageMeta, voice]
  );

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isThinking) return;

      // Interrupt AI speech immediately when user submits new turn
      voice.stopSpeaking();
      setDraft('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }

      const userMsg: ChatMessage = {
        id: `msg-${Date.now()}-u`,
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
      };
      appendMessage(userMsg);
      stickToBottomRef.current = true;

      // Intercept confirmation/cancellation response for latest pending action
      const latestPending = [...messages]
        .reverse()
        .find((m) => m.pendingAction && m.actionStatus === 'pending');

      if (latestPending && latestPending.pendingAction) {
        if (AFFIRMATIVE_REGEX.test(text)) {
          await runConfirmedAction(latestPending.id, latestPending.pendingAction);
          return;
        }
        if (NEGATIVE_REGEX.test(text)) {
          cancelPendingAction(latestPending.id);
          return;
        }
      }

      setIsThinking(true);
      try {
        const historyForApi = [...messages.slice(-8), userMsg].map((m) => ({
          role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
          content: m.content,
        }));

        const response = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            history: historyForApi,
            context: contextSnapshot,
            settings: {
              provider: settings.provider,
              model: settings.model,
              language: settings.language,
              requireConfirmation: settings.requireConfirmation,
            },
          }),
        });

        const data = (await response.json()) as {
          error?: string;
          reply?: string;
          spokenReply?: string;
          requiresConfirmation?: boolean;
          confirmationPrompt?: string;
          plannedAction?: PlannedAction;
          provider?: string;
          model?: string;
        };

        if (!response.ok) {
          throw new Error(data.error || `AI request failed (${response.status}).`);
        }

        const action = data.plannedAction;
        const hasExecutableAction = Boolean(action && action.type && action.type !== 'none');

        if (hasExecutableAction && action && data.requiresConfirmation && settings.requireConfirmation) {
          const promptText =
            data.confirmationPrompt ||
            `Aap yeh chahte hain: ${action.summary}? (Haan / Nahi)`;
          const assistantMsg: ChatMessage = {
            id: `msg-${Date.now()}-a`,
            role: 'assistant',
            content: `${data.reply ? `${data.reply}\n\n` : ''}${promptText}`,
            createdAt: new Date().toISOString(),
            pendingAction: action,
            actionStatus: 'pending',
            provider: data.provider,
            model: data.model,
          };
          appendMessage(assistantMsg);
          voice.speak(promptText);
        } else if (hasExecutableAction && action) {
          // Execute directly when user opted out of confirmation
          const execResult = await onExecuteAction(action);
          const assistantMsg: ChatMessage = {
            id: `msg-${Date.now()}-a`,
            role: 'assistant',
            content: `${data.reply || ''}\n\n${execResult.summary}`.trim(),
            createdAt: new Date().toISOString(),
            actionStatus: 'completed',
            notepadFile: execResult.notepadFile || null,
            provider: data.provider,
            model: data.model,
          };
          appendMessage(assistantMsg);
          voice.speak(execResult.spokenSummary || data.spokenReply || execResult.summary);
          triggerDoneFlash();
        } else {
          const assistantMsg: ChatMessage = {
            id: `msg-${Date.now()}-a`,
            role: 'assistant',
            content: data.reply || 'Samajh gaya.',
            createdAt: new Date().toISOString(),
            provider: data.provider,
            model: data.model,
          };
          appendMessage(assistantMsg);
          voice.speak(data.spokenReply || data.reply || '');
          triggerDoneFlash();
        }
      } catch (err) {
        const errMsg =
          err instanceof Error ? err.message : 'Unable to reach AI provider.';
        appendMessage({
          id: `msg-${Date.now()}-err`,
          role: 'assistant',
          content: errMsg,
          createdAt: new Date().toISOString(),
          isError: true,
        });
      } finally {
        setIsThinking(false);
      }
    },
    [
      appendMessage,
      cancelPendingAction,
      contextSnapshot,
      isThinking,
      messages,
      onExecuteAction,
      runConfirmedAction,
      settings.language,
      settings.model,
      settings.provider,
      settings.requireConfirmation,
      triggerDoneFlash,
      voice,
    ]
  );

  useEffect(() => {
    pendingSendRef.current = (t: string) => {
      void sendMessage(t);
    };
  }, [sendMessage]);

  const handleClearHistory = async () => {
    try {
      await fetch(`/api/ai/history?threadId=${encodeURIComponent(activeThreadId)}`, {
        method: 'DELETE',
      });
      setMessages([]);
      void refreshThreads();
      onNotify('Saved chat history cleared for this thread.', 'info');
    } catch {
      onNotify('Failed to clear history.', 'error');
    }
  };

  const handleCreateThread = async () => {
    try {
      const res = await fetch('/api/ai/threads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'New Chat' }),
      });
      if (res.ok) {
        const data = (await res.json()) as { thread: ChatThread };
        setThreads((prev) => [data.thread, ...prev]);
        setActiveThreadId(data.thread.id);
        setMessages([]);
        setSearchQuery('');
      }
    } catch {
      onNotify('Failed to create chat thread.', 'error');
    }
  };

  const handleDeleteThread = async (threadId: string) => {
    try {
      await fetch(`/api/ai/threads/${encodeURIComponent(threadId)}`, { method: 'DELETE' });
      const nextThreads = threads.filter((t) => t.id !== threadId || t.id === 'default');
      setThreads(nextThreads);
      if (activeThreadId === threadId) {
        setActiveThreadId('default');
        void loadThreadMessages('default', '');
      }
      void refreshThreads();
      onNotify('Chat thread deleted.', 'info');
    } catch {
      onNotify('Failed to delete thread.', 'error');
    }
  };

  // Draggable resize divider between message area and input bar
  const handleResizeStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setDragging(true);
    const startY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const msgEl = scrollRef.current;
    const startHeight = msgEl ? msgEl.getBoundingClientRect().height : 360;

    // Reserve minimal space for header (56px) + handle (14px) + input/modes (~130px)
    const minH = 120;
    const maxH = Math.max(minH, Math.min(Math.floor(drawerHeight * 0.9), drawerHeight - 170));

    const onMove = (moveEvent: MouseEvent | TouchEvent) => {
      const currentY =
        'touches' in moveEvent ? moveEvent.touches[0].clientY : moveEvent.clientY;
      const delta = currentY - startY;
      const nextHeight = Math.max(minH, Math.min(maxH, Math.round(startHeight + delta)));
      dragHeightRef.current = nextHeight;
      setSettings((prev) => ({ ...prev, drawerMessageHeight: nextHeight }));
    };

    const onEnd = () => {
      setDragging(false);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      if (dragHeightRef.current !== null) {
        void updateSettings({ drawerMessageHeight: dragHeightRef.current });
        dragHeightRef.current = null;
      }
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
  };

  const visualState: VoiceVisualState = voice.isListening
    ? 'listening'
    : isThinking
    ? 'thinking'
    : voice.isSpeaking
    ? 'speaking'
    : doneFlash
    ? 'done'
    : 'idle';

  const maxAllowedMsgHeight = Math.max(
    120,
    Math.min(Math.floor(drawerHeight * 0.9), drawerHeight - 180)
  );
  const effectiveMsgHeight =
    settings.drawerMessageHeight !== null
      ? Math.max(120, Math.min(maxAllowedMsgHeight, settings.drawerMessageHeight))
      : null;

  const activeProviderLabel =
    providers.find((p) => p.id === settings.provider)?.name || settings.provider;

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Slide-in Right Drawer (420px locked layout) */}
      <aside
        ref={drawerRef}
        aria-label="Chat with AI drawer"
        aria-hidden={!isOpen}
        className={`fixed inset-y-0 right-0 z-40 flex h-full w-full max-w-[420px] flex-col border-l border-violet-400/25 bg-gradient-to-b from-[#0E1328] via-[#0C1222] to-[#0A0F1D] shadow-2xl shadow-indigo-950/60 transition-transform duration-200 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full pointer-events-none'
        }`}
      >
        {/* 1. FIXED HEADER */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-violet-400/20 bg-gradient-to-r from-indigo-600/25 via-violet-600/20 to-fuchsia-600/20 px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-500/35">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white truncate">
                Chat with AI
              </h2>
              <p className="text-[11px] text-indigo-200/80 truncate">
                {activeProviderLabel} · {settings.language}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Voice / Processing visual feedback indicator */}
            {visualState === 'listening' && (
              <span className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Listening
              </span>
            )}
            {visualState === 'thinking' && (
              <span className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] text-indigo-300">
                <Loader2 className="h-3 w-3 animate-spin" />
                Thinking
              </span>
            )}
            {visualState === 'speaking' && (
              <button
                type="button"
                onClick={voice.stopSpeaking}
                className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] text-amber-300 hover:text-amber-200"
                title="Click to stop speaking"
              >
                <span className="inline-flex items-end gap-[2px] h-3">
                  <span className="voice-bar w-[2px] h-full bg-amber-400 rounded-full" />
                  <span
                    className="voice-bar w-[2px] h-full bg-amber-400 rounded-full"
                    style={{ animationDelay: '0.15s' }}
                  />
                  <span
                    className="voice-bar w-[2px] h-full bg-amber-400 rounded-full"
                    style={{ animationDelay: '0.3s' }}
                  />
                </span>
                Speaking
              </button>
            )}
            {visualState === 'done' && (
              <span className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-emerald-400">
                <Check className="h-3.5 w-3.5" />
                Done
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              aria-label="AI settings"
              className={`rounded-lg p-1.5 transition-colors ${
                showSettings
                  ? 'bg-white/[0.12] text-white'
                  : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close chat drawer"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* SETTINGS VIEW vs CHAT VIEW */}
        {showSettings ? (
          <AiSettingsPanel
            settings={settings}
            providers={providers}
            onUpdateSettings={(patch) => void updateSettings(patch)}
            onClearHistory={() => void handleClearHistory()}
            onClose={() => setShowSettings(false)}
          />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col">
            {/* Compact Saved Threads & Search Strip */}
            <div className="shrink-0 border-b border-white/[0.07] bg-[#0F1522] px-3 py-2 space-y-2">
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Select chat thread"
                  value={activeThreadId}
                  onChange={(e) => {
                    setActiveThreadId(e.target.value);
                    setSearchQuery('');
                  }}
                  className="min-w-0 flex-1 rounded-lg border border-white/[0.1] bg-[#0B0F17] px-2.5 py-1 text-[11px] text-slate-200 focus:border-indigo-400 focus:outline-none"
                >
                  {threads.length === 0 ? (
                    <option value="default">General SEO Chat</option>
                  ) : (
                    threads.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} ({t.messageCount ?? 0})
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => void handleCreateThread()}
                  title="New chat thread"
                  aria-label="New chat thread"
                  className="rounded-lg border border-white/[0.1] bg-white/[0.04] p-1.5 text-slate-300 hover:bg-indigo-500/20 hover:text-white transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowSearch((v) => !v)}
                  title="Search messages"
                  aria-label="Search messages"
                  className={`rounded-lg border p-1.5 transition-colors ${
                    showSearch
                      ? 'border-indigo-400/40 bg-indigo-500/20 text-indigo-200'
                      : 'border-white/[0.1] bg-white/[0.04] text-slate-300 hover:text-white'
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                </button>
                {activeThreadId !== 'default' && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteThread(activeThreadId)}
                    title="Delete current thread"
                    aria-label="Delete current thread"
                    className="rounded-lg border border-white/[0.1] bg-white/[0.04] p-1.5 text-slate-400 hover:text-rose-400 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              {showSearch && (
                <div className="relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Is chat thread mein search karein..."
                    className="w-full rounded-lg border border-white/[0.1] bg-[#0B0F17] pl-2.5 pr-7 py-1 text-[11px] text-white placeholder-slate-500 focus:border-indigo-400 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 2. SCROLLABLE + RESIZABLE MESSAGE AREA */}
            <div className="relative flex min-h-0 flex-1 flex-col">
              <div
                ref={scrollRef}
                onScroll={handleMessageScroll}
                style={
                  effectiveMsgHeight !== null
                    ? { height: effectiveMsgHeight, flex: 'none' }
                    : undefined
                }
                className={`overflow-y-auto custom-scroll px-4 py-4 space-y-4 ${
                  effectiveMsgHeight === null ? 'flex-1 min-h-[120px]' : 'min-h-[120px]'
                }`}
              >
                {!historyLoaded ? (
                  <div className="flex items-center justify-center py-12 text-xs text-slate-500 gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Restoring chat history...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-6 space-y-5">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Assalam-o-Alaikum! Kaise madad karoon?
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                        Main Roman Urdu, Urdu, Hindi aur English samajhta hoon. Neeche se koi command try karein ya mic button se bol kar batayein.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {QUICK_PROMPTS.map((prompt, idx) => {
                        const styles = [
                          'border-blue-400/35 bg-blue-500/15 text-blue-100 hover:bg-blue-500/25',
                          'border-teal-400/35 bg-teal-500/15 text-teal-100 hover:bg-teal-500/25',
                          'border-emerald-400/35 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25',
                          'border-rose-400/35 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25',
                          'border-violet-400/35 bg-violet-500/15 text-violet-100 hover:bg-violet-500/25',
                          'border-amber-400/35 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25',
                          'border-cyan-400/35 bg-cyan-500/15 text-cyan-100 hover:bg-cyan-500/25',
                          'border-fuchsia-400/35 bg-fuchsia-500/15 text-fuchsia-100 hover:bg-fuchsia-500/25',
                        ];
                        return (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void sendMessage(prompt)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-all active:scale-[0.98] ${styles[idx % styles.length]}`}
                          >
                            {prompt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isUser = msg.role === 'user';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap break-words shadow-sm ${
                            isUser
                              ? 'bg-gradient-to-r from-indigo-500 via-violet-500 to-fuchsia-500 text-white rounded-br-sm shadow-violet-500/25'
                              : msg.isError
                              ? 'bg-rose-500/15 border border-rose-400/35 text-rose-100 rounded-bl-sm'
                              : 'bg-gradient-to-br from-[#162038] to-[#121A2E] border border-indigo-400/20 text-slate-100 rounded-bl-sm'
                          }`}
                        >
                          {msg.content}

                          {/* Notepad (.txt) Export Card inside chat */}
                          {msg.notepadFile && (
                            <NotepadCard artifact={msg.notepadFile} />
                          )}

                          {/* Mandatory Confirmation Action Controls */}
                          {msg.pendingAction && msg.actionStatus === 'pending' && (
                            <div className="mt-3 flex items-center gap-2 pt-2.5 border-t border-white/[0.08]">
                              <button
                                type="button"
                                disabled={isThinking}
                                onClick={() =>
                                  void runConfirmedAction(msg.id, msg.pendingAction!)
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-400 transition-colors disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Haan, kar do
                              </button>
                              <button
                                type="button"
                                disabled={isThinking}
                                onClick={() => cancelPendingAction(msg.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.1] transition-colors disabled:opacity-50"
                              >
                                Nahi, cancel
                              </button>
                            </div>
                          )}

                          {msg.pendingAction && msg.actionStatus === 'completed' && (
                            <div className="mt-2 flex items-center gap-1 text-[11px] text-emerald-400">
                              <Check className="h-3 w-3" />
                              Action completed
                            </div>
                          )}
                          {msg.pendingAction && msg.actionStatus === 'cancelled' && (
                            <div className="mt-2 text-[11px] text-slate-500">
                              Action cancelled
                            </div>
                          )}
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-slate-500 font-mono tabular-nums">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                          {!isUser && msg.model ? ` · ${msg.model}` : ''}
                        </span>
                      </div>
                    );
                  })
                )}

                {isThinking && (
                  <div className="flex items-start">
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-white/[0.07] bg-[#151C2B] px-3.5 py-2.5 text-xs text-slate-300">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                      Soch raha hoon...
                    </div>
                  </div>
                )}

                {voice.interimText && (
                  <div className="flex items-end justify-end">
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm border border-dashed border-emerald-400/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                      {voice.interimText}
                    </div>
                  </div>
                )}
              </div>

              {/* Smart scroll jump button */}
              {showJumpLatest && (
                <button
                  type="button"
                  onClick={() => scrollToBottom(true)}
                  className="absolute bottom-2 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 rounded-full border border-white/[0.15] bg-[#1A2234] px-3 py-1 text-[11px] font-medium text-white shadow-lg hover:bg-[#232D45] transition-colors"
                >
                  <ArrowDown className="h-3 w-3" />
                  Latest
                </button>
              )}

              {/* 3. DRAGGABLE RESIZE DIVIDER */}
              <div
                role="separator"
                aria-orientation="horizontal"
                aria-label="Resize message area height"
                title="Drag to resize message area"
                onMouseDown={handleResizeStart}
                onTouchStart={handleResizeStart}
                className={`resize-handle flex h-3.5 shrink-0 cursor-row-resize items-center justify-center border-y border-white/[0.07] bg-[#111827]/90 select-none ${
                  dragging ? 'bg-indigo-500/15' : ''
                }`}
              >
                <div className="resize-pill flex items-center justify-center h-1 w-10 rounded-full bg-white/[0.2] transition-colors">
                  <GripHorizontal className="h-3 w-3 text-transparent" />
                </div>
              </div>

              {/* 4. FIXED BOTTOM INPUT BAR + 5. VOICE MODE SELECTOR */}
              <div className="flex flex-1 min-h-0 flex-col justify-end bg-[#111827] px-3.5 pt-2.5 pb-3">
                <div className="flex items-end gap-2 rounded-xl border border-white/[0.1] bg-[#0B0F17] p-2 focus-within:border-indigo-400/70 transition-colors">
                  <textarea
                    ref={textareaRef}
                    rows={2}
                    value={draft}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage(draft);
                      }
                    }}
                    placeholder="Roman Urdu, اردو, हिंदी ya English mein likhein..."
                    className="max-h-[120px] min-h-[42px] flex-1 resize-none bg-transparent px-1.5 py-1 text-[13px] leading-snug text-white placeholder-slate-500 focus:outline-none custom-scroll"
                  />

                  <button
                    type="button"
                    onClick={voice.toggleMic}
                    disabled={settings.voiceMode === 'text'}
                    aria-label={
                      voice.isSpeaking
                        ? 'Interrupt AI and speak'
                        : voice.isListening
                        ? 'Stop listening'
                        : 'Start voice input'
                    }
                    title={
                      settings.voiceMode === 'text'
                        ? 'Switch to Full or Listen mode for voice'
                        : voice.isSpeaking
                        ? 'Click to interrupt AI and speak'
                        : 'Speak instruction'
                    }
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:opacity-35 ${
                      voice.isListening
                        ? 'bg-emerald-500 text-white animate-pulse'
                        : voice.isSpeaking
                        ? 'bg-amber-500 text-white'
                        : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white'
                    }`}
                  >
                    {settings.voiceMode === 'text' ? (
                      <MicOff className="h-4 w-4" />
                    ) : voice.isSpeaking ? (
                      <Volume2 className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void sendMessage(draft)}
                    disabled={!draft.trim() || isThinking}
                    aria-label="Send message"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-500/30 hover:from-indigo-400 hover:via-violet-400 hover:to-fuchsia-400 active:scale-[0.96] transition-all disabled:opacity-40"
                  >
                    {isThinking ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {/* Fixed Voice Mode Selector directly below Input Bar */}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div
                    className="grid flex-1 grid-cols-3 gap-1 rounded-lg border border-white/[0.08] bg-[#0B0F17] p-0.5"
                    role="group"
                    aria-label="Voice mode selector"
                  >
                    {(
                      [
                        { id: 'full', label: 'Full', dot: 'bg-emerald-400' },
                        { id: 'listen', label: 'Listen', dot: 'bg-amber-400' },
                        { id: 'text', label: 'Text', dot: 'bg-rose-400' },
                      ] as Array<{ id: VoiceMode; label: string; dot: string }>
                    ).map((mode) => {
                      const active = settings.voiceMode === mode.id;
                      return (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => void updateSettings({ voiceMode: mode.id })}
                          className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                            active
                              ? mode.id === 'full'
                                ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm shadow-emerald-500/30'
                                : mode.id === 'listen'
                                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/30'
                                : 'bg-gradient-to-r from-rose-500 to-pink-500 text-white shadow-sm shadow-rose-500/30'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${mode.dot}`} />
                          {mode.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
