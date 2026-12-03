import type { Metadata } from "next";
import { setting, IDENTITY_FALLBACK, type Identity, type Maintenance } from "@/lib/admin/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Down for maintenance", robots: { index: false } };

/** Shown by the middleware (with a 503) while maintenance mode is on. Staff can open it any time to preview the message. */
export default async function MaintenancePage() {
  const [m, id] = await Promise.all([setting<Maintenance>("maintenance", { on: false, message: "", areas: "all_public" }), setting<Identity>("platform_identity", IDENTITY_FALLBACK)]);
  return (
    <main style={{ minHeight: "70vh", display: "grid", placeItems: "center", padding: "48px 16px", textAlign: "center" }}>
      <div style={{ maxWidth: 560 }}>
        <h1 style={{ margin: "0 0 12px" }}>{id.name}</h1>
        <p style={{ fontSize: "1.1rem" }}>{m.message || "We're making some updates. Please check back shortly."}</p>
      </div>
    </main>
  );
}
