import { useAccount } from "wagmi";
import { AppStateProvider, useAppState, type Tab } from "./state";
import { WalletButton } from "./components/WalletButton";
import { NetworkSwitcher, WrongNetworkBanner } from "./components/NetworkSwitcher";
import { IconCoins, IconGrid, IconLogo, IconPlus } from "./components/Icons";
import { CHAIN_META } from "./config/chains";
import Dashboard from "./pages/Dashboard";
import CreateToken from "./pages/CreateToken";
import ManageToken from "./pages/ManageToken";

const NAV: { id: Tab; label: string; short: string; icon: typeof IconGrid }[] = [
  { id: "dashboard", label: "Dashboard", short: "Dashboard", icon: IconGrid },
  { id: "create", label: "Token Creator", short: "Create", icon: IconPlus },
  { id: "manage", label: "Manage Tokens", short: "Manage", icon: IconCoins },
];

function Shell() {
  const { tab, setTab, chainId } = useAppState();
  const { isConnected } = useAccount();
  const meta = CHAIN_META[chainId];

  return (
    <div className="min-h-screen pb-24 lg:pb-0 lg:pl-64">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/[0.05] bg-ink-900/80 backdrop-blur-xl lg:flex">
        <div className="flex items-center gap-3 px-6 py-6">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500/10 text-emerald-400 ring-1 ring-emerald-500/20">
            <IconLogo width={20} height={20} />
          </span>
          <div>
            <div className="font-display text-[15px] font-semibold text-zinc-50">BSC Token Manager</div>
            <div className="text-[11px] text-zinc-500">Private token studio</div>
          </div>
        </div>
        <nav className="mt-2 flex-1 space-y-1 px-3">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => setTab(n.id)}
              className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                tab === n.id
                  ? "bg-emerald-500/10 text-emerald-300 ring-1 ring-emerald-500/20"
                  : "text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-100"
              }`}
            >
              <n.icon className={tab === n.id ? "text-emerald-400" : "text-zinc-500 group-hover:text-zinc-300"} />
              {n.label}
            </button>
          ))}
        </nav>
        <div className="m-3 rounded-xl border border-white/[0.05] bg-ink-850 p-4 text-xs text-zinc-500">
          <div className="mb-1 font-medium text-zinc-300">{meta.label}</div>
          Chain ID <span className="mono text-zinc-300">{chainId}</span>
          {meta.faucet && (
            <a className="mt-2 block text-emerald-400 hover:text-emerald-300" href={meta.faucet} target="_blank" rel="noopener noreferrer">
              Get testnet BNB →
            </a>
          )}
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-white/[0.05] bg-ink-950/75 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 lg:hidden">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-500/10 text-emerald-400">
              <IconLogo width={18} height={18} />
            </span>
            <span className="font-display text-sm font-semibold text-zinc-50">BSC Token Manager</span>
          </div>
          <h1 className="hidden font-display text-lg font-semibold text-zinc-100 lg:block">
            {NAV.find((n) => n.id === tab)?.label}
          </h1>
          <div className="flex items-center gap-2">
            {!isConnected && (
              <span className="hidden items-center gap-1.5 rounded-xl border border-white/[0.06] px-3 py-2 text-xs text-zinc-400 sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> {meta.short}
              </span>
            )}
            <NetworkSwitcher />
            <WalletButton />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <WrongNetworkBanner />
        {tab === "dashboard" && <Dashboard />}
        {tab === "create" && <CreateToken />}
        {tab === "manage" && <ManageToken />}
        <footer className="pt-6 text-center text-xs text-zinc-600">
          Tokens created with this app are private test tokens — not official Tether USDT and of no monetary value.
          <br className="sm:hidden" /> Your keys never leave your wallet.
        </footer>
      </main>

      {/* Bottom nav (mobile) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-white/[0.06] bg-ink-900/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        {NAV.map((n) => (
          <button
            key={n.id}
            onClick={() => setTab(n.id)}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition ${
              tab === n.id ? "text-emerald-400" : "text-zinc-500"
            }`}
          >
            <n.icon width={20} height={20} />
            {n.short}
          </button>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <AppStateProvider>
      <Shell />
    </AppStateProvider>
  );
}
