import { CheckCircle2, Info, Trash2 } from 'lucide-react';
import type {
  AiSettings,
  AssistantLanguage,
  LlmProviderId,
  ProviderInfo,
} from '../shared/types';

interface AiSettingsPanelProps {
  settings: AiSettings;
  providers: ProviderInfo[];
  onUpdateSettings: (patch: Partial<AiSettings>) => void;
  onClearHistory: () => void;
  onClose: () => void;
}

const LANGUAGES: Array<{ id: AssistantLanguage; label: string; hint: string }> = [
  { id: 'roman-urdu', label: 'Roman Urdu', hint: 'Default' },
  { id: 'urdu', label: 'اردو (Urdu)', hint: 'Nastaliq/RTL' },
  { id: 'hindi', label: 'हिंदी (Hindi)', hint: 'Devanagari' },
  { id: 'english', label: 'English', hint: 'Global' },
];

export function AiSettingsPanel({
  settings,
  providers,
  onUpdateSettings,
  onClearHistory,
  onClose,
}: AiSettingsPanelProps) {
  const activeProvider =
    providers.find((p) => p.id === settings.provider) || providers[0];

  const handleProviderChange = (providerId: LlmProviderId) => {
    const found = providers.find((p) => p.id === providerId);
    onUpdateSettings({
      provider: providerId,
      model: found?.defaultModel || settings.model,
    });
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-4 py-4 space-y-5 bg-[#0F141F]">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
        <div>
          <h3 className="text-sm font-semibold text-white">AI Settings</h3>
          <p className="text-xs text-slate-400">
            Provider, models, language, and SQLite history
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-xs text-slate-200 hover:bg-white/[0.09] transition-colors"
        >
          Back to chat
        </button>
      </div>

      {/* Pluggable LLM Provider Selection */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-300">
          LLM Provider
        </label>
        <div className="space-y-2">
          {providers.map((p) => {
            const selected = settings.provider === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleProviderChange(p.id)}
                className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                  selected
                    ? 'border-indigo-400/50 bg-indigo-500/15 text-white'
                    : 'border-white/[0.08] bg-[#111827] text-slate-300 hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium">{p.name}</span>
                  <span className="flex items-center gap-1.5 text-[11px] text-slate-400 shrink-0">
                    {p.configured ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Ready</span>
                      </>
                    ) : (
                      <span>Set {p.envVar}</span>
                    )}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  {p.description}
                </div>
              </button>
            );
          })}
        </div>

        {activeProvider && !activeProvider.configured && activeProvider.envVar && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>
              Add <span className="font-mono">{activeProvider.envVar}</span> in Settings → Secrets to use {activeProvider.name}. Google Gemini is ready right now.
            </span>
          </div>
        )}
      </div>

      {/* Model Selector */}
      {activeProvider && (
        <div className="space-y-1.5">
          <label
            htmlFor="ai-model-select"
            className="block text-xs font-medium text-slate-300"
          >
            Model ({activeProvider.name})
          </label>
          <select
            id="ai-model-select"
            value={settings.model}
            onChange={(e) => onUpdateSettings({ model: e.target.value })}
            className="w-full rounded-lg border border-white/[0.12] bg-[#0B0F17] px-3 py-2 text-xs text-white focus:border-indigo-400 focus:outline-none"
          >
            {activeProvider.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} ({m.tier})
              </option>
            ))}
          </select>
          <p className="text-[11px] text-slate-500">{activeProvider.description}</p>
        </div>
      )}

      {/* Reply Language */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-slate-300">
          Reply Language
        </label>
        <div className="grid grid-cols-2 gap-2">
          {LANGUAGES.map((lang) => {
            const active = settings.language === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => onUpdateSettings({ language: lang.id })}
                className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                  active
                    ? 'border-indigo-400/50 bg-indigo-500/15 text-white'
                    : 'border-white/[0.08] bg-[#111827] text-slate-300 hover:bg-white/[0.05]'
                }`}
              >
                <div className="text-xs font-medium">{lang.label}</div>
                <div className="text-[11px] text-slate-400">{lang.hint}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Confirmation Workflow Toggle */}
      <div className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.08] bg-[#111827] px-3 py-2.5">
        <div>
          <div className="text-xs font-medium text-white">
            Confirm actions first
          </div>
          <div className="text-[11px] text-slate-400">
            Ask &ldquo;Aap yeh chahte hain...?&rdquo; before running tool tasks.
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={settings.requireConfirmation}
          onClick={() =>
            onUpdateSettings({ requireConfirmation: !settings.requireConfirmation })
          }
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
            settings.requireConfirmation ? 'bg-indigo-500' : 'bg-white/[0.15]'
          }`}
        >
          <span
            className={`block h-4 w-4 rounded-full bg-white transition-transform ${
              settings.requireConfirmation ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Persistent SQLite Storage Info & Reset */}
      <div className="rounded-lg border border-white/[0.08] bg-[#111827] p-3 space-y-2.5">
        <div className="text-xs text-slate-300">
          Persistent storage: <span className="font-mono text-slate-200">ai_agent_history.sqlite3</span>
        </div>
        <p className="text-[11px] text-slate-500">
          Messages, voice mode, language, and resized chat height are automatically saved across sessions.
        </p>
        <button
          type="button"
          onClick={onClearHistory}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear saved chat history
        </button>
      </div>
    </div>
  );
}
