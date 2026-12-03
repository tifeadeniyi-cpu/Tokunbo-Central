"use client";
import { useEffect, useRef, useState } from "react";

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type DetectorCtor = new (o: { formats: string[] }) => Detector;

/**
 * Optional camera scanning for browsers with the built-in BarcodeDetector (Chrome on Android, recent Safari).
 * It only fills the code box and submits the normal form, so the server still validates every scan.
 * Hidden where the browser can't scan; a handheld scanner or typing works everywhere.
 */
export function Scanner({ input, form }: { input: string; form: string }) {
  const [supported, setSupported] = useState(false);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState("");
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => { setSupported(typeof window !== "undefined" && "BarcodeDetector" in window && Boolean(navigator.mediaDevices?.getUserMedia)); }, []);

  useEffect(() => {
    if (!on) return;
    let stop = false; let stream: MediaStream | null = null;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        const v = video.current!; v.srcObject = stream; await v.play();
        const det = new ((window as unknown as { BarcodeDetector: DetectorCtor }).BarcodeDetector)({ formats: ["qr_code", "code_128"] });
        while (!stop) {
          const found = await det.detect(v).catch(() => []);
          if (found[0]?.rawValue) {
            const el = document.getElementById(input) as HTMLInputElement | null;
            const f = document.getElementById(form) as HTMLFormElement | null;
            if (el && f) { el.value = found[0].rawValue; stop = true; f.requestSubmit(); }
            break;
          }
          await new Promise((r) => setTimeout(r, 250));
        }
      } catch { setErr("Camera unavailable. Type the code or use a handheld scanner."); setOn(false); }
    })();
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, [on, input, form]);

  if (!supported) return null;
  return (
    <>
      <button type="button" className="btn-a ghost" onClick={() => setOn((x) => !x)} aria-pressed={on}>{on ? "Stop camera" : "Use camera"}</button>
      {on && <video ref={video} muted playsInline style={{ width: "100%", maxWidth: 360, borderRadius: 12, marginTop: 8 }} aria-label="Camera preview for scanning" />}
      {err && <span className="small t-bad" role="alert">{err}</span>}
    </>
  );
}
