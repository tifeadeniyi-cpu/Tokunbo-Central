"use client";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CONTACT_TOPICS } from "@/lib/contact";


/** The /contact/ form from WordPress snippet 42 (tc_contact_form); posts to /api/contact/. */
export function ContactForm() {
  const sent = useSearchParams().get("sent");
  const [t0, setT0] = useState("");
  useEffect(() => setT0(String(Date.now())), []);
  if (sent === "1") return <div className="tc-ctf" id="contact-form"><p className="tc-inqok">Thank you. Your message was sent and we usually reply within 2 business days.</p></div>;
  return (
    <div className="tc-ctf" id="contact-form">
      {sent === "err" && <p className="tc-inqerr">Please fill in your name, a valid email and your message.</p>}
      {sent === "limit" && <p className="tc-inqerr">You have sent several messages today. Please email info@tokunbocentral.com directly.</p>}
      <form method="post" action="/api/contact/">
        <input type="hidden" name="t0" value={t0} />
        <div className="tc-ctrow">
          <label>Your name<input name="name" required maxLength={80} /></label>
          <label>Email<input type="email" name="email" required maxLength={120} /></label>
        </div>
        <label>What is this about?<select name="topic">{CONTACT_TOPICS.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label>Message<textarea name="msg" rows={6} required maxLength={4000} /></label>
        <p className="tc-hp" aria-hidden="true"><label>Leave empty<input name="website" tabIndex={-1} autoComplete="off" /></label></p>
        <p className="tc-ctnote">We use your details only to reply to you. See our <a href="/privacy-policy/">Privacy Policy</a>.</p>
        <button type="submit">Send message</button>
      </form>
    </div>
  );
}
