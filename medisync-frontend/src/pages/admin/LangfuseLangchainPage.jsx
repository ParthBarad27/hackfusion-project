/**
 * KlugMed — LangChain + Langfuse Agent Workflow Dashboard
 * Premium, animated, self-contained public page.
 * No sidebar / DashboardLayout — standalone full-page experience.
 */
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Brain, Pill, Stethoscope, ScanLine, Barcode, ShieldCheck, ShoppingCart,
  Warehouse, Bell, RefreshCw, Volume2, Mic, UserCircle, UserCheck,
  Database, Eye, Cpu, Sparkles, MessageCircle, CreditCard, Workflow,
  User, Activity, ChevronDown, CheckCircle2, XCircle,
  AlertTriangle, ArrowRight, Zap, Network, Key, Layers,
  GitBranch, Server, HardDrive, Clock, DollarSign, FileText, BarChart3,
  FlaskConical, BellRing, Link2, Settings, Circle, Container,
  Gauge, Unplug, ArrowLeft, Play, Pause, Search, Monitor, Globe, Box,
  Radio, ArrowUpDown, ArrowDownUp, Wifi, WifiOff, X as XIcon
} from 'lucide-react';

const API = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1';

/* ═══════════════════════════ Inject keyframes once ═══════════════════════════ */
const STYLE_ID = '__lf_anim__';
if (typeof document !== 'undefined' && !document.getElementById(STYLE_ID)) {
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    @keyframes fadeUp   { from{opacity:0;transform:translateY(24px)} to{opacity:1;transform:translateY(0)} }
    @keyframes fadeIn   { from{opacity:0} to{opacity:1} }
    @keyframes scaleIn  { from{opacity:0;transform:scale(.92)} to{opacity:1;transform:scale(1)} }
    @keyframes slideR   { from{opacity:0;transform:translateX(-32px)} to{opacity:1;transform:translateX(0)} }
    @keyframes countUp  { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
    @keyframes float    { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
    @keyframes gradMove { 0%{background-position:0% 50%} 50%{background-position:100% 50%} 100%{background-position:0% 50%} }
    .anim-fade-up  { animation:fadeUp .5s ease-out both }
    .anim-fade-in  { animation:fadeIn .4s ease-out both }
    .anim-scale-in { animation:scaleIn .45s ease-out both }
    .anim-slide-r  { animation:slideR .4s ease-out both }
    .anim-count-up { animation:countUp .35s ease-out both }
    .anim-float    { animation:float 3s ease-in-out infinite }
    .grad-animate  { background-size:200% 200%; animation:gradMove 4s ease infinite }
    .glass-light    { background:rgba(255,255,255,.82); backdrop-filter:blur(16px); -webkit-backdrop-filter:blur(16px) }
    .card-hover    { transition:all .25s cubic-bezier(.4,0,.2,1) }
    .card-hover:hover { transform:translateY(-4px); box-shadow:0 20px 40px -12px rgba(0,0,0,.15) }
    .glow-green { box-shadow:0 0 12px 2px rgba(16,185,129,.3) }
    .glow-red   { box-shadow:0 0 12px 2px rgba(239,68,68,.3) }
    .glow-blue  { box-shadow:0 0 12px 2px rgba(59,130,246,.3) }
  `;
  document.head.appendChild(s);
}

/* ═══════════════════════════ Shared lookups ═══════════════════════════ */
const ICON_MAP = {
  user: User, brain: Brain, pill: Pill, stethoscope: Stethoscope,
  scan: ScanLine, barcode: Barcode, shield: ShieldCheck,
  'shopping-cart': ShoppingCart, warehouse: Warehouse, bell: Bell,
  refresh: RefreshCw, volume: Volume2, mic: Mic,
  'user-circle': UserCircle, 'user-check': UserCheck,
  database: Database, eye: Eye, cpu: Cpu, sparkles: Sparkles,
  'message-circle': MessageCircle, 'credit-card': CreditCard,
  workflow: Workflow,
};

const STATUS = {
  healthy:          { dot:'bg-emerald-400', badge:'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label:'Healthy',     glow:'glow-green' },
  online:           { dot:'bg-emerald-400', badge:'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label:'Online',      glow:'glow-green' },
  always_on:        { dot:'bg-blue-400',    badge:'bg-blue-500/10 text-blue-400 border-blue-500/20',          label:'Active',      glow:'glow-blue' },
  configured:       { dot:'bg-sky-400',     badge:'bg-sky-500/10 text-sky-400 border-sky-500/20',             label:'Configured',  glow:'glow-blue' },
  degraded:         { dot:'bg-amber-400',   badge:'bg-amber-500/10 text-amber-400 border-amber-500/20',       label:'Degraded',    glow:'' },
  browser_fallback: { dot:'bg-amber-400',   badge:'bg-amber-500/10 text-amber-400 border-amber-500/20',       label:'Fallback',    glow:'' },
  not_configured:   { dot:'bg-orange-400',  badge:'bg-orange-500/10 text-orange-400 border-orange-500/20',     label:'Not Set',     glow:'' },
  offline:          { dot:'bg-red-400',     badge:'bg-red-500/10 text-red-400 border-red-500/20',              label:'Offline',     glow:'glow-red' },
  invalid:          { dot:'bg-red-400',     badge:'bg-red-500/10 text-red-400 border-red-500/20',              label:'Invalid',     glow:'glow-red' },
  valid:            { dot:'bg-emerald-400', badge:'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label:'Valid',        glow:'glow-green' },
  connected:        { dot:'bg-emerald-400', badge:'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label:'Connected',   glow:'glow-green' },
  cloud_hosted:     { dot:'bg-sky-400',     badge:'bg-sky-500/10 text-sky-400 border-sky-500/20',             label:'Cloud',       glow:'glow-blue' },
  active:           { dot:'bg-emerald-400', badge:'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label:'Active',      glow:'glow-green' },
  placeholder:      { dot:'bg-amber-400',   badge:'bg-amber-500/10 text-amber-400 border-amber-500/20',       label:'Placeholder', glow:'' },
  partial:          { dot:'bg-amber-400',   badge:'bg-amber-500/10 text-amber-400 border-amber-500/20',       label:'Partial',     glow:'' },
  implemented:      { dot:'bg-emerald-400', badge:'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label:'Done',        glow:'glow-green' },
  not_implemented:  { dot:'bg-red-400',     badge:'bg-red-500/10 text-red-400 border-red-500/20',              label:'Missing',     glow:'' },
  running:          { dot:'bg-emerald-400', badge:'bg-emerald-500/10 text-emerald-400 border-emerald-500/20', label:'Running',     glow:'glow-green' },
};
const st = s => STATUS[s] || { dot:'bg-gray-400', badge:'bg-gray-500/10 text-gray-400 border-gray-500/20', label:s||'?', glow:'' };

/* ═══════════════════════════ Micro UI pieces ═══════════════════════════ */
function Dot({ status, ping = true }) {
  const c = st(status);
  return (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      {ping && <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-40 ${c.dot}`} />}
      <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${c.dot}`} />
    </span>
  );
}

function Badge({ status, className = '' }) {
  const c = st(status);
  return (
    <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full border ${c.badge} ${className}`}>
      <Dot status={status} ping={false} /> {c.label}
    </span>
  );
}

function AnimNum({ value, delay = 0 }) {
  const [show, setShow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setShow(true), delay); return () => clearTimeout(t); }, [delay]);
  return <span className={show ? 'anim-count-up inline-block' : 'opacity-0'}>{value}</span>;
}

/* ═══════════════ Tab bar ═══════════════ */
const TABS = [
  { id:'overview',       label:'Overview',       icon:Zap },
  { id:'infrastructure', label:'Infrastructure', icon:Server },
  { id:'langchain',      label:'LangChain',      icon:Link2 },
  { id:'langfuse',       label:'Langfuse',       icon:Eye },
  { id:'pipelines',      label:'Pipelines',      icon:GitBranch },
  { id:'agents',         label:'Agents',         icon:Brain },
  { id:'integration',    label:'Integration',    icon:Unplug },
  { id:'production',     label:'Production',     icon:BarChart3 },
  { id:'apikeys',        label:'API Keys',       icon:Key },
  { id:'connections',    label:'Connections',     icon:Network },
];

/* ═══════════════════════════ MAIN COMPONENT ═══════════════════════════ */
export default function LangfuseLangchainPage() {
  const [data, setData]             = useState(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);
  const [tab, setTab]               = useState('overview');
  const [selectedNode, setSelectedNode] = useState(null);
  const [activePipeline, setActivePipeline] = useState(null);
  const [filterCat, setFilterCat]   = useState('all');
  const [search, setSearch]         = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [countdown, setCountdown]   = useState(60);
  const [livePanel, setLivePanel]   = useState(false);
  const [liveData, setLiveData]     = useState(null);
  const [livePoll, setLivePoll]     = useState(true);

  /* ── Fetch ──────────────────────────────────────────── */
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const r = await fetch(`${API}/observability/agent-workflow`);
      const j = await r.json();
      if (j.success) { setData(j.data); setError(null); }
      else setError(j.error?.message || 'API error');
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const t = setInterval(() => {
      setCountdown(p => { if (p <= 1) { fetchData(); return 60; } return p - 1; });
    }, 1000);
    return () => clearInterval(t);
  }, [autoRefresh, fetchData]);

  /* ── Live activity polling (3s) ─────────────────────── */
  const fetchLiveActivity = useCallback(async () => {
    try {
      const r = await fetch(`${API}/observability/live-activity`);
      const j = await r.json();
      if (j.success) setLiveData(j.data);
    } catch (_) { /* best effort */ }
  }, []);

  useEffect(() => {
    if (!livePanel || !livePoll) return;
    fetchLiveActivity();
    const t = setInterval(fetchLiveActivity, 3000);
    return () => clearInterval(t);
  }, [livePanel, livePoll, fetchLiveActivity]);

  /* ── Derived data ───────────────────────────────────── */
  const filteredNodes = useMemo(() => {
    if (!data?.nodes) return [];
    let n = data.nodes;
    if (filterCat !== 'all') n = n.filter(x => x.category === filterCat);
    if (search.trim()) {
      const q = search.toLowerCase();
      n = n.filter(x => x.label.toLowerCase().includes(q) || x.description?.toLowerCase().includes(q) || x.type?.toLowerCase().includes(q));
    }
    return n;
  }, [data, filterCat, search]);

  const connCounts = useMemo(() => {
    if (!data?.edges) return {};
    const c = {};
    data.edges.forEach(e => { c[e.from] = (c[e.from] || 0) + 1; c[e.to] = (c[e.to] || 0) + 1; });
    return c;
  }, [data]);

  /* ── Loading state ──────────────────────────────────── */
  if (loading && !data) {
    return (
      <div className="min-h-screen bg-white/70 flex items-center justify-center">
        <div className="text-center anim-fade-up">
          <div className="relative mx-auto w-16 h-16 mb-6">
            <div className="absolute inset-0 rounded-full border-2 border-blue-500/30 animate-ping" />
            <div className="absolute inset-2 rounded-full border-2 border-blue-400/50 animate-pulse" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Network className="w-8 h-8 text-blue-400 animate-pulse" />
            </div>
          </div>
          <p className="text-gray-700 text-sm font-medium">Initializing Agent Topology…</p>
          <p className="text-gray-400 text-xs mt-1">Pinging services & models</p>
        </div>
      </div>
    );
  }

  /* ── Error state ────────────────────────────────────── */
  if (error && !data) {
    return (
      <div className="min-h-screen bg-white/70 flex items-center justify-center">
        <div className="text-center anim-scale-in max-w-md mx-auto px-6">
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 flex items-center justify-center mx-auto mb-4 glow-red">
            <XCircle className="w-8 h-8 text-red-400" />
          </div>
          <h2 className="text-gray-900 text-lg font-bold mb-2">Connection Failed</h2>
          <p className="text-gray-500 text-sm mb-1">Could not reach the backend API</p>
          <p className="text-red-400/80 text-xs font-mono bg-red-500/10 rounded-lg px-3 py-2 mb-6">{error}</p>
          <button onClick={fetchData} className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition-all hover:scale-105 active:scale-95">
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  /* ── Destructure ────────────────────────────────────── */
  const { nodes, edges, apiKeys, categories, pipelines, meta,
    infrastructure, langchain, langfuseSetup, integrationLayer, productionFeatures, liveDbStats } = data;

  const healthy = nodes.filter(n => ['healthy','always_on','configured','online','active','running','connected','cloud_hosted','valid'].includes(n.status)).length;
  const total   = nodes.length;
  const healthPct = Math.round((healthy / total) * 100);

  /* ═══════════════════════════ RENDER ═══════════════════════════ */
  return (
    <div className="min-h-screen bg-white/70 text-gray-900">

      {/* ═══════════ HERO HEADER ═══════════ */}
      <header className="relative overflow-hidden" style={{ background:'linear-gradient(135deg, rgba(30,64,175,0.22) 0%, rgba(37,99,235,0.18) 35%, rgba(5,150,105,0.16) 65%, rgba(16,185,129,0.12) 100%)' }}>
        {/* Decorative background */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--tw-gradient-stops))] from-blue-700/25 via-blue-600/10 to-transparent" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-200 h-100 bg-blue-600/15 rounded-full blur-3xl" />
        <div className="absolute inset-0 opacity-[0.06]" style={{
          backgroundImage:'linear-gradient(rgba(30,64,175,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(30,64,175,.12) 1px, transparent 1px)',
          backgroundSize:'60px 60px'
        }} />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-8">
          {/* Top row */}
          <div className="flex items-center justify-between mb-8 anim-fade-in">
            <Link to="/" className="flex items-center gap-2 text-gray-700 hover:text-gray-900 transition text-sm font-semibold">
              <ArrowLeft className="w-4 h-4" /> Back to KlugMed
            </Link>
            <div className="flex items-center gap-3">
              <button onClick={() => setAutoRefresh(p => !p)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${autoRefresh ? 'bg-emerald-500/25 text-emerald-700 border border-emerald-600/50' : 'bg-white/80 text-gray-700 border border-gray-400'}`}>
                {autoRefresh ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                {autoRefresh ? `Live · ${countdown}s` : 'Paused'}
              </button>
              <button onClick={() => { fetchData(); setCountdown(60); }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition-all hover:scale-105 active:scale-95">
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>
          </div>

          {/* Title block */}
          <div className="anim-fade-up" style={{ animationDelay:'.1s' }}>
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 rounded-xl bg-blue-700/25 border border-blue-700/40">
                <Network className="w-7 h-7 text-blue-700" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-gray-950">
                  Agent Workflow{' '}
                  <span className="bg-clip-text text-transparent bg-linear-to-r from-blue-700 via-violet-700 to-purple-700 grad-animate">
                    Dashboard
                  </span>
                </h1>
                <p className="text-gray-700 text-sm mt-0.5 font-semibold">LangChain Orchestration · Langfuse Observability · Live System Topology</p>
              </div>
            </div>
          </div>

          {/* Hero stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mt-6 anim-fade-up" style={{ animationDelay:'.2s' }}>
            {[
              { label:'AI Agents',   val:meta?.totalAgents||0,       icon:Brain,        color:'violet' },
              { label:'Services',    val:meta?.totalServices||0,     icon:Layers,       color:'sky' },
              { label:'AI Models',   val:meta?.totalModels||0,       icon:Cpu,          color:'blue' },
              { label:'Integrations',val:meta?.totalIntegrations||0, icon:Workflow,     color:'orange' },
              { label:'Healthy',     val:meta?.healthyCount||0,      icon:CheckCircle2, color:'emerald' },
              { label:'Issues',      val:meta?.degradedCount||0,     icon:AlertTriangle,color:'red' },
              { label:'Health',      val:`${healthPct}%`,            icon:Activity,     color:'cyan' },
            ].map((s, i) => {
              const cl = {
                violet:'from-violet-500/30 to-violet-600/15 border-violet-600/40 text-violet-700',
                sky:   'from-sky-500/30 to-sky-600/15 border-sky-600/40 text-sky-700',
                blue:  'from-blue-500/30 to-blue-600/15 border-blue-600/40 text-blue-700',
                orange:'from-orange-500/30 to-orange-600/15 border-orange-600/40 text-orange-700',
                emerald:'from-emerald-500/30 to-emerald-600/15 border-emerald-600/40 text-emerald-700',
                red:   'from-red-500/30 to-red-600/15 border-red-600/40 text-red-700',
                cyan:  'from-cyan-500/30 to-cyan-600/15 border-cyan-600/40 text-cyan-700',
              }[s.color];
              return (
                <div key={s.label} className={`rounded-xl border bg-linear-to-br ${cl} p-3 card-hover anim-scale-in`} style={{ animationDelay:`${.25+i*.06}s` }}>
                  <s.icon className="w-4 h-4 mb-2 opacity-70" />
                  <p className="text-xl font-black"><AnimNum value={s.val} delay={300+i*80} /></p>
                  <p className="text-[10px] text-gray-700 font-bold mt-0.5">{s.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* ═══════════ TAB NAV ═══════════ */}
      <nav className="sticky top-0 z-50 glass-light border-b border-gray-300 shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex gap-1 overflow-x-auto py-2">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  tab === t.id ? 'bg-blue-700 text-white shadow-lg shadow-blue-600/30' : 'text-gray-700 hover:text-gray-900 hover:bg-white/80'
                }`}>
                <t.icon className="w-3.5 h-3.5" /> {t.label}
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* ═══════════ CONTENT ═══════════ */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8">

        {/* ─── OVERVIEW ─── */}
        {tab === 'overview' && <OverviewTab {...{ nodes, edges, pipelines, healthPct, meta, liveDbStats, setTab, setActivePipeline, ICON_MAP }} />}

        {/* ─── INFRASTRUCTURE ─── */}
        {tab === 'infrastructure' && infrastructure && <InfrastructureTab infrastructure={infrastructure} />}

        {/* ─── LANGCHAIN ─── */}
        {tab === 'langchain' && langchain && <LangchainTab langchain={langchain} />}

        {/* ─── LANGFUSE ─── */}
        {tab === 'langfuse' && langfuseSetup && <LangfuseTab langfuseSetup={langfuseSetup} />}

        {/* ─── PIPELINES ─── */}
        {tab === 'pipelines' && pipelines && (
          <PipelinesTab pipelines={pipelines} nodes={nodes} activePipeline={activePipeline} setActivePipeline={setActivePipeline} />
        )}

        {/* ─── AGENTS ─── */}
        {tab === 'agents' && (
          <AgentsTab {...{ nodes, filteredNodes, edges, categories, filterCat, setFilterCat, search, setSearch, selectedNode, setSelectedNode, connCounts }} />
        )}

        {/* ─── INTEGRATION ─── */}
        {tab === 'integration' && integrationLayer && <IntegrationTab integrationLayer={integrationLayer} />}

        {/* ─── PRODUCTION ─── */}
        {tab === 'production' && productionFeatures && <ProductionTab productionFeatures={productionFeatures} />}

        {/* ─── API KEYS ─── */}
        {tab === 'apikeys' && apiKeys && <ApiKeysTab apiKeys={apiKeys} />}

        {/* ─── CONNECTIONS ─── */}
        {tab === 'connections' && (
          <ConnectionsTab edges={edges} nodes={nodes} setSelectedNode={setSelectedNode} setTab={setTab} />
        )}
      </main>

      {/* ═══════════ FLOATING LIVE ACTIVITY BUTTON ═══════════ */}
      <button onClick={() => { setLivePanel(p => !p); }}
        className={`fixed bottom-6 right-6 z-60 flex items-center gap-2 px-4 py-3 rounded-2xl text-sm font-bold shadow-2xl transition-all hover:scale-105 active:scale-95 ${
          livePanel ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-linear-to-r from-emerald-600 to-cyan-600 text-white'
        }`}>
        {livePanel ? <><XIcon className="w-4 h-4" /> Close</> : <><Radio className="w-4 h-4 animate-pulse" /> Live Activity</>}
      </button>

      {/* ═══════════ LIVE ACTIVITY PANEL (SLIDE-OUT) ═══════════ */}
      {livePanel && <LiveActivityPanel liveData={liveData} livePoll={livePoll} setLivePoll={setLivePoll} onClose={() => setLivePanel(false)} />}

      {/* ═══════════ FOOTER ═══════════ */}
      <footer className="border-t border-gray-200 py-6 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-gray-400">
          <p>KlugMed · Agent Workflow Dashboard · {meta?.timestamp ? new Date(meta.timestamp).toLocaleString() : '—'}</p>
          <div className="flex items-center gap-4">
            <Link to="/endpoints" className="hover:text-gray-500 transition">API Endpoints</Link>
            <Link to="/" className="hover:text-gray-500 transition">Home</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════════════
   SUB-SECTION COMPONENTS — each tab is its own component for clarity
   ════════════════════════════════════════════════════════════════════════ */

/* ─────────── OVERVIEW ─────────── */
function OverviewTab({ nodes, edges, pipelines, healthPct, meta, liveDbStats, setTab, setActivePipeline, ICON_MAP }) {
  return (
    <div className="space-y-8 anim-fade-up">
      {/* Health ring + key services */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 flex items-center justify-center">
          <div className="relative w-48 h-48 anim-scale-in">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
              <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(0,0,0,.05)" strokeWidth="8" />
              <circle cx="60" cy="60" r="52" fill="none"
                stroke={healthPct >= 80 ? '#10b981' : healthPct >= 50 ? '#f59e0b' : '#ef4444'}
                strokeWidth="8" strokeLinecap="round"
                strokeDasharray={`${healthPct * 3.267} 326.7`}
                className="transition-all duration-1000" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <p className="text-4xl font-black">{healthPct}%</p>
              <p className="text-xs text-gray-400">System Health</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          {/* Key service cards */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            {[
              { label:'Conversation Orchestrator', tech:'Ollama Mistral',          id:'conversation_orchestrator' },
              { label:'Prescription OCR',          tech:'Gemini 6-model fallback', id:'prescription_ocr' },
              { label:'Symptom Consultation',      tech:'Ollama NLP',              id:'symptom_consult' },
              { label:'Safety Agent',              tech:'Drug interaction check',  id:'safety_agent' },
              { label:'MongoDB Atlas',             tech:'Primary datastore',       id:'mongodb' },
              { label:'AI Avatar',                 tech:'Lip-sync + TTS',          id:'ai_avatar' },
            ].map((s, i) => {
              const node = nodes.find(n => n.id === s.id);
              return (
                <div key={s.label} className="rounded-xl border border-gray-200 bg-white/50 p-3.5 card-hover anim-slide-r" style={{ animationDelay:`${i*.08}s` }}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-gray-800">{s.label}</span>
                    <Dot status={node?.status} />
                  </div>
                  <p className="text-[10px] text-gray-400">{s.tech}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <Badge status={node?.status} />
                    {node?.latency != null && <span className="text-[10px] text-gray-300 font-mono">{node.latency}ms</span>}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Live DB stats row */}
          {liveDbStats && (
            <div className="rounded-xl border border-emerald-500/15 bg-emerald-500/3 p-3 anim-fade-up" style={{ animationDelay:'.4s' }}>
              <div className="flex items-center gap-2 mb-2">
                <Database className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[10px] text-emerald-400/70 font-bold uppercase tracking-wider">Live Database</span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                {[
                  { label:'Medicines', val:liveDbStats.medicines },
                  { label:'Orders',    val:liveDbStats.orders },
                  { label:'Users',     val:liveDbStats.users },
                  { label:'Sessions',  val:liveDbStats.sessions },
                  { label:'Rx',        val:liveDbStats.prescriptions },
                  { label:'Logs',      val:liveDbStats.agentLogs },
                  { label:'Feedback',  val:liveDbStats.feedback },
                ].map(s => (
                  <div key={s.label} className="text-center">
                    <p className="text-sm font-black text-emerald-300">{s.val}</p>
                    <p className="text-[8px] text-gray-400">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pipelines quick list */}
      <div>
        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-wider mb-3 flex items-center gap-2">
          <GitBranch className="w-4 h-4 text-blue-400" /> Core Pipelines
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {pipelines?.map((p, i) => (
            <button key={p.id} onClick={() => { setTab('pipelines'); setActivePipeline(p); }}
              className="text-left rounded-xl border border-gray-200 bg-white/50 p-4 card-hover group anim-fade-up" style={{ animationDelay:`${.1+i*.08}s` }}>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: p.color }} />
                <h4 className="text-sm font-bold text-gray-800 group-hover:text-gray-900">{p.label}</h4>
              </div>
              <p className="text-[11px] text-gray-400 leading-relaxed">{p.description}</p>
              <div className="flex items-center gap-1 mt-3">
                {p.steps.slice(0, 5).map((sid, si) => {
                  const nd = nodes.find(n => n.id === sid);
                  const Ic = ICON_MAP[nd?.icon] || Activity;
                  return (
                    <div key={si} className="flex items-center gap-1">
                      <div className="p-1 rounded bg-white/60"><Ic className="w-3 h-3 text-gray-500" /></div>
                      {si < Math.min(4, p.steps.length - 1) && <ArrowRight className="w-2.5 h-2.5 text-gray-300" />}
                    </div>
                  );
                })}
                {p.steps.length > 5 && <span className="text-[10px] text-gray-400 ml-1">+{p.steps.length - 5}</span>}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Topology edge-count banner */}
      <div className="rounded-xl border border-gray-200 bg-white/50 p-5 anim-fade-up" style={{ animationDelay:'.3s' }}>
        <div className="flex items-center gap-4">
          <Network className="w-6 h-6 text-blue-400 shrink-0" />
          <div>
            <p className="text-sm font-bold">{edges.length} Active Connections</p>
            <p className="text-xs text-gray-400">between {nodes.length} nodes spanning agents, services, models & integrations</p>
          </div>
          <button onClick={() => setTab('connections')} className="ml-auto px-3 py-1.5 bg-white/60 hover:bg-white/70 rounded-lg text-[11px] font-semibold text-gray-500 hover:text-gray-900 transition">
            View All →
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─────────── INFRASTRUCTURE ─────────── */
function InfrastructureTab({ infrastructure }) {
  return (
    <div className="space-y-6 anim-fade-up">
      <div className="mb-2">
        <h2 className="text-xl font-black flex items-center gap-2"><Server className="w-6 h-6 text-blue-400" /> System Infrastructure</h2>
        <p className="text-gray-400 text-sm mt-1">Runtime environment, databases, storage & deployment</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Backend */}
        <div className="rounded-2xl border border-gray-200 bg-white/50 p-5 card-hover anim-scale-in">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-blue-500/10"><Monitor className="w-5 h-5 text-blue-400" /></div>
            <div>
              <h3 className="text-sm font-bold">Backend Runtime</h3>
              <Badge status="running" />
            </div>
          </div>
          <div className="space-y-2.5 text-xs">
            {[
              ['Runtime',     infrastructure.backend.runtime],
              ['Framework',   infrastructure.backend.framework],
              ['Port',        infrastructure.backend.port],
              ['Environment', infrastructure.backend.env],
              ['Uptime',      `${Math.floor(infrastructure.backend.uptime/3600)}h ${Math.floor((infrastructure.backend.uptime%3600)/60)}m`],
            ].map(([k,v]) => (
              <div key={k} className="flex justify-between"><span className="text-gray-400">{k}</span><span className="font-mono font-medium text-gray-700">{v}</span></div>
            ))}
          </div>
        </div>

        {/* Memory */}
        <div className="rounded-2xl border border-gray-200 bg-white/50 p-5 card-hover anim-scale-in" style={{ animationDelay:'.1s' }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-violet-500/10"><Gauge className="w-5 h-5 text-violet-400" /></div>
            <h3 className="text-sm font-bold">Memory Usage</h3>
          </div>
          {(() => {
            const m = infrastructure.backend.memory;
            const pct = Math.round((m.heapUsed / m.heapTotal) * 100);
            return (
              <div className="space-y-3">
                <div className="h-3 bg-white/60 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full transition-all duration-1000 ${pct>80?'bg-red-500':pct>60?'bg-amber-500':'bg-violet-500'}`} style={{ width:`${pct}%` }} />
                </div>
                <div className="flex justify-between text-[11px]">
                  <span className="text-gray-400">Heap: {m.heapUsed} / {m.heapTotal} MB</span>
                  <span className="font-bold text-violet-400">{pct}%</span>
                </div>
                <div className="text-xs text-gray-400">RSS: <span className="text-gray-500 font-mono">{m.rss} MB</span></div>
              </div>
            );
          })()}
        </div>

        {/* Deployment */}
        <div className="rounded-2xl border border-gray-200 bg-white/50 p-5 card-hover anim-scale-in" style={{ animationDelay:'.2s' }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-sky-500/10"><Container className="w-5 h-5 text-sky-400" /></div>
            <h3 className="text-sm font-bold">Deployment</h3>
          </div>
          <div className="space-y-2.5 text-xs">
            {[
              ['Current',     infrastructure.deployment.type],
              ['Recommended', infrastructure.deployment.recommended],
              ['API Gateway', infrastructure.deployment.apiGateway],
            ].map(([k,v]) => (
              <div key={k}><span className="text-gray-400 text-[10px] uppercase tracking-wider">{k}</span><p className="text-gray-700 font-medium mt-0.5">{v}</p></div>
            ))}
          </div>
        </div>
      </div>

      {/* Databases */}
      <div>
        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-wider mb-3 flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-400" /> Databases
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {Object.entries(infrastructure.database).map(([k, db], i) => (
            <div key={k} className="rounded-xl border border-gray-200 bg-white/50 p-4 card-hover anim-slide-r" style={{ animationDelay:`${i*.08}s` }}>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold text-gray-800">{db.name}</h4>
                <Badge status={db.status} />
              </div>
              {db.database && <p className="text-[10px] text-gray-400 font-mono">{db.database}</p>}
              {db.note && <p className="text-[10px] text-gray-300 italic mt-1">{db.note}</p>}
              {db.required && <span className="text-[9px] bg-amber-500/15 text-amber-400 border border-amber-500/25 px-1.5 py-0.5 rounded-full font-bold mt-1 inline-block">REQUIRED</span>}
            </div>
          ))}
        </div>
      </div>

      {/* Storage */}
      <div className="rounded-xl border border-gray-200 bg-white/50 p-4 anim-fade-up" style={{ animationDelay:'.2s' }}>
        <div className="flex items-center gap-2 mb-3">
          <HardDrive className="w-4 h-4 text-gray-400" />
          <h4 className="text-xs font-bold text-gray-600">Storage Paths</h4>
        </div>
        <div className="flex flex-wrap gap-3">
          {Object.entries(infrastructure.storage).map(([k, s]) => (
            <div key={k} className="bg-white/60 rounded-lg px-3 py-2 text-xs">
              <span className="font-mono text-gray-600">{s.path}</span>
              <span className="text-gray-400 ml-2">({s.types.join(', ')})</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────── LANGCHAIN ─────────── */
function LangchainTab({ langchain }) {
  return (
    <div className="space-y-6 anim-fade-up">
      <div className="mb-2">
        <h2 className="text-xl font-black flex items-center gap-2"><Link2 className="w-6 h-6 text-violet-400" /> LangChain — Agent Orchestration</h2>
        <p className="text-gray-400 text-sm mt-1">LLM providers, agent tools, memory, chains & prompt management</p>
      </div>

      {/* LLM Providers */}
      <div>
        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-wider mb-3">LLM Providers</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {langchain.coreSetup.llmProviders.map((p, i) => (
            <div key={p.name} className="rounded-2xl border border-gray-200 bg-white/50 p-5 card-hover anim-scale-in" style={{ animationDelay:`${i*.1}s` }}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-lg bg-blue-500/10"><Cpu className="w-4 h-4 text-blue-400" /></div>
                  <h4 className="text-sm font-bold">{p.name}</h4>
                </div>
                <Badge status={p.status === 'active' ? 'healthy' : p.status} />
              </div>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between"><span className="text-gray-400">Type</span><span className="text-gray-700 capitalize font-medium">{p.type}</span></div>
                {p.model && <div className="flex justify-between"><span className="text-gray-400">Model</span><span className="font-mono text-gray-700">{p.model}</span></div>}
                {p.url && <div className="flex justify-between"><span className="text-gray-400">URL</span><span className="font-mono text-gray-500 text-[10px]">{p.url}</span></div>}
                {p.latency != null && <div className="flex justify-between"><span className="text-gray-400">Latency</span><span className="font-mono text-emerald-400">{p.latency}ms</span></div>}
                {p.models && <div className="flex justify-between"><span className="text-gray-400">Models</span><span className="text-gray-700">{p.models} available</span></div>}
                {p.fallbackChain && <span className="text-[10px] bg-blue-500/15 text-blue-400 border border-blue-500/25 px-2 py-0.5 rounded-full font-bold inline-block mt-1">6-MODEL FALLBACK</span>}
                {p.note && <p className="text-[10px] text-gray-400 italic mt-1">{p.note}</p>}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Agent Tools */}
      <div>
        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-wider mb-3">Agent Tools ({langchain.coreSetup.agentArchitecture.tools.length})</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {langchain.coreSetup.agentArchitecture.tools.map((t, i) => (
            <div key={t.name} className="rounded-xl border border-gray-200 bg-white/50 p-4 card-hover anim-slide-r" style={{ animationDelay:`${i*.06}s` }}>
              <div className="flex items-center gap-2 mb-2">
                <Settings className="w-4 h-4 text-violet-400 shrink-0" />
                <h4 className="text-xs font-bold text-gray-800">{t.name}</h4>
                {t.fileFound != null && (t.fileFound
                  ? <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                  : <XCircle className="w-3 h-3 text-red-400 shrink-0" />)}
              </div>
              <p className="text-[10px] text-gray-400 leading-relaxed">{t.description}</p>
              <p className="text-[10px] font-mono text-blue-400/70 mt-2">{t.file}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Memory + Chains */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-gray-200 bg-white/50 p-5 anim-fade-up">
          <div className="flex items-center gap-2 mb-3">
            <Database className="w-4 h-4 text-emerald-400" />
            <h4 className="text-sm font-bold">Agent Memory</h4>
            <Badge status="healthy" />
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between"><span className="text-gray-400">Type</span><span className="text-gray-700">{langchain.coreSetup.agentArchitecture.memory.type}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">File</span><span className="font-mono text-blue-400/70 text-[10px]">{langchain.coreSetup.agentArchitecture.memory.file}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Persistent</span><span className="text-emerald-400 font-bold">{langchain.coreSetup.agentArchitecture.memory.persistent ? 'Yes' : 'No'}</span></div>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white/50 p-5 anim-fade-up" style={{ animationDelay:'.1s' }}>
          <div className="flex items-center gap-2 mb-3">
            <GitBranch className="w-4 h-4 text-indigo-400" />
            <h4 className="text-sm font-bold">Chains & Workflows</h4>
          </div>
          <div className="space-y-2">
            {langchain.coreSetup.agentArchitecture.chains.map((c, i) => (
              <div key={i} className="text-[11px] font-mono text-gray-500 bg-white/60 rounded-lg px-3 py-2 border border-gray-200">{c}</div>
            ))}
          </div>
        </div>
      </div>

      {/* Prompt Management */}
      <div className="rounded-xl border border-gray-200 bg-white/50 p-5 anim-fade-up">
        <div className="flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4 text-amber-400" />
          <h4 className="text-sm font-bold">Prompt Management</h4>
          <Badge status={langchain.coreSetup.promptManagement.versioning ? 'healthy' : 'degraded'} />
        </div>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between"><span className="text-gray-400">Location</span><span className="text-gray-700">{langchain.coreSetup.promptManagement.location}</span></div>
          <div className="flex justify-between"><span className="text-gray-400">Versioning</span>
            <span className={langchain.coreSetup.promptManagement.versioning ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
              {langchain.coreSetup.promptManagement.versioning ? 'Enabled' : 'Not Enabled'}
            </span>
          </div>
          {langchain.coreSetup.promptManagement.note && <p className="text-[10px] text-amber-400/60 italic">{langchain.coreSetup.promptManagement.note}</p>}
          <div className="flex flex-wrap gap-2 mt-2">
            {['systemPrompt','ocrPrompt','symptomPrompt'].map(k => langchain.coreSetup.promptManagement[k] && (
              <span key={k} className="text-[10px] font-mono bg-white/60 text-gray-500 px-2 py-0.5 rounded border border-gray-200">{langchain.coreSetup.promptManagement[k]}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Production Readiness */}
      <div>
        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-wider mb-3">Production Readiness</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Object.entries(langchain.production).map(([k, v], i) => {
            const labels = { errorHandling:'Error Handling', tokenTracking:'Token Tracking', loggingHooks:'Logging Hooks', asyncSupport:'Async Support', retries:'Retries/Fallback' };
            return (
              <div key={k} className="rounded-xl border border-gray-200 bg-white/50 p-4 anim-scale-in" style={{ animationDelay:`${i*.06}s` }}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-700">{labels[k] || k}</span>
                  {v.implemented ? <CheckCircle2 className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 text-amber-400" />}
                </div>
                <p className="text-[10px] text-gray-400 leading-relaxed">{v.details || v.note}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ─────────── LANGFUSE ─────────── */
function LangfuseTab({ langfuseSetup }) {
  return (
    <div className="space-y-6 anim-fade-up">
      <div className="mb-2">
        <h2 className="text-xl font-black flex items-center gap-2"><Eye className="w-6 h-6 text-indigo-400" /> Langfuse — Observability</h2>
        <p className="text-gray-400 text-sm mt-1">Platform configuration, SDK status & instrumentation tracking</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Platform */}
        <div className="rounded-2xl border border-gray-200 bg-white/50 p-5 card-hover anim-scale-in">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-indigo-500/10"><Globe className="w-5 h-5 text-indigo-400" /></div>
            <div><h3 className="text-sm font-bold">Platform</h3><Badge status={langfuseSetup.platform.status} /></div>
          </div>
          <div className="space-y-2.5 text-xs">
            {[['Server',langfuseSetup.platform.server],['Type',langfuseSetup.platform.type],['Database',langfuseSetup.platform.database]].map(([k,v]) => (
              <div key={k} className="flex justify-between"><span className="text-gray-400">{k}</span><span className="text-gray-600 font-mono text-[10px] capitalize">{v}</span></div>
            ))}
          </div>
        </div>

        {/* Keys */}
        <div className="rounded-2xl border border-gray-200 bg-white/50 p-5 card-hover anim-scale-in" style={{ animationDelay:'.1s' }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-amber-500/10"><Key className="w-5 h-5 text-amber-400" /></div>
            <h3 className="text-sm font-bold">Environment Keys</h3>
          </div>
          <div className="space-y-2.5 text-xs">
            {[['Public Key',langfuseSetup.keys.publicKey],['Secret Key',langfuseSetup.keys.secretKey],['Base URL',langfuseSetup.keys.baseUrl]].map(([k,v]) => (
              <div key={k} className="flex justify-between gap-2">
                <span className="text-gray-400 shrink-0">{k}</span>
                <span className={`font-mono text-[10px] text-right ${v?.includes?.('✓')?'text-emerald-400':v?.includes?.('✗')?'text-red-400':'text-gray-500'}`}>{v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* SDK */}
        <div className="rounded-2xl border border-gray-200 bg-white/50 p-5 card-hover anim-scale-in" style={{ animationDelay:'.2s' }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="p-2 rounded-lg bg-sky-500/10"><Box className="w-5 h-5 text-sky-400" /></div>
            <div><h3 className="text-sm font-bold">SDK Status</h3><Badge status={langfuseSetup.sdk.installed ? 'healthy' : 'placeholder'} /></div>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between"><span className="text-gray-400">Package</span><span className="font-mono text-gray-600">{langfuseSetup.sdk.package}</span></div>
            <div className="flex justify-between"><span className="text-gray-400">Installed</span>
              <span className={langfuseSetup.sdk.installed?'text-emerald-400 font-bold':'text-amber-400 font-bold'}>{langfuseSetup.sdk.installed?'Yes':'No'}</span>
            </div>
            <p className="font-mono text-[10px] text-blue-400/60">{langfuseSetup.sdk.currentFile}</p>
            {langfuseSetup.sdk.note && <p className="text-[10px] text-amber-400/50 italic">{langfuseSetup.sdk.note}</p>}
          </div>
        </div>
      </div>

      {/* Instrumentation table */}
      <div>
        <h3 className="text-sm font-bold text-gray-600 uppercase tracking-wider mb-3">Instrumentation Tracking</h3>
        <div className="rounded-xl border border-gray-200 overflow-hidden anim-fade-up" style={{ animationDelay:'.1s' }}>
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-white/60">
                <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-wider">Feature</th>
                <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-wider">Via</th>
              </tr>
            </thead>
            <tbody>
              {langfuseSetup.instrumentation.tracking.map((t, i) => (
                <tr key={i} className="border-t border-gray-200 hover:bg-white/50 transition">
                  <td className="px-4 py-2.5 font-medium text-gray-700">{t.feature}</td>
                  <td className="px-4 py-2.5"><Badge status={t.status==='tracked'||t.status==='logged'?'healthy':t.status} /></td>
                  <td className="px-4 py-2.5 text-gray-400 font-mono text-[10px]">{t.via||t.note||'—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ─────────── PIPELINES ─────────── */
function PipelinesTab({ pipelines, nodes, activePipeline, setActivePipeline }) {
  return (
    <div className="space-y-6 anim-fade-up">
      <div className="mb-2">
        <h2 className="text-xl font-black flex items-center gap-2"><GitBranch className="w-6 h-6 text-emerald-400" /> Data Pipelines</h2>
        <p className="text-gray-400 text-sm mt-1">End-to-end data flows through agents, models & services</p>
      </div>

      <div className="space-y-4">
        {pipelines.map((p, pi) => {
          const isActive = activePipeline?.id === p.id;
          const stepsData = p.steps.map(s => nodes.find(n => n.id === s)).filter(Boolean);
          return (
            <div key={p.id} className={`rounded-2xl border p-5 transition-all duration-300 card-hover anim-fade-up ${isActive?'border-blue-500/30 bg-blue-500/5':'border-gray-200 bg-white/50'}`} style={{ animationDelay:`${pi*.08}s` }}>
              <button className="w-full text-left" onClick={() => setActivePipeline(isActive ? null : p)}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-4 h-4 rounded-full border-2" style={{ borderColor:p.color, backgroundColor:isActive?p.color:'transparent' }} />
                    <div>
                      <h3 className="text-sm font-bold text-gray-800">{p.label}</h3>
                      <p className="text-[11px] text-gray-400 mt-0.5">{p.description}</p>
                    </div>
                  </div>
                  <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${isActive?'rotate-180':''}`} />
                </div>
              </button>
              {isActive && (
                <div className="mt-5 anim-fade-up">
                  <div className="flex items-center gap-2 flex-wrap py-3">
                    {stepsData.map((step, si) => {
                      const Icon = ICON_MAP[step.icon] || Activity;
                      const sc = st(step.status);
                      return (
                        <div key={step.id} className="flex items-center gap-2 anim-scale-in" style={{ animationDelay:`${si*.1}s` }}>
                          <div className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${sc.glow}`} style={{ borderColor:p.color+'30', background:p.color+'08' }}>
                            <div className="p-1.5 rounded-lg" style={{ background:p.color+'20' }}>
                              <Icon className="w-4 h-4" style={{ color:p.color }} />
                            </div>
                            <div>
                              <p className="text-[11px] font-bold text-gray-800">{step.label}</p>
                              <p className="text-[9px] text-gray-400 uppercase">{step.type}</p>
                            </div>
                            <Dot status={step.status} />
                          </div>
                          {si < stepsData.length - 1 && (
                            <ArrowRight className="w-4 h-4 anim-float shrink-0" style={{ color:p.color, animationDelay:`${si*.2}s` }} />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────── AGENTS ─────────── */
function AgentsTab({ nodes, filteredNodes, edges, categories, filterCat, setFilterCat, search, setSearch, selectedNode, setSelectedNode, connCounts }) {
  return (
    <div className="space-y-6 anim-fade-up">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-2">
        <div>
          <h2 className="text-xl font-black flex items-center gap-2"><Brain className="w-6 h-6 text-violet-400" /> All Agents & Services</h2>
          <p className="text-gray-400 text-sm mt-1">{nodes.length} total nodes in the system</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search agents…"
            className="pl-9 pr-4 py-2 bg-white/60 border border-gray-200 rounded-xl text-xs text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-blue-500/50 w-64" />
        </div>
      </div>

      {/* Category pills */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilterCat('all')} className={`text-[11px] px-3 py-1.5 rounded-full font-bold transition ${filterCat==='all'?'bg-blue-600 text-white':'bg-white/60 text-gray-500 hover:bg-white/70'}`}>
          All ({nodes.length})
        </button>
        {categories?.map(c => {
          const cnt = nodes.filter(n => n.category === c.id).length;
          if (!cnt) return null;
          return (
            <button key={c.id} onClick={() => setFilterCat(c.id)}
              className={`text-[11px] px-3 py-1.5 rounded-full font-bold transition flex items-center gap-1.5 ${filterCat===c.id?'text-white':'bg-white/60 text-gray-500 hover:bg-white/70'}`}
              style={filterCat===c.id?{ backgroundColor:c.color }:{}}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor:c.color }} /> {c.label} ({cnt})
            </button>
          );
        })}
      </div>

      {/* Grid + detail */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={selectedNode ? 'lg:col-span-2' : 'lg:col-span-3'}>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredNodes.map((node, i) => {
              const Icon = ICON_MAP[node.icon] || Activity;
              const c = st(node.status);
              const tc = { agent:'border-l-violet-500', service:'border-l-sky-500', model:'border-l-blue-500', integration:'border-l-orange-500', datastore:'border-l-emerald-500', observability:'border-l-indigo-500', human:'border-l-purple-500', entry:'border-l-gray-500' };
              const sel = selectedNode?.id === node.id;
              return (
                <button key={node.id} onClick={() => setSelectedNode(sel ? null : node)}
                  className={`w-full text-left rounded-xl border-l-4 border border-gray-200 bg-white/50 p-4 card-hover anim-scale-in ${tc[node.type]||'border-l-gray-500'} ${sel?'ring-1 ring-blue-500 bg-blue-500/5':''}`}
                  style={{ animationDelay:`${i*.04}s` }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`p-2 rounded-lg bg-white/60 ${c.glow}`}><Icon className="w-4 h-4 text-gray-600" /></div>
                      <div className="min-w-0">
                        <h4 className="text-sm font-bold text-gray-800 truncate">{node.label}</h4>
                        <span className="text-[10px] text-gray-400 uppercase tracking-wider font-medium">{node.type}</span>
                      </div>
                    </div>
                    <Dot status={node.status} />
                  </div>
                  <p className="mt-2 text-[11px] text-gray-400 line-clamp-2 leading-relaxed">{node.description}</p>
                  <div className="mt-3 flex items-center justify-between">
                    <Badge status={node.status} />
                    {node.latency != null && <span className="text-[10px] text-gray-400 font-mono">{node.latency}ms</span>}
                  </div>
                  {connCounts[node.id] > 0 && (
                    <div className="mt-2 text-[10px] text-gray-300 flex items-center gap-1"><GitBranch className="w-3 h-3" /> {connCounts[node.id]} connections</div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Detail panel */}
        {selectedNode && (
          <div className="lg:col-span-1 sticky top-20 anim-slide-r self-start">
            <div className="rounded-2xl border border-gray-200 bg-white/55 p-5 space-y-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-xl bg-white/60 ${st(selectedNode.status).glow}`}>
                    {(() => { const I = ICON_MAP[selectedNode.icon] || Activity; return <I className="w-6 h-6 text-gray-700" />; })()}
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-gray-900">{selectedNode.label}</h3>
                    <span className="text-[10px] text-gray-400 uppercase tracking-wider">{selectedNode.type} · {selectedNode.category}</span>
                  </div>
                </div>
                <button onClick={() => setSelectedNode(null)} className="text-gray-400 hover:text-gray-900 text-xl leading-none">&times;</button>
              </div>
              <p className="text-xs text-gray-500">{selectedNode.description}</p>
              <div className="grid grid-cols-2 gap-2">
                <div className="bg-white/60 rounded-lg p-3"><p className="text-[10px] text-gray-400 uppercase">Status</p><Badge status={selectedNode.status} className="mt-1" /></div>
                {selectedNode.latency != null && (
                  <div className="bg-white/60 rounded-lg p-3"><p className="text-[10px] text-gray-400 uppercase">Latency</p><p className="text-sm font-bold text-gray-800 mt-1">{selectedNode.latency}ms</p></div>
                )}
              </div>
              {selectedNode.techStack && <div className="bg-white/60 rounded-lg p-3"><p className="text-[10px] text-gray-400 uppercase mb-1">Tech Stack</p><p className="text-xs text-gray-600">{selectedNode.techStack}</p></div>}
              {selectedNode.file && (
                <div className="bg-white/60 rounded-lg p-3">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-[10px] text-gray-400 uppercase">Source</p>
                    {selectedNode.fileFound != null && (selectedNode.fileFound
                      ? <span className="text-[9px] text-emerald-400 font-bold flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Found</span>
                      : <span className="text-[9px] text-red-400 font-bold flex items-center gap-1"><XCircle className="w-3 h-3" /> Missing</span>)}
                  </div>
                  <p className="text-[11px] font-mono text-blue-400">{selectedNode.file}</p>
                </div>
              )}
              {selectedNode.liveCount != null && (
                <div className="bg-white/60 rounded-lg p-3"><p className="text-[10px] text-gray-400 uppercase mb-1">Live Count</p><p className="text-lg font-black text-emerald-400">{selectedNode.liveCount}</p></div>
              )}
              {/* Incoming */}
              {edges.filter(e => e.to === selectedNode.id).length > 0 && (
                <div>
                  <p className="text-[10px] text-gray-400 uppercase font-bold mb-2">← Incoming</p>
                  {edges.filter(e => e.to === selectedNode.id).map((e, i) => (
                    <div key={i} className="flex items-center gap-2 text-[11px] text-gray-500 bg-white/60 rounded-lg px-3 py-1.5 mb-1">
                      <span className="font-medium text-gray-600">{nodes.find(n => n.id === e.from)?.label}</span>
                      <ArrowRight className="w-3 h-3 text-gray-300" />
                      <span className="text-gray-400">{e.label}</span>
                    </div>
                  ))}
                </div>
              )}
              {/* Outgoing */}
              {edges.filter(e => e.from === selectedNode.id).length > 0 && (
                <div>
                  <p className="text-[10px] text-gray-400 uppercase font-bold mb-2">→ Outgoing</p>
                  {edges.filter(e => e.from === selectedNode.id).map((e, i) => (
                    <div key={i} className="flex items-center gap-2 text-[11px] text-gray-500 bg-white/60 rounded-lg px-3 py-1.5 mb-1">
                      <span className="text-gray-400">{e.label}</span>
                      <ArrowRight className="w-3 h-3 text-gray-300" />
                      <span className="font-medium text-gray-600">{nodes.find(n => n.id === e.to)?.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────── INTEGRATION ─────────── */
function IntegrationTab({ integrationLayer }) {
  return (
    <div className="space-y-6 anim-fade-up">
      <div className="mb-2">
        <h2 className="text-xl font-black flex items-center gap-2"><Unplug className="w-6 h-6 text-cyan-400" /> Integration Layer</h2>
        <p className="text-gray-400 text-sm mt-1">How agents connect to Langfuse observability</p>
      </div>

      <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-5 anim-scale-in">
        <p className="text-[10px] text-cyan-400/60 uppercase tracking-wider font-bold mb-1">Data Flow</p>
        <p className="text-sm font-mono font-bold text-cyan-300">{integrationLayer.flow}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {integrationLayer.components.map((c, i) => (
          <div key={i} className="rounded-xl border border-gray-200 bg-white/50 p-4 card-hover anim-slide-r" style={{ animationDelay:`${i*.06}s` }}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <h4 className="text-xs font-bold text-gray-800">{c.name}</h4>
                {c.fileFound != null && (c.fileFound
                  ? <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  : <XCircle className="w-3 h-3 text-red-400" />)}
              </div>
              <Badge status={c.status} />
            </div>
            <p className="text-[10px] text-gray-400 leading-relaxed">{c.description}</p>
            <p className="text-[10px] font-mono text-blue-400/60 mt-2">{c.file}</p>
          </div>
        ))}
      </div>

      {integrationLayer.missing?.length > 0 && (
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-5 anim-fade-up">
          <div className="flex items-center gap-2 mb-3">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <h4 className="text-sm font-bold text-amber-300">Missing / TODO</h4>
          </div>
          <ul className="space-y-2">
            {integrationLayer.missing.map((m, i) => (
              <li key={i} className="text-xs text-amber-200/70 flex items-start gap-2">
                <span className="text-amber-400 mt-0.5 shrink-0">●</span> {m}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ─────────── PRODUCTION ─────────── */
function ProductionTab({ productionFeatures }) {
  const iconMap = { eye:Eye, 'file-text':FileText, 'bar-chart':BarChart3, dollar:DollarSign, clock:Clock, alert:BellRing, message:MessageCircle, flask:FlaskConical };
  return (
    <div className="space-y-6 anim-fade-up">
      <div className="mb-2">
        <h2 className="text-xl font-black flex items-center gap-2"><BarChart3 className="w-6 h-6 text-emerald-400" /> Production Features</h2>
        <p className="text-gray-400 text-sm mt-1">Dashboard capabilities & implementation status</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {productionFeatures.map((f, i) => {
          const s = f.status;
          const FI = iconMap[f.icon] || Circle;
          return (
            <div key={i} className="rounded-2xl border border-gray-200 bg-white/50 p-5 card-hover anim-scale-in" style={{ animationDelay:`${i*.06}s` }}>
              <div className="flex items-center gap-3 mb-3">
                <div className={`p-2 rounded-xl ${s==='implemented'?'bg-emerald-500/10':s==='partial'?'bg-amber-500/10':'bg-red-500/10'}`}>
                  <FI className={`w-5 h-5 ${s==='implemented'?'text-emerald-400':s==='partial'?'text-amber-400':'text-red-400'}`} />
                </div>
                <h4 className="text-xs font-bold text-gray-800 leading-snug">{f.feature}</h4>
              </div>
              <Badge status={s} />
              <p className="text-[10px] text-gray-400 mt-3 leading-relaxed">{f.details}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────── API KEYS ─────────── */
function ApiKeysTab({ apiKeys }) {
  return (
    <div className="space-y-6 anim-fade-up">
      <div className="mb-2">
        <h2 className="text-xl font-black flex items-center gap-2"><Key className="w-6 h-6 text-amber-400" /> API Key Health</h2>
        <p className="text-gray-400 text-sm mt-1">Status of all external service API keys</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Object.entries(apiKeys).map(([k, v], i) => (
          <div key={k} className="rounded-2xl border border-gray-200 bg-white/50 p-5 card-hover anim-scale-in" style={{ animationDelay:`${i*.08}s` }}>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Key className={`w-4 h-4 ${st(v.status).dot.replace('bg-','text-')}`} />
                <h4 className="text-sm font-bold text-gray-800">{v.label}</h4>
              </div>
              <Badge status={v.status} />
            </div>
            {v.masked && <p className="text-xs text-gray-400 font-mono">Key: {v.masked}</p>}
            {v.modelsAvailable != null && <p className="text-xs text-gray-400 mt-1">{v.modelsAvailable} models</p>}
            {v.publicKey && <div className="text-xs text-gray-400 mt-1 space-y-0.5"><p>Public: {v.publicKey}</p><p>Secret: {v.secretKey}</p></div>}
            {v.keyId && <p className="text-xs text-gray-400 mt-1">Key ID: {v.keyId}</p>}
            {v.models && (
              <div className="mt-3 flex flex-wrap gap-1">
                {v.models.map(m => <span key={m} className="text-[9px] bg-white/60 text-gray-400 px-1.5 py-0.5 rounded font-mono border border-gray-200">{m}</span>)}
              </div>
            )}
            {v.error && <p className="text-xs text-red-400 mt-2 break-all">{v.error}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────── CONNECTIONS ─────────── */
function ConnectionsTab({ edges, nodes, setSelectedNode, setTab }) {
  const typeColors = {
    primary:      'bg-blue-500/15 text-blue-400 border-blue-500/25',
    agent:        'bg-violet-500/15 text-violet-400 border-violet-500/25',
    model:        'bg-indigo-500/15 text-indigo-400 border-indigo-500/25',
    data:         'bg-emerald-500/15 text-emerald-400 border-emerald-500/25',
    voice:        'bg-pink-500/15 text-pink-400 border-pink-500/25',
    integration:  'bg-orange-500/15 text-orange-400 border-orange-500/25',
    hitl:         'bg-purple-500/15 text-purple-400 border-purple-500/25',
    observability:'bg-gray-500/15 text-gray-400 border-gray-500/25',
  };
  return (
    <div className="space-y-6 anim-fade-up">
      <div className="mb-2">
        <h2 className="text-xl font-black flex items-center gap-2"><Network className="w-6 h-6 text-blue-400" /> Connection Matrix</h2>
        <p className="text-gray-400 text-sm mt-1">{edges.length} connections between agents, models & services</p>
      </div>

      <div className="rounded-xl border border-gray-200 overflow-hidden anim-fade-up">
        <div className="overflow-x-auto max-h-150 overflow-y-auto">
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gray-100/80">
                <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-wider">From</th>
                <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-wider">To</th>
                <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-wider">Data</th>
                <th className="px-4 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-wider">Type</th>
              </tr>
            </thead>
            <tbody>
              {edges.map((e, i) => (
                <tr key={i} className="border-t border-gray-200 hover:bg-white/50 transition cursor-pointer"
                  onClick={() => { const n = nodes.find(x => x.id === e.from); if (n) { setSelectedNode(n); setTab('agents'); } }}>
                  <td className="px-4 py-2.5 font-medium text-gray-700">{nodes.find(n => n.id === e.from)?.label || e.from}</td>
                  <td className="px-4 py-2.5 text-gray-500">{nodes.find(n => n.id === e.to)?.label || e.to}</td>
                  <td className="px-4 py-2.5 text-gray-400">{e.label}</td>
                  <td className="px-4 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${typeColors[e.type]||typeColors.observability}`}>{e.type}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* ─────────── LIVE ACTIVITY PANEL ─────────── */
function LiveActivityPanel({ liveData, livePoll, setLivePoll, onClose }) {
  const [activeTab, setActiveTab] = useState('feed');

  const SVC_ICON_MAP = {
    cpu: Cpu, volume: Volume2, mic: Mic, 'user-circle': UserCircle,
    sparkles: Sparkles, 'message-circle': MessageCircle, 'credit-card': CreditCard,
    workflow: Workflow, eye: Eye, globe: Globe, database: Database,
  };

  const statusColor = (s) => {
    if (!s) return 'text-gray-400';
    if (s >= 200 && s < 300) return 'text-emerald-400';
    if (s >= 300 && s < 400) return 'text-amber-400';
    if (s >= 400 && s < 500) return 'text-orange-400';
    return 'text-red-400';
  };

  const methodColor = (m) => {
    const colors = { GET:'text-emerald-400 bg-emerald-500/10', POST:'text-blue-400 bg-blue-500/10', PUT:'text-amber-400 bg-amber-500/10', PATCH:'text-violet-400 bg-violet-500/10', DELETE:'text-red-400 bg-red-500/10' };
    return colors[m] || 'text-gray-500 bg-white/60';
  };

  const timeAgo = (ts) => {
    if (!ts) return '—';
    const diff = Date.now() - new Date(ts).getTime();
    if (diff < 1000) return 'just now';
    if (diff < 60000) return `${Math.floor(diff/1000)}s ago`;
    if (diff < 3600000) return `${Math.floor(diff/60000)}m ago`;
    return `${Math.floor(diff/3600000)}h ago`;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" />
      <div className="relative w-full max-w-2xl bg-white/70 border-l border-gray-200 shadow-2xl overflow-hidden anim-slide-r" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-gray-200 px-5 py-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Radio className="w-6 h-6 text-emerald-400" />
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-400 rounded-full animate-ping" />
              </div>
              <div>
                <h2 className="text-lg font-black text-gray-900">Live API Activity</h2>
                <p className="text-[10px] text-gray-400">Real-time service-to-service communication</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setLivePoll(p => !p)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition ${livePoll ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30' : 'bg-white/60 text-gray-400 border border-gray-200'}`}>
                {livePoll ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                {livePoll ? 'Polling 3s' : 'Paused'}
              </button>
              <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/70 text-gray-400 hover:text-gray-900 transition">
                <XIcon className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Summary cards */}
          {liveData?.summary && (
            <div className="grid grid-cols-4 gap-2">
              {[
                { label:'Incoming', val:liveData.summary.totalIncoming, color:'text-blue-400' },
                { label:'Outgoing', val:liveData.summary.totalOutgoing, color:'text-violet-400' },
                { label:'RPM', val:liveData.summary.requestsPerMinute, color:'text-emerald-400' },
                { label:'Active Svcs', val:liveData.summary.activeServiceCount, color:'text-cyan-400' },
              ].map(s => (
                <div key={s.label} className="bg-white/55 rounded-lg p-2 text-center border border-gray-200">
                  <p className={`text-lg font-black ${s.color}`}>{s.val}</p>
                  <p className="text-[9px] text-gray-400 font-medium">{s.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* Panel tabs */}
          <div className="flex gap-1 mt-3">
            {[
              { id:'feed', label:'Live Feed', icon:Activity },
              { id:'services', label:'Services', icon:Server },
              { id:'routes', label:'Top Routes', icon:ArrowUpDown },
              { id:'outgoing', label:'Outgoing', icon:ArrowDownUp },
            ].map(t => (
              <button key={t.id} onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition ${activeTab === t.id ? 'bg-blue-600 text-white' : 'text-gray-400 hover:bg-white/60'}`}>
                <t.icon className="w-3 h-3" /> {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto" style={{ height:'calc(100vh - 220px)' }}>
          {!liveData ? (
            <div className="flex items-center justify-center h-48 text-gray-400 text-sm">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading activity…
            </div>
          ) : (
            <div className="p-4">

              {/* ── LIVE FEED ── */}
              {activeTab === 'feed' && (
                <div className="space-y-1.5">
                  {liveData.feed.length === 0 ? (
                    <div className="text-center py-12 text-gray-400 text-sm">
                      <Radio className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p>No activity yet — make some API calls!</p>
                    </div>
                  ) : liveData.feed.map((e, i) => (
                    <div key={e.id + '-' + i} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/50 border border-gray-200 hover:bg-white/55 transition text-[11px] group">
                      {/* Direction arrow */}
                      <div className={`p-1 rounded ${e.type === 'incoming' ? 'bg-blue-500/10' : 'bg-violet-500/10'}`}>
                        {e.type === 'incoming'
                          ? <ArrowDownUp className="w-3 h-3 text-blue-400" />
                          : <ArrowUpDown className="w-3 h-3 text-violet-400" />}
                      </div>
                      {/* Method badge */}
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${methodColor(e.method)}`}>{e.method}</span>
                      {/* From → To */}
                      <span className="text-gray-500 truncate max-w-24 shrink-0">{e.from}</span>
                      <ArrowRight className="w-3 h-3 text-gray-300 shrink-0" />
                      <span className="text-gray-700 font-medium truncate max-w-24 shrink-0">{e.to}</span>
                      {/* Path */}
                      <span className="font-mono text-gray-400 truncate flex-1 min-w-0">{e.path}</span>
                      {/* Status */}
                      {e.status != null && <span className={`font-mono font-bold ${statusColor(e.status)}`}>{e.status}</span>}
                      {/* Latency */}
                      {e.latency != null && <span className="text-gray-300 font-mono">{e.latency}ms</span>}
                      {/* Time */}
                      <span className="text-gray-300 shrink-0 text-[9px]">{timeAgo(e.timestamp)}</span>
                      {/* Error indicator */}
                      {e.error && <AlertTriangle className="w-3 h-3 text-red-400 shrink-0" />}
                    </div>
                  ))}
                </div>
              )}

              {/* ── SERVICES ── */}
              {activeTab === 'services' && (
                <div className="space-y-3">
                  {liveData.serviceStats.length === 0 ? (
                    <div className="text-center py-12 text-gray-400 text-sm">
                      <Server className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p>No outgoing service calls tracked yet</p>
                    </div>
                  ) : liveData.serviceStats.map((svc, i) => {
                    const isActive = liveData.activeServices.some(a => a.name === svc.name);
                    return (
                      <div key={svc.name} className={`rounded-xl border p-4 transition ${isActive ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-gray-200 bg-white/50'}`}>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="relative flex h-2.5 w-2.5">
                              {isActive && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-40" />}
                              <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isActive ? 'bg-emerald-400' : 'bg-white/80'}`} />
                            </span>
                            <h4 className="text-sm font-bold text-gray-800">{svc.name}</h4>
                          </div>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${isActive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-white/60 text-gray-400 border-gray-200'}`}>
                            {isActive ? 'ACTIVE' : 'IDLE'}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 mt-3">
                          <div className="bg-white/55 rounded-lg p-2 text-center">
                            <p className="text-lg font-black text-blue-400">{svc.count}</p>
                            <p className="text-[9px] text-gray-400">Total Calls</p>
                          </div>
                          <div className="bg-white/55 rounded-lg p-2 text-center">
                            <p className="text-lg font-black text-violet-400">{svc.avgLatency || '—'}<span className="text-[9px] font-normal text-gray-400">{svc.avgLatency ? 'ms' : ''}</span></p>
                            <p className="text-[9px] text-gray-400">Avg Latency</p>
                          </div>
                          <div className="bg-white/55 rounded-lg p-2 text-center">
                            <p className="text-xs font-bold text-gray-500">{timeAgo(svc.lastHit)}</p>
                            <p className="text-[9px] text-gray-400">Last Hit</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ── TOP ROUTES ── */}
              {activeTab === 'routes' && (
                <div className="space-y-1">
                  {liveData.topRoutes.length === 0 ? (
                    <div className="text-center py-12 text-gray-400 text-sm">
                      <ArrowUpDown className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p>No routes tracked yet</p>
                    </div>
                  ) : liveData.topRoutes.map((r, i) => (
                    <div key={r.method+r.path} className="flex items-center gap-3 px-3 py-2.5 rounded-lg bg-white/50 border border-gray-200 text-xs">
                      <span className="text-gray-300 font-mono w-5 text-right">{i+1}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${methodColor(r.method)}`}>{r.method}</span>
                      <span className="font-mono text-gray-600 flex-1 truncate">{r.path}</span>
                      <span className="text-blue-400 font-black">{r.count}</span>
                      <span className="text-gray-300 text-[9px]">{timeAgo(r.lastHit)}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* ── OUTGOING CALLS ── */}
              {activeTab === 'outgoing' && (
                <div className="space-y-1.5">
                  {liveData.recentOutgoing.length === 0 ? (
                    <div className="text-center py-12 text-gray-400 text-sm">
                      <ArrowDownUp className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p>No outgoing service calls yet</p>
                    </div>
                  ) : liveData.recentOutgoing.map((e, i) => {
                    const SvcIcon = SVC_ICON_MAP[e.toIcon] || Globe;
                    return (
                      <div key={e.id+'-'+i} className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-white/50 border border-gray-200 text-[11px]">
                        <div className="p-1.5 rounded-lg bg-violet-500/10">
                          <SvcIcon className="w-3.5 h-3.5 text-violet-400" />
                        </div>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-black ${methodColor(e.method)}`}>{e.method}</span>
                        <span className="font-bold text-gray-700">{e.to}</span>
                        <span className="font-mono text-gray-300 truncate flex-1 min-w-0">{e.path}</span>
                        {e.status != null && <span className={`font-mono font-bold ${statusColor(e.status)}`}>{e.status}</span>}
                        {e.latency != null && <span className="text-emerald-400/60 font-mono">{e.latency}ms</span>}
                        {e.error && (
                          <span className="text-red-400/60 text-[9px] truncate max-w-32">{e.error}</span>
                        )}
                        <span className="text-gray-300 text-[9px] shrink-0">{timeAgo(e.timestamp)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
