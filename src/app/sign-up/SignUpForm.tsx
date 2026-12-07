"use client";
import { useActionState, useState } from "react";
import { signUp, resendConfirmation } from "./actions";
import { AFRICAN_COUNTRIES, RELATIONSHIPS } from "@/lib/origin";

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, undefined);
  const [country, setCountry] = useState("");
  const [yn, setYn] = useState("");
  const none = country === "__none";
  const blocked = (none && yn === "no") || state?.declined;

  if (state?.done) {
    return (
      <div className="auth-done" role="status">
        <h2>Check your email</h2>
        {state.done.mailed
          ? <p>We sent a confirmation link to <b>{state.done.email}</b>. Click it to finish joining. It can take a few minutes, so please check your Spam, Junk or Bulk folder too.</p>
          : <p>Your account is saved, but we couldn&rsquo;t send the confirmation email just now. Please use &ldquo;Didn&rsquo;t get your confirmation email?&rdquo; below in a little while, or email info@tokunbocentral.com.</p>}
      </div>
    );
  }

  return (
    <form action={action} className="auth-form">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      <label>Username<input name="username" autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,29}" /></label>
      <p className="hint">Shown publicly in the community. No real name needed.</p>
      <label>Email<input name="email" type="email" autoComplete="email" required /></label>
      <label>Password<input name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} /></label>
      <fieldset className="tcor">
        <legend>Where are you from?</legend>
        <p className="hint">Tokunbo Central is a community for Africans abroad and their families. Your country and town of origin appear on your profile for signed-in members.</p>
        <label>Country of origin
          <select name="tc_origin" required value={country} onChange={(e) => setCountry(e.target.value)}>
            <option value="">Select your country of origin</option>
            {AFRICAN_COUNTRIES.map((c) => <option key={c}>{c}</option>)}
            <option value="__none">I&rsquo;m not of African origin</option>
          </select>
        </label>
        {!none && <label>Town or city of origin<input name="tc_origin_town" maxLength={60} required={!!country} placeholder="e.g. Ibadan, Kumasi, Kisumu" /></label>}
        {none && (
          <div className="tcor-rel">
            <p className="tcor-q">Are you married to, or related to, someone of African origin?</p>
            <div className="tcor-yn">
              <label><input type="radio" name="tc_origin_yn" value="yes" checked={yn === "yes"} onChange={() => setYn("yes")} /> Yes</label>
              <label><input type="radio" name="tc_origin_yn" value="no" checked={yn === "no"} onChange={() => setYn("no")} /> No</label>
            </div>
            {yn === "yes" && <>
              <label>Your relationship<select name="tc_origin_rel" required defaultValue=""><option value="">Choose…</option>{RELATIONSHIPS.map((r) => <option key={r}>{r}</option>)}</select></label>
              <label>Their country of origin<select name="tc_origin_fam" required defaultValue=""><option value="">Select a country</option>{AFRICAN_COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label>Their town or city of origin<input name="tc_origin_famtown" maxLength={60} placeholder="Optional" /></label>
            </>}
          </div>
        )}
        {blocked && (
          <div className="tcor-no" role="status"><strong>Thank you for your interest in Tokunbo Central.</strong><br />Our community is built for Africans living abroad and their families, so we&rsquo;re not able to create an account for you. You&rsquo;re still very welcome to read our stories, explore the directory and browse our events.</div>
        )}
      </fieldset>
      {state?.error && <p className="auth-error" role="alert">{state.error}</p>}
      <button className="btn" type="submit" disabled={pending || !!blocked}>{pending ? "Creating your account…" : "Create my free account"}</button>
      <p className="hint">By joining you agree to our <a href="/terms/">terms</a> and <a href="/privacy-policy/">privacy policy</a>.</p>
    </form>
  );
}

export function ResendBox({ open = false }: { open?: boolean }) {
  const [state, action, pending] = useActionState(resendConfirmation, undefined);
  return (
    <details className="tcar-rs" id="tcar-rs" open={open || !!state}>
      <summary>Didn&rsquo;t get your confirmation email?</summary>
      <p>Check your Spam, Junk or Bulk folder first, and add info@tokunbocentral.com to your contacts. Still nothing? Enter the email you signed up with and we will send a new link.</p>
      {state?.msg && <p className={state.ok ? "tcar-msg" : "tcar-msg err"} role="status">{state.msg}</p>}
      <form action={action}>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
        <label className="sr-only" htmlFor="tcar-email">Email</label>
        <input id="tcar-email" type="email" name="email" required placeholder="you@example.com" />
        <button type="submit" disabled={pending}>Resend link</button>
      </form>
    </details>
  );
}
