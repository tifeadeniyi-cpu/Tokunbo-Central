"use client";
import { useActionState, useState } from "react";
import { postJob } from "./actions";

export type JobInit = Record<string, string>;

export function PostForm({ categories, types, roles, credits, price, init = {}, editId = "" }: { categories: string[]; types: string[]; roles: [string, string][]; credits: number; price: string; init?: JobInit; editId?: string }) {
  const [state, action, pending] = useActionState(postJob, undefined);
  const [entity, setEntity] = useState(init.hiring_entity === "household" ? "household" : "business");
  const [method, setMethod] = useState(init.application_method === "external" ? "external" : "platform");
  const v = (k: string, d = "") => init[k] ?? d;
  if (state?.ok) return <div className="sr-ok" role="status"><b>Thank you.</b> {state.ok} {editId ? <a href="/community/jobs/dashboard/?view=jobs">Back to your dashboard</a> : <a href="/community/jobs/post/">Post another job</a>}</div>;
  const hh = entity === "household";
  return (
    <form action={action} className="cand">
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      {editId && <input type="hidden" name="job_id" value={editId} />}
      <fieldset><legend>Who is hiring?</legend>
        <div className="cand-chips">
          <label><input type="radio" name="hiring_entity" value="business" checked={!hh} onChange={() => setEntity("business")} /> A business</label>
          <label><input type="radio" name="hiring_entity" value="household" checked={hh} onChange={() => setEntity("household")} /> A family or household (nanny, caregiver, housekeeper…)</label>
        </div>
        {hh ? <>
          <div className="cand-g">
            <label>Household role<select name="household_role" required defaultValue={v("household_role")}><option value="">Choose…</option>{roles.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
            <label>Live-in or live-out<select name="live_in" defaultValue={v("live_in")}><option value="">Either</option><option value="live_in">Live-in</option><option value="live_out">Live-out</option></select></label>
            <label>Working hours<input name="working_hours" defaultValue={v("working_hours")} maxLength={300} placeholder="e.g. Mon–Fri, 8am–6pm" /></label>
          </div>
          <p className="hint">Your listing shows &ldquo;Private household&rdquo; and your city only. Never put your street address, email or phone in the job text; applications come to you privately.</p>
        </> : <label>Business name<input name="company_name" defaultValue={v("company_name")} maxLength={160} required /></label>}
      </fieldset>
      <fieldset><legend>The job</legend>
        <div className="cand-g">
          <label>Job title<input name="title" defaultValue={v("title")} maxLength={160} required placeholder="e.g. Live-in nanny for two children" /></label>
          <label>Category<select name="category" defaultValue={v("category")}><option value="">Choose…</option>{categories.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Job type<select name="employment_type" defaultValue={v("employment_type")}><option value="">Choose…</option>{types.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label>Where<select name="work_arrangement" defaultValue={v("work_arrangement", "onsite")}><option value="onsite">On-site</option><option value="hybrid">Hybrid</option><option value="remote">Remote</option></select></label>
          <label>City<input name="city" defaultValue={v("city")} maxLength={120} /></label>
          <label>State / region<input name="region" defaultValue={v("region")} maxLength={120} /></label>
          <label>Country<input name="country" defaultValue={v("country")} maxLength={120} placeholder="e.g. United States" /></label>
          <label>Schedule (optional)<input name="schedule" defaultValue={v("schedule")} maxLength={200} placeholder="e.g. Weekends, 20 hours a week" /></label>
        </div>
        <label>Description<textarea name="description" defaultValue={v("description")} rows={7} maxLength={8000} required placeholder="What the job involves, who you're looking for and what a great hire looks like." /></label>
        <label>Requirements (optional)<textarea name="requirements" defaultValue={v("requirements")} rows={4} maxLength={4000} placeholder="Experience, certifications (CPR, CNA…), languages, driving licence…" /></label>
        <label>Benefits (optional)<textarea name="benefits" defaultValue={v("benefits")} rows={3} maxLength={2000} /></label>
      </fieldset>
      <fieldset><legend>Pay</legend>
        <div className="cand-g">
          <label>From<input name="salary_min" defaultValue={v("salary_min")} inputMode="decimal" placeholder="18" /></label>
          <label>To<input name="salary_max" defaultValue={v("salary_max")} inputMode="decimal" placeholder="22" /></label>
          <label>Per<select name="pay_frequency" defaultValue={v("pay_frequency", init.title ? "" : "hour")}><option value="hour">Hour</option><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option><option value="year">Year</option><option value="">Not stated</option></select></label>
          <label>Currency<input name="currency" maxLength={3} defaultValue={v("currency", "USD")} /></label>
        </div>
      </fieldset>
      <fieldset><legend>How people apply</legend>
        <div className="cand-chips">
          <label><input type="radio" name="application_method" value="platform" checked={method === "platform"} onChange={() => setMethod("platform")} /> On Tokunbo Central (recommended)</label>
          <label><input type="radio" name="application_method" value="external" checked={method === "external"} onChange={() => setMethod("external")} /> On my own website</label>
        </div>
        {method === "external" && <label>Application link<input name="application_url" defaultValue={v("application_url")} type="url" placeholder="https://" required /></label>}
      </fieldset>
      <label className="check"><input type="checkbox" name="agree" required /> <span>This is a real job, I won&rsquo;t ask applicants to pay anything, and I agree to the <a href="/terms/" target="_blank">terms</a>.</span></label>
      <p className="hint">{editId ? "Saving changes keeps your job's dates and payment. Changes get the same safety check." : <>{credits > 0 ? `You have ${credits} job credit${credits === 1 ? "" : "s"}. Posting uses one.` : `A job post is $${price} and stays up for 90 days.`} Every job gets a quick safety check before it goes live.</>}</p>
      {state?.error && <p className="auth-error" role="alert">{state.error}</p>}
      <div className="cand-save"><button className="btn" type="submit" disabled={pending}>{pending ? "Saving…" : editId ? "Save changes" : "Submit job"}</button></div>
    </form>
  );
}
