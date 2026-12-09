import type { Metadata } from "next";
import { AuthorView, authorMeta } from "./view";

export const dynamic = "force-dynamic";
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { return authorMeta((await params).slug, 1); }
export default async function Author({ params }: P) { return <AuthorView slug={(await params).slug} page={1} />; }
