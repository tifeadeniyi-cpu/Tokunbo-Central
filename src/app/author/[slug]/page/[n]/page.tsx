import type { Metadata } from "next";
import { AuthorView, authorMeta } from "../../view";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string; n: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const p = await params; return authorMeta(p.slug, Number(p.n)); }
export default async function AuthorPage({ params }: P) { const p = await params; return <AuthorView slug={p.slug} page={Number(p.n)} />; }
