import { useEffect, useMemo, useState } from "react";
import PatternDiagram from "./PatternDiagram";
import { getJson } from "../api";

const NAMES = [["request-to-removal", "Request to removal"], ["drift-and-reconcile", "Drift and reconcile"]];

/** C1 (spec #742, owner decision): the engine's hops are platform calls; each hop's request-URL
 * scheme/host maps to the diagram box that plays that role. A hop whose URL maps nowhere draws
 * nothing. Verdict: the hop's own. */
const URL_BOX = [
  [/^policy:\/\//, "priv"],      // the policy engine decides (in process, the Privilege box)
  [/^lab:\/\/requests\//, "rec"],// a human decision lands on the request (the recorder/receipts box)
  [/^lab:\/\/platforms\//, "plat"], // platform entitlements read
  [/example\/outbox/, "notify"], // the outbox notification
];

export function hopBox(h) {
  const url = typeof h?.request === "object" ? String(h.request?.url ?? "") : String(h?.request ?? "").split("\n")[0];
  for (const [re, box] of URL_BOX) if (re.test(url)) return box;
  return null;
}

export function hopCalls(hops) {
  if (!Array.isArray(hops)) return [];
  return hops
    .map((h) => {
      const box = hopBox(h);
      return box ? { box, hop: { title: h.label, fact: h.label, verdict: h.verdict ?? "ok", request: h.request, response: h.response } } : null;
    })
    .filter(Boolean);
}

// Diagrams are diagram-studio/1 data loaded by name from the server (rule 17); nothing is drawn from hand-built nodes here.
export default function DiagramTab({ vertical, resetSignal, last = null }) {
  const [pattern, setPattern] = useState(null);
  const [error, setError] = useState(null);
  const [name, setName] = useState(NAMES[0][0]);
  useEffect(() => {
    let live = true; // a late answer for a diagram or vertical the visitor has already left is dropped
    setPattern(null);
    getJson(`/api/diagram?vertical=${encodeURIComponent(vertical)}&name=${name}`).then((j) => { if (live) setPattern(j); }, (e) => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [vertical, name]);
  // The engine's last-run hops ride on the first free arrow leaving the box that plays their role (C1).
  const withHops = useMemo(() => {
    if (!pattern) return null;
    const calls = hopCalls(last?.hops);
    if (!calls.length) return pattern;
    const steps = pattern.steps.map((st) => ({ ...st }));
    for (const c of calls) {
      for (const st of steps) if (st.from === c.box && !st.hop) { st.hop = c.hop; break; }
    }
    return { ...pattern, steps };
  }, [pattern, last]);
  if (error) return <p className="field-error" role="alert">Could not load the diagram ({error}).</p>;
  return (
    <>
      <div className="seg" role="group" aria-label="Diagram">
        {NAMES.map(([id, label]) => <button key={id} type="button" aria-pressed={name === id} onClick={() => setName(id)} data-testid={`dg-${id}`}>{label}</button>)}
      </div>
      {withHops ? <PatternDiagram key={name} pattern={withHops} resetSignal={resetSignal} /> : <p className="muted">Loading...</p>}
    </>
  );
}
