import { TRAVEL_CSS, TRAVEL_JS } from "@/lib/travel-assets";

// Wraps the travel pages' WordPress markup with the copied styles and script (snippet 232).
export default function TravelShell({ html }: { html: string }) {
  return (
    <div className="wrap tctv-wrap">
      <style dangerouslySetInnerHTML={{ __html: TRAVEL_CSS }} />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <script dangerouslySetInnerHTML={{ __html: TRAVEL_JS }} />
    </div>
  );
}
