import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Compass,
  LayoutDashboard,
  Menu,
  Moon,
  RotateCcw,
  Sun,
  Table2,
  X,
} from 'lucide-react';
import { ChangeFeedView } from './components/ChangeFeedView.tsx';
import { CompetitorDetailModal } from './components/CompetitorDetailModal.tsx';
import { CompetitorMatrixView } from './components/CompetitorMatrixView.tsx';
import { OverviewView } from './components/OverviewView.tsx';
import { StrategyView } from './components/StrategyView.tsx';
import type {
  CompetitorRecord,
  IntelDatabase,
  PipelineProgressEvent,
  PipelineStage,
} from './types.ts';

type NavTab = 'overview' | 'matrix' | 'feed' | 'strategy';

const DEFAULT_STARTUP_CONTEXT =
  'Early-stage AI-native product execution & project workspace for 5–50 person startup teams.';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('vantage_theme') === 'dark';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [db, setDb] = useState<IntelDatabase>({
    competitors: [],
    changes: [],
    strategicBrief: null,
    lastUpdated: '',
  });
  const [isLoadingState, setIsLoadingState] = useState(true);
  const [isBusy, setIsBusy] = useState(false);

  const [pipelineStage, setPipelineStage] = useState<PipelineStage>('idle');
  const [pipelineMessage, setPipelineMessage] = useState('');
  const [pipelineErrorCode, setPipelineErrorCode] = useState<string | null>(null);

  const [startupContext, setStartupContext] = useState(DEFAULT_STARTUP_CONTEXT);
  const [isGeneratingStrategy, setIsGeneratingStrategy] = useState(false);
  const [strategyError, setStrategyError] = useState<string | null>(null);

  const [inspectedCompetitor, setInspectedCompetitor] = useState<CompetitorRecord | null>(null);
  const [highlightedChangeId, setHighlightedChangeId] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('vantage_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('vantage_theme', 'light');
    }
  }, [darkMode]);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/state');
      if (!res.ok) throw new Error('Failed to load workspace state');
      const data = (await res.json()) as IntelDatabase;
      setDb(data);
      if (data.strategicBrief?.startupContext) {
        setStartupContext(data.strategicBrief.startupContext);
      } else if (data.competitors.length === 0) {
        setStartupContext(DEFAULT_STARTUP_CONTEXT);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingState(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  const consumeSseStream = async (endpoint: string, body: Record<string, unknown>) => {
    setIsBusy(true);
    setPipelineStage('fetching');
    setPipelineMessage('Initializing pipeline...');
    setPipelineErrorCode(null);

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!response.body) {
        throw new Error('Streaming response body unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n\n');
        buffer = lines.pop() ?? '';

        for (const chunk of lines) {
          const dataLine = chunk
            .split('\n')
            .find((line) => line.startsWith('data: '));
          if (!dataLine) continue;

          const event = JSON.parse(dataLine.slice(6)) as PipelineProgressEvent;
          setPipelineStage(event.stage);
          setPipelineMessage(event.message);
          if (event.errorCode) {
            setPipelineErrorCode(event.errorCode);
          }
        }
      }

      await fetchState();
    } catch (err) {
      setPipelineStage('error');
      setPipelineMessage((err as Error)?.message ?? 'Pipeline request failed.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleScanUrl = async (payload: {
    url: string;
    rawText?: string;
    competitorId?: string;
    competitorName?: string;
    autoDiscover?: boolean;
    replaceWorkspace?: boolean;
  }) => {
    const isFreshSearch = payload.replaceWorkspace !== false && !payload.competitorId;
    if (isFreshSearch) {
      setDb({
        competitors: [],
        changes: [],
        strategicBrief: null,
        lastUpdated: new Date().toISOString(),
      });
      setInspectedCompetitor(null);
      setHighlightedChangeId(null);
      setStrategyError(null);
    }
    await consumeSseStream('/api/scan', {
      ...payload,
      startupContext: isFreshSearch ? undefined : startupContext,
    });
  };

  const handleDiscoverCompetitors = async (competitorId?: string) => {
    await consumeSseStream('/api/discover', {
      competitorId,
      startupContext,
    });
  };

  const handleSimulateChange = async (competitorId?: string) => {
    await consumeSseStream('/api/simulate', {
      competitorId,
      startupContext,
    });
  };

  const handleLoadDemo = async () => {
    setIsBusy(true);
    setPipelineStage('idle');
    setPipelineMessage('');
    setPipelineErrorCode(null);
    try {
      const res = await fetch('/api/demo', { method: 'POST' });
      if (!res.ok) throw new Error('Failed to load demo dataset');
      const data = (await res.json()) as IntelDatabase;
      setDb(data);
      if (data.strategicBrief?.startupContext) {
        setStartupContext(data.strategicBrief.startupContext);
      }
    } catch (err) {
      setPipelineStage('error');
      setPipelineMessage((err as Error)?.message ?? 'Could not load demo dataset.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleResetWorkspace = async () => {
    setIsBusy(true);
    try {
      const res = await fetch('/api/reset', { method: 'POST' });
      if (res.ok) {
        const empty = (await res.json()) as IntelDatabase;
        setDb(empty);
        setPipelineStage('idle');
        setPipelineMessage('');
        setPipelineErrorCode(null);
        setInspectedCompetitor(null);
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteCompetitor = async (competitorId: string) => {
    setIsBusy(true);
    try {
      const res = await fetch(`/api/competitors/${encodeURIComponent(competitorId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        const data = (await res.json()) as IntelDatabase;
        setDb(data);
        if (inspectedCompetitor?.id === competitorId) {
          setInspectedCompetitor(null);
        }
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleGenerateBrief = async () => {
    setIsGeneratingStrategy(true);
    setStrategyError(null);
    try {
      const res = await fetch('/api/strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startupContext }),
      });
      const payload = await res.json();
      if (!res.ok) {
        throw new Error(payload?.error || 'Failed to generate strategic brief.');
      }
      setDb((prev) => ({
        ...prev,
        strategicBrief: payload,
      }));
    } catch (err) {
      setStrategyError((err as Error)?.message ?? 'Failed to generate strategic brief.');
    } finally {
      setIsGeneratingStrategy(false);
    }
  };

  const handleJumpToChange = (changeId?: string) => {
    setActiveTab('feed');
    if (changeId) {
      setHighlightedChangeId(changeId);
      setTimeout(() => {
        document.getElementById(changeId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);
    }
  };

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'matrix',
      label: 'Competitor Matrix',
      icon: Table2,
      count: db.competitors.length,
    },
    {
      id: 'feed',
      label: 'Change Feed',
      icon: Activity,
      count: db.changes.length,
    },
    { id: 'strategy', label: 'AI Strategy Engine', icon: Compass },
  ];

  const pageTitleMap: Record<NavTab, string> = {
    overview: 'Intelligence Overview',
    matrix: 'Competitor Matrix',
    feed: 'Change Detection Feed',
    strategy: 'AI Strategy Engine',
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-100">
      {/* Slim Left Sidebar (w-60) */}
      <aside className="no-print hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="px-5 h-16 flex items-center border-b border-slate-200/80 dark:border-zinc-800">
          <span className="text-base font-display font-bold tracking-tight text-slate-900 dark:text-zinc-50 whitespace-nowrap">
            Vantage Intel
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-5" aria-label="Main navigation">
          <div>
            <div className="px-3 mb-2 text-[11px] font-medium tracking-wider uppercase text-slate-400 dark:text-zinc-500">
              Intelligence
            </div>
            <div className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs rounded-lg transition-colors ${
                      active
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium'
                        : 'text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800/60 hover:text-slate-900 dark:hover:text-zinc-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="text-[11px] font-mono tabular-nums opacity-80">
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        <div className="p-3 border-t border-slate-200/80 dark:border-zinc-800 space-y-1">
          <div className="px-3 mb-1.5 text-[11px] font-medium tracking-wider uppercase text-slate-400 dark:text-zinc-500">
            Workspace
          </div>
          <button
            type="button"
            onClick={() => setDarkMode((prev) => !prev)}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800 hover:text-slate-900 dark:hover:text-zinc-100 transition-colors"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
          </button>

          {db.competitors.length > 0 && (
            <button
              type="button"
              disabled={isBusy}
              onClick={handleResetWorkspace}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-500 dark:text-zinc-400 hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-700 dark:hover:text-red-300 transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear Workspace</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-zinc-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-60 max-w-[80vw] bg-white dark:bg-zinc-900 border-r border-slate-200/80 dark:border-zinc-800 flex flex-col z-50">
            <div className="px-5 h-16 flex items-center justify-between border-b border-slate-200/80 dark:border-zinc-800">
              <span className="text-base font-display font-bold text-slate-900 dark:text-zinc-50">
                Vantage Intel
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-zinc-100"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs rounded-lg ${
                      active
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-medium'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.count === 'number' && item.count > 0 && (
                      <span className="text-[11px] font-mono tabular-nums">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200/80 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setDarkMode((prev) => !prev)}
                className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-lg text-slate-600 dark:text-zinc-400"
              >
                {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 md:pl-60 flex flex-col min-w-0">
        {/* Top Contextual Header */}
        <header className="no-print h-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base font-display font-semibold text-slate-900 dark:text-zinc-50 truncate">
              {pageTitleMap[activeTab]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeTab !== 'strategy' && (
              <button
                type="button"
                onClick={() => setActiveTab('strategy')}
                className="px-3.5 py-2 text-xs font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white transition-colors whitespace-nowrap shrink-0"
              >
                Strategy Brief
              </button>
            )}
          </div>
        </header>

        {/* Viewport Content */}
        <main className="flex-1 p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          {isLoadingState ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-24 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 animate-pulse"
                  />
                ))}
              </div>
              <div className="h-36 rounded-xl bg-white dark:bg-zinc-900 border border-slate-200/80 dark:border-zinc-800 animate-pulse" />
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  competitors={db.competitors}
                  changes={db.changes}
                  strategicBrief={db.strategicBrief}
                  pipelineStage={pipelineStage}
                  pipelineMessage={pipelineMessage}
                  pipelineErrorCode={pipelineErrorCode}
                  isBusy={isBusy}
                  onScanUrl={handleScanUrl}
                  onDiscoverCompetitors={handleDiscoverCompetitors}
                  onSimulateChange={handleSimulateChange}
                  onLoadDemo={handleLoadDemo}
                  onNavigate={setActiveTab}
                  onInspectCompetitor={setInspectedCompetitor}
                />
              )}

              {activeTab === 'matrix' && (
                <CompetitorMatrixView
                  competitors={db.competitors}
                  isBusy={isBusy}
                  onInspectCompetitor={setInspectedCompetitor}
                  onDiscoverCompetitors={handleDiscoverCompetitors}
                  onSimulateChange={handleSimulateChange}
                  onDeleteCompetitor={handleDeleteCompetitor}
                  onNavigateOverview={() => setActiveTab('overview')}
                />
              )}

              {activeTab === 'feed' && (
                <ChangeFeedView
                  changes={db.changes}
                  competitors={db.competitors}
                  highlightedChangeId={highlightedChangeId}
                  onNavigateOverview={() => setActiveTab('overview')}
                />
              )}

              {activeTab === 'strategy' && (
                <StrategyView
                  competitors={db.competitors}
                  strategicBrief={db.strategicBrief}
                  startupContext={startupContext}
                  onChangeStartupContext={setStartupContext}
                  isGenerating={isGeneratingStrategy}
                  strategyError={strategyError}
                  onGenerateBrief={handleGenerateBrief}
                  onJumpToChange={handleJumpToChange}
                  onNavigateOverview={() => setActiveTab('overview')}
                />
              )}
            </>
          )}
        </main>
      </div>

      <CompetitorDetailModal
        key={inspectedCompetitor?.id ?? 'closed'}
        competitor={inspectedCompetitor}
        onClose={() => setInspectedCompetitor(null)}
      />
    </div>
  );
}
