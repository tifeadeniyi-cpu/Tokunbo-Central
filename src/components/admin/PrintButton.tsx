"use client";
import { Icon } from "./Icon";

/** Opens the browser's print dialog for the current report (print styles hide the nav and controls). */
export function PrintButton({ label = "Print" }: { label?: string }) {
  return <button type="button" className="btn-a ghost" onClick={() => window.print()}><Icon name="file" size={18} /> {label}</button>;
}
