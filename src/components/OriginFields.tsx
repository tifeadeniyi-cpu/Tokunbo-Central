"use client";
import { useEffect, useState } from "react";
import { AFRICAN_COUNTRIES, RELATIONSHIPS } from "@/lib/origin";

// "Where are you from?" fields (WordPress snippet 223), shared by sign-up and /where-are-you-from/.
export default function OriginFields({ declined, onBlocked }: { declined?: boolean; onBlocked?: (b: boolean) => void }) {
  const [country, setCountry] = useState("");
  const [yn, setYn] = useState("");
  const none = country === "__none";
  const picked = none && yn === "no";
  const blocked = picked || !!declined;
  useEffect(() => { onBlocked?.(picked); }, [picked, onBlocked]);
  return (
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
  );
}
