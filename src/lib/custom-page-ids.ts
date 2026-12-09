/** WordPress pages (by id) that the new app renders itself; see src/lib/custom-pages.ts. */
export const CUSTOM_PAGE_IDS = ["959", "931", "960", "969", "157"];

/**
 * Plain WordPress pages (text, headings, lists, buttons; no forms or scripts) shown from their stored blocks:
 * About, Privacy Policy, Ad & Affiliate Disclosure, Terms of Use, iCount Privacy Notice, Community Guidelines,
 * Delete Your Account, Contact (with the contact form) and Newsletter (Beehiiv embed), and the form pages Share your story, Nominate, Submit an event and
 * List your business (Forminator forms rebuilt in src/lib/site-forms.ts).
 */
export const SIMPLE_PAGE_IDS = ["16", "3", "22", "23", "976", "2374", "4773", "20", "17", "19", "81", "412", "889"];

export const APP_PAGE_IDS = [...CUSTOM_PAGE_IDS, ...SIMPLE_PAGE_IDS];
