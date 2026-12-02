import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireCap } from "@/lib/admin/permissions";
import { NAV, PLANNED } from "@/lib/admin/nav";
import { Icon } from "@/components/admin/Icon";

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }): Promise<Metadata> {
  const p = PLANNED[(await params).module];
  return { title: p?.title ?? "Workspace" };
}

/** Workspaces whose data or provider hasn't reached the new app. They say exactly what's missing instead of showing sample data. */
export default async function Planned({ params }: { params: Promise<{ module: string }> }) {
  const key = (await params).module;
  const p = PLANNED[key];
  const item = NAV.flatMap((g) => g.items).find((i) => i.key === key);
  if (!p || !item) notFound();
  await requireCap(item.cap, item.href);
  return (
    <>
      <div className="adm-head"><div><h1>{p.title}</h1><p>{p.summary}</p></div></div>
      <div className="banner"><Icon name="alert" /> Not available yet. This workspace needs data or a provider that is still on WordPress, so it shows no records rather than sample ones.</div>
      <section className="panel">
        <h2>What it needs</h2>
        <ul>{p.needs.map((n) => <li key={n} style={{ marginBottom: 6 }}>{n}</li>)}</ul>
        <p className="muted small">Source today: {p.source}</p>
      </section>
      <section className="panel">
        <h2>Planned tabs</h2>
        <div className="planned-tabs">{p.tabs.map((t) => <span key={t} className="pill muted">{t}</span>)}</div>
      </section>
    </>
  );
}
