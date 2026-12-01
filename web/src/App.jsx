import { useCallback, useEffect, useState } from "react";
import RequestTab from "./components/RequestTab";
import ApprovalsTab from "./components/ApprovalsTab";
import TimelineTab from "./components/TimelineTab";
import DriftTab from "./components/DriftTab";
import PlatformsTab from "./components/PlatformsTab";
import DiagramTab from "./components/DiagramTab";
import TalkTrack from "./components/TalkTrack";
import LastAction from "./components/LastAction";
import PrivilegeCheck from "./components/PrivilegeCheck";
import RunObsPanel from "./components/RunObsPanel.jsx";
import GatewayCheck from "./privilege-check/PrivilegeCheck.jsx";
import useLab from "./hooks/useLab";
import { getJson, getModeInfo, resetWorkspace, setMode } from "./api";
import ShelfLink from "./components/ShelfLink.jsx";
import VerifyMark from "./components/VerifyMark.jsx";
import TopMenu, { applyFontSize } from "./top-menu/TopMenu.jsx";
import TalkTrackDialog from "./talk-track/TalkTrackDialog.jsx";
import ModeModal from "./mode-modal/ModeModal.jsx";
import { workspaceId } from "./workspace.js";

export const TABS = [
  { id: "request", label: "Request" },
  { id: "approvals", label: "Approvals" },
  { id: "timeline", label: "Timeline" },
  { id: "drift", label: "Drift" },
  { id: "platforms", label: "Platforms" },
  { id: "diagram", label: "Diagram" },
  { id: "talk", label: "Talk track" },
];
// Real-or-mock modal (shared mode-modal): it replaces the long simulation banner. The lab's own "Live" (a local engine, still a simulation)
// maps to the modal's REAL; the line says so. Both lines keep the claim label that the old banner carried on every tab: each tab also keeps its
// own claim tag (ClaimTag). Both lines also say the platforms are the lab's own models, and name the one thing that is not simulated:
// the AI Guard button on the Request tab (POST /api/privilege-check) posts a fixed sample request (DEFAULT_TEXT in PrivilegeCheck, not shown
// on the page) plus the CENTRAL_AGENT_A2A_BEARER token to the tenant's AI gateway in either mode when CENTRAL_AGENT_A2A_* is set, and that
// verdict is real. The gateway-check card is not named: it is not rendered unless /api/mode says Real is available (never here), so it never calls the
// gateway. The modal shows nothing (mode null) until the mode is known, so it never claims one before it knows.
const AI_GUARD_LINE = "Exception: the AI Guard button sends a fixed sample request and a real token to the tenant's AI gateway when configured; that verdict is real.";
const CLAIM_LINE = "Product claims are Ping release claims, UNVERIFIED on our tenant.";
export const MODE_LINES = {
  mock: `Simulated: read-only tables from the lab's own models of the six platforms; no real platform, chat tool or ticket system is touched. ${CLAIM_LINE} ${AI_GUARD_LINE}`,
  real: `Live, and still a simulation: the lab's own engine, with its own models of the six platforms, acts on your requests and keeps in-memory state; no real platform, chat tool or ticket system is touched. ${CLAIM_LINE} ${AI_GUARD_LINE}`,
};
const PRESENTER_TALK = { request: ["say-first", "request"], approvals: ["approve"], timeline: ["time-bound", "receipts"], drift: ["drift"], platforms: ["one-model"], diagram: ["why-saas-access"] };
const MODE_KEY = "sal.mode";
const THEME_KEY = "sal.theme";
const THEMES = ["auto", "light", "dark"];
function initialTheme() {
  try { const t = localStorage.getItem(THEME_KEY); if (THEMES.includes(t)) return t; } catch { /* storage blocked */ }
  return "auto";
}
const FONT_KEY = "sal.font";
function initialFontStep() {
  try { const f = localStorage.getItem(FONT_KEY); return ["S", "M", "L"].includes(f) ? f : "M"; } catch { return "M"; }
}

const tabFromHash = () => { const h = window.location.hash.replace("#", ""); return TABS.some((t) => t.id === h) ? h : "request"; };
const savedMode = () => { try { const m = window.localStorage.getItem(MODE_KEY); return m === "live" || m === "mock" ? m : null; } catch { return null; } };

export default function App() {
  const [vertical, setVertical] = useState("airlines");
  const [story, setStory] = useState(null);
  const [mode, setModeState] = useState(null);
  const [infoOk, setInfoOk] = useState(false); // the modal names a mode only when /api/info answered; a saved or fallback mode is not a known one
  const [scenarioId, setScenarioId] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState(tabFromHash());
  const [presenter, setPresenter] = useState(false);
  const [talkOpen, setTalkOpen] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [resetMsg, setResetMsg] = useState("");
  const [theme, setTheme] = useState(initialTheme);
  const [fontStep, setFontStep] = useState(initialFontStep);
  const lab = useLab({ mode, vertical, scenario: scenarioId });

  useEffect(() => { if (theme === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    applyFontSize(fontStep);
    try { localStorage.setItem(FONT_KEY, fontStep); } catch { /* not remembered */ }
  }, [fontStep]);

  // The server is the authority on Live: a saved "live" is honoured only when /api/info says Live is enabled (the lab started with SAL_LAB_MODE=live).
  // Otherwise the page opens in Mock and the saved value is overwritten, so the server's 409 live_not_enabled is never what the visitor meets.
  useEffect(() => {
    getJson("/api/info").then((i) => {
      setInfoOk(true);
      const liveOk = i.liveEnabled === true;
      if (!liveOk && savedMode() === "live") { try { window.localStorage.setItem(MODE_KEY, "mock"); } catch { /* storage blocked */ } }
      setModeState((m) => m || (liveOk ? savedMode() || i.mode : "mock"));
    }, () => setModeState((m) => m || "mock")); // no answer from the server: Mock, never a saved Live (the server would refuse Live anyway)
  }, []);
  useEffect(() => {
    let live = true; // a late story for a vertical the visitor has already left is dropped
    getJson(`/api/story?vertical=${encodeURIComponent(vertical)}`).then((j) => { if (live) { setStory(j); setError(null); } }, (e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [vertical]);
  useEffect(() => {
    const on = () => setTab(tabFromHash());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const setModeLocal = (m) => { setModeState(m); try { window.localStorage.setItem(MODE_KEY, m); } catch { /* storage blocked */ } };
  // Rule 19: the toggle is server-side (POST /api/mode). Real is unavailable here, so its button is off with the
  // server's reason; Mock is the only switch that goes through, and the lab reloads its data after it.
  const [modeInfo, setModeInfo] = useState(null);
  const [infoVersion, setInfoVersion] = useState(null);
  useEffect(() => { getJson("/api/info").then((i) => { setInfoVersion(i.version || null); }).catch(() => setInfoVersion(null)); }, []);
  useEffect(() => { getModeInfo().then((r) => setModeInfo(r.ok ? r.body : null)).catch(() => setModeInfo(null)); }, []);
  const switchMode = async (source) => {
    if (source === "real" && modeInfo?.realAvailable === false) return; // aria-disabled: a press does nothing
    const r = await setMode(source);
    if (!r.ok) return; // a 409 is shown by the disabled button's tooltip; nothing else to say
    setModeLocal(r.body?.source === "real" ? "live" : "mock");
    setResetSignal((n) => n + 1);
    await lab.reload();
  };
  const pickTheme = (next) => {
    try { if (next === "auto") localStorage.removeItem(THEME_KEY); else localStorage.setItem(THEME_KEY, next); } catch { /* not remembered */ }
    setTheme(next);
  };
  const select = (id) => { setTab(id); try { window.history.replaceState(null, "", `#${id}`); } catch { /* ignore */ } };

  useEffect(() => {
    const on = (e) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === "p" || e.key === "P") setPresenter((v) => !v);
      else if (e.key === "Escape") setPresenter(false);
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  // Reset: the server clears this workspace's engines (requests, grants, receipts, the platforms' own state, outbox, audit and the clock); the diagram goes
  // back in place; the view reloads.
  const reset = useCallback(async () => {
    const ok = await resetWorkspace().catch(() => false);
    setResetSignal((n) => n + 1);
    await lab.reload();
    setResetMsg(ok ? "Reset: your workspace's requests, grants, receipts, platform state, outbox, audit trail, policies and the lab clock are back to the start, and the diagram is back in place." : "Reset failed on the server; the view was reloaded.");
  }, [lab.reload]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = story && mode;
  const props = { story, mode, vertical, lab };
  return (
    <div className={`app${presenter ? " app--presenter" : ""}`}>
      <header className="shell-bar">
        <span className="shell-brand">
          <span className="shell-logo" aria-hidden="true">SAL</span>
          <h1>SaaS Access LAB</h1>
          {mode && (
            <span className={`shell-badge${mode === "live" ? " shell-badge--live" : ""}`} data-testid="mode"
              title={mode === "live" ? "Live: local engine, loopback" : "Mock: tables"}>{mode === "live" ? "Live" : "Mock"}</span>
          )}
        </span>
        <nav className="shell-nav" aria-label="Lab sections">
          {TABS.map((t) => (
            <a key={t.id} href={`#${t.id}`} aria-current={tab === t.id ? "page" : undefined}
              onClick={(e) => { e.preventDefault(); select(t.id); }}>{t.label}</a>
          ))}
        </nav>
        <TopMenu
          postman={{ repo: "curtismu7/saas-access-LAB", slug: "saas-access-lab" }}
          mode={{ value: mode === "live" ? "real" : "mock", onChange: switchMode, realAvailable: modeInfo ? modeInfo.realAvailable !== false : null, realHint: modeInfo?.realReason }}
          vertical={{ value: vertical, onChange: setVertical, options: story ? story.verticals : ["airlines"] }}
          theme={{ value: theme, onChange: pickTheme }}
          fontSize={{ value: fontStep, onChange: setFontStep }}
          present={{ active: presenter, onToggle: () => setPresenter((v) => !v), label: "Presenter (P)" }}
          talkTrack={{ active: talkOpen, onToggle: () => setTalkOpen((v) => !v) }}
          help={{ href: "https://github.com/curtismu7/saas-access-LAB#readme" }}
          version={infoVersion}
          onReset={reset}
        >
          <ShelfLink headers={() => ({ "x-workspace": workspaceId() })} />
          <VerifyMark id="saas-access-lab" headers={() => ({ "x-workspace": workspaceId() })} />
        </TopMenu>
      </header>
      <main className="page">
        {(error || lab.error) && <p className="app-error" role="alert">Could not load the lab ({error || lab.error}). Is the server running?</p>}
        <p className="sr-only" role="status" aria-live="polite">{resetMsg}</p>
        {!presenter && story && <div className="page-head"><p className="head__intro">{story.intro}</p></div>}
        <div id={`panel-${tab}`}>
          {error || lab.error ? null : !ready ? <p className="muted">Loading...</p> : (
            <>
              {mode === "mock" && lab.scenario && ["approvals", "timeline", "drift", "platforms"].includes(tab) && (
                <p className="muted" data-testid="scenario-note">Showing the end of the scripted scenario "{lab.scenario.title}". Pick another on the Request tab. Acting yourself needs the lab started in Live (SAL_LAB_MODE=live).</p>
              )}
              {presenter && tab !== "talk" && (
                <aside className="presenter-say" data-testid="presenter-say" aria-label="Talk track">
                  {story.talkTrack.filter((t) => (PRESENTER_TALK[tab] || []).includes(t.id)).map((t) => <p key={t.id}><strong>{t.title}.</strong> {t.say}</p>)}
                </aside>
              )}
              {tab === "request" && <RequestTab {...props} scenarioId={scenarioId} setScenarioId={setScenarioId} />}
              {tab === "request" && <RunObsPanel mode={mode} vertical={vertical} scenario={scenarioId} stamp={lab.state} />}
              {tab === "request" && <PrivilegeCheck />}
              {/* one primary per view state: tabs with their own action (request/approvals/timeline/drift) keep
                  it; tabs with none (diagram/platforms/talk/live) make the gateway check the primary */}
              {/* the card and its button are shown only where the lab can run the check: /api/mode says Real is available (it never does here) */}
              {modeInfo?.realAvailable === true && (tab === "diagram" || tab === "platforms" || tab === "talk" || tab === "live"
                ? <GatewayCheck primaryRetry />
                : <GatewayCheck />)}
              {tab === "approvals" && <ApprovalsTab {...props} />}
              {tab === "timeline" && <TimelineTab {...props} />}
              {tab === "drift" && <DriftTab key={vertical} {...props} />}
              {tab === "platforms" && <PlatformsTab {...props} />}
              {tab === "diagram" && <DiagramTab vertical={vertical} resetSignal={resetSignal} last={lab.last} />}
              {tab === "talk" && <TalkTrack talk={story.talkTrack} />}
              {mode === "live" && ["request", "approvals", "timeline", "drift", "platforms"].includes(tab) && <LastAction last={lab.last} />}
            </>
          )}
        </div>
      </main>
      <ModeModal mode={mode && infoOk && !(error || lab.error) ? (mode === "live" ? "real" : "mock") : null} lines={MODE_LINES} storageKey="sal-mode" />

      <TalkTrackDialog isOpen={talkOpen} onClose={() => setTalkOpen(false)} talk={story?.talkTrack ?? []} />
    </div>
  );
}
