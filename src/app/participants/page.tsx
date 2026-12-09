import { redirect } from "next/navigation";

// Old wpForo members address.
export default async function Participants({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const s = new URLSearchParams(await searchParams).toString();
  redirect(`/community/participants/${s ? `?${s}` : ""}`);
}
