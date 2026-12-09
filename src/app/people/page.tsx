import type { Metadata } from "next";
import { MemberApp } from "@/components/MemberApp";

export const metadata: Metadata = { title: "People", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="wrap">
      <style dangerouslySetInnerHTML={{ __html: '.tcdm-gate{max-width:560px;margin:40px auto;padding:0 16px;text-align:center;font-family:Arial,sans-serif}.tcdm-gate h2{font:700 28px "Playfair Display",Georgia,serif;margin:0 0 8px}.tcdm-gate p{color:#5c635e}.tcdm-gate-ic{width:56px;height:56px;margin:0 auto 10px;border-radius:50%;background:#eef3ee;color:#1f4a33;display:grid;place-items:center}.tcdm-gate-ic svg{width:26px;height:26px}.tcdm-btn{display:inline-block;background:#1f4a33;color:#fff!important;padding:11px 20px;border-radius:8px;font-weight:700;text-decoration:none}.tcdm-small{font-size:13px}' }} />
      <MemberApp kind="people" />
    </div>
  );
}
