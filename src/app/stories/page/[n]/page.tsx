import { permanentRedirect } from "next/navigation";

// WordPress paged the story archive as /stories/page/N/; the new archive uses ?page=N.
export default async function StoriesPaged({ params }: { params: Promise<{ n: string }> }) {
  const n = Math.max(1, Number((await params).n) || 1);
  permanentRedirect(n > 1 ? `/stories/?page=${n}` : "/stories/");
}
