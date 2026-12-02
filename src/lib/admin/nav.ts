import type { Cap } from "@/lib/admin/permissions";

/**
 * The 23 workspaces from the portal spec, grouped as in the blueprint. `status` is honest about what works:
 * live = working against real data, partial = some tabs work and the rest explain their dependency,
 * planned = the data or provider isn't on the new app yet (the page says what's needed).
 */
export type NavItem = { key: string; label: string; href: string; cap: Cap; status: "live" | "partial" | "planned"; icon: string };
export type NavGroup = { label: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  { label: "Operate", items: [
    { key: "dashboard", label: "Command Center", href: "/manage/", cap: "portal.view", status: "live", icon: "home" },
    { key: "inbox", label: "Approval Inbox", href: "/manage/inbox/", cap: "queue.review", status: "live", icon: "inbox" },
    { key: "support", label: "Support & Disputes", href: "/manage/support/", cap: "support.handle", status: "partial", icon: "headset" },
  ] },
  { label: "People & Trust", items: [
    { key: "members", label: "Members & Organizations", href: "/manage/members/", cap: "members.view", status: "live", icon: "users" },
    { key: "community", label: "Community & Moderation", href: "/manage/community/", cap: "community.moderate", status: "live", icon: "chat" },
  ] },
  { label: "Publish", items: [
    { key: "editorial", label: "Editorial & Media", href: "/manage/editorial/", cap: "content.edit", status: "partial", icon: "image" },
    { key: "stories", label: "Stories & Submissions", href: "/manage/stories/", cap: "content.edit", status: "live", icon: "file" },
    { key: "homepage", label: "Homepage & Merchandising", href: "/manage/m/homepage/", cap: "content.publish", status: "planned", icon: "layout" },
  ] },
  { label: "Marketplace", items: [
    { key: "directory", label: "Directory & Claims", href: "/manage/directory/", cap: "directory.manage", status: "live", icon: "book" },
    { key: "requests", label: "Service Requests", href: "/manage/m/requests/", cap: "directory.manage", status: "planned", icon: "send" },
    { key: "jobs", label: "Jobs & Careers", href: "/manage/m/jobs/", cap: "directory.manage", status: "planned", icon: "briefcase" },
    { key: "gigs", label: "Gigs & Bookings", href: "/manage/m/gigs/", cap: "directory.manage", status: "planned", icon: "calendar-check" },
    { key: "events", label: "Events & Ticketing", href: "/manage/events/", cap: "directory.manage", status: "partial", icon: "calendar" },
    { key: "artists", label: "Artists & Music", href: "/manage/m/artists/", cap: "directory.manage", status: "planned", icon: "mic" },
  ] },
  { label: "Growth", items: [
    { key: "recognition", label: "Recognition & Spotlights", href: "/manage/m/recognition/", cap: "community.moderate", status: "planned", icon: "star" },
    { key: "tokens", label: "Tokens & Referrals", href: "/manage/tokens/", cap: "tokens.view", status: "live", icon: "coin" },
    { key: "campaigns", label: "Advertising & Campaigns", href: "/manage/m/campaigns/", cap: "comms.manage", status: "planned", icon: "megaphone" },
    { key: "newsletter", label: "Newsletter & Communications", href: "/manage/newsletter/", cap: "comms.manage", status: "partial", icon: "mail" },
  ] },
  { label: "Insights & Platform", items: [
    { key: "resources", label: "Resources, Travel & Data", href: "/manage/m/resources/", cap: "content.edit", status: "planned", icon: "globe" },
    { key: "icount", label: "iCount Administration", href: "/manage/icount/", cap: "icount.view", status: "partial", icon: "layers" },
    { key: "finance", label: "Finance & Pricing", href: "/manage/finance/", cap: "finance.view", status: "partial", icon: "card" },
    { key: "analytics", label: "Analytics & Reports", href: "/manage/m/analytics/", cap: "finance.view", status: "planned", icon: "chart" },
    { key: "settings", label: "Settings, Access & Health", href: "/manage/settings/", cap: "portal.view", status: "live", icon: "gear" },
  ] },
];

/** What each planned workspace needs before it can be built on real data. Shown on its page. */
export const PLANNED: Record<string, { title: string; summary: string; tabs: string[]; needs: string[]; source: string }> = {
  homepage: { title: "Homepage & Merchandising", summary: "Schedule featured slots, banners and navigation without a code change.", tabs: ["Homepage", "Featured slots", "Navigation", "Banners", "Experiments"],
    needs: ["The home page still renders from WordPress (Code Snippet 74 and 43). Its slots become editable here once the migration thread rebuilds it on the new app.", "Sponsored banners (Snippet 51) need the campaigns data moved first so paid placements can reference their order."], source: "WordPress Code Snippets 43, 49, 51, 74" },
  requests: { title: "Service Requests", summary: "Route requests to eligible providers while keeping requester details private.", tabs: ["Open requests", "Provider responses", "Matching rules", "Closed", "Reports"],
    needs: ["No tc_service_req records exist in the WordPress export, and the request form still runs on WordPress (Snippet 73).", "Provider eligibility depends on business tiers (Snippet 33), which haven't moved yet."], source: "post type tc_service_req (0 records)" },
  jobs: { title: "Jobs & Careers", summary: "Jobs, employers, candidates, posting credits and safety holds.", tabs: ["Jobs", "Employers", "Candidates", "Applications support", "Plans & credits", "Safety holds"],
    needs: ["Jobs, applications and resumes are still served by WordPress (Snippets 34, 36, 117, 150, 159). The export holds no job or application rows yet.", "Posting-credit ledger lives in WordPress user meta; it needs an import before credits can be adjusted here."], source: "post type tc_application, WordPress user meta" },
  gigs: { title: "Gigs & Bookings", summary: "Seller listings through booking, completion and payout readiness.", tabs: ["Gigs", "Bookings", "Providers", "Cancellations", "Disputes", "Payout readiness"],
    needs: ["Gigs run on WordPress (Snippets 235 to 257) with Stripe and Paystack payouts. One $0 gig order exists so far (it shows under Finance).", "Payout release must call the provider through a verified integration; the new app has no Stripe or Paystack keys yet."], source: "post types tc_gig, tc_gig_order, tc_booking" },
  artists: { title: "Artists & Music", summary: "Artist profiles, claims, releases, spotlights and booking inquiries.", tabs: ["Artists", "Claims", "Releases", "Spotlights", "Booking inquiries"],
    needs: ["The 88 artist profiles (tc_artist) are being ported by the migration thread for /music/. Claims and booking inquiries come next.", "Spotlight orders ($100/month, Snippet 206) need the payments link."], source: "post types tc_artist, tc_artist_claim" },
  recognition: { title: "Recognition & Spotlights", summary: "Member recognition and editorial nominations with nominee consent.", tabs: ["Recognition wall", "Nominations", "Nominee consent", "Production", "Distribution"],
    needs: ["Recognition tables (tc_recog, tc_recognitions) weren't included in the WordPress export. Re-run the exporter with those tables to bring them across.", "Spotlight nominations arrive through Forminator form 86; that form has no entries yet."], source: "tables tc_recog, tc_recognitions" },
  campaigns: { title: "Advertising & Campaigns", summary: "Paid promotions, website inventory, music packages and email/SMS campaigns.", tabs: ["Orders", "Creative review", "Inventory", "Campaign calendar", "Fulfillment", "Reports"],
    needs: ["Advertising bookings arrive through Forminator forms 900 to 923 and 4102 to 4106 (14 entries so far). Their answers are in frmt_form_entry_meta and need a transform into campaign orders.", "Payment links for bookings run through the WordPress Stripe Checkout snippet (29)."], source: "Forminator entries, post types tc_ad, tc_mpromo" },
  resources: { title: "Resources, Travel & Data", summary: "Resource cards, flights, visa guides, FX and feed health.", tabs: ["Resources", "Flights", "Visa & passport", "FX & stocks", "News / video / movie feeds", "Source health"],
    needs: ["The migration thread now builds the market, news, fashion and music feeds (src/lib/feeds). A shared source registry with last-success times is needed for a freshness view; I'll add it with that thread.", "The 95 resource platforms (tc_platform) haven't moved yet."], source: "post type tc_platform, src/lib/feeds" },
  analytics: { title: "Analytics & Reports", summary: "Acquisition, engagement, marketplace and revenue reporting with documented definitions.", tabs: ["Acquisition", "Engagement", "Marketplace", "Revenue", "Operations", "Saved reports"],
    needs: ["Site visits are in Google Analytics 4 (Snippet 113); reading them here needs a GA4 service account.", "WordPress's own daily visit counters (tc_visits, 37 days) can be shown once the data window is long enough to be meaningful."], source: "GA4, tables tc_visits, tc_author_daily" },
};
