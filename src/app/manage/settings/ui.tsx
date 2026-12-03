import { Icon } from "@/components/admin/Icon";
import { EFFECTS } from "@/lib/admin/config";

export type HState = "connected" | "degraded" | "disconnected" | "not_configured" | "unknown";
export type HealthRow = [string, string, [HState, string]];
export const HSTATE: Record<HState, [string, string, string]> = {
  connected: ["Connected", "ok", "check"], degraded: ["Degraded", "warn", "alert"], disconnected: ["Disconnected", "bad", "alert"],
  not_configured: ["Not configured", "muted", "close"], unknown: ["Unknown", "muted", "clock"],
};
export const StatePill = ({ s }: { s: HState }) => <span className={`pill ${HSTATE[s][1]}`}><Icon name={HSTATE[s][2]} size={12} /> {HSTATE[s][0]}</span>;

/** Says whether anything reads a setting yet, so a stored-only value is never presented as active. */
export function Effect({ k }: { k: string }) {
  const e = EFFECTS[k]; if (!e) return null;
  return <p className={`set-effect ${e.status}`}><span className={`pill ${e.status === "applied" ? "ok" : e.status === "external" ? "muted" : "warn"}`}>{e.status === "applied" ? "Applied" : e.status === "external" ? "Managed elsewhere" : "Stored only"}</span> {e.text}</p>;
}

export function Health({ rows }: { rows: HealthRow[] }) {
  return <ul className="set-health">{rows.map(([n, ic, [s, d]]) => <li key={n}><Icon name={ic} size={18} /><span><b>{n}</b><span className="small muted">{d}</span></span><StatePill s={s} /></li>)}</ul>;
}
