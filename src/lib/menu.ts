// Main menu (WordPress menu 134, "Sage" menu). Paths are relative so links stay on whichever host serves the site.
export type MenuItem = { label: string; href: string; children?: MenuItem[]; cta?: boolean };

export const mainMenu: MenuItem[] = [
  { label: "Home", href: "/" },
  {
    label: "Media", href: "/stories/",
    children: [
      { label: "Blog", href: "/blog/" },
      { label: "Artists & Music", href: "/music/" },
      { label: "Tell your story", href: "/share-your-story/" },
      { label: "Write for Us", href: "/write/" },
    ],
  },
  { label: "Community", href: "/community/" },
  {
    label: "Directory", href: "/community/services/",
    children: [
      { label: "Business", href: "/directory/" },
      { label: "Church", href: "/directory/churches/" },
      { label: "Mosque", href: "/directory/mosques/" },
      { label: "Resources", href: "/resources/" },
      { label: "List your Business", href: "/list-your-business/" },
    ],
  },
  {
    label: "Career", href: "/community/jobs/",
    children: [
      { label: "Browse Jobs", href: "/community/jobs/" },
      { label: "Job Seekers", href: "/community/jobs/job-seekers/" },
      { label: "Employers", href: "/community/jobs/employers/" },
      { label: "Gigs", href: "/gigs/" },
    ],
  },
  { label: "FX Today", href: "/fx-today/" },
  {
    label: "Resources", href: "/resources/",
    children: [
      { label: "Travel", href: "/travel/" },
      { label: "Flights", href: "/travel/flights/" },
      { label: "Visa", href: "/travel/visa/" },
      { label: "Passport", href: "/travel/passport/" },
    ],
  },
  { label: "Events", href: "/events/" },
  { label: "Gigs", href: "/gigs/" },
  { label: "iCount", href: "/i-count/" },
  { label: "Advertise", href: "/advertise/" },
  { label: "Sign in / Join", href: "/sign-in/", cta: true },
];

export const footerCols: { title: string; links: [string, string][] }[] = [
  { title: "Explore", links: [["Home", "/"], ["About", "/about/"], ["Media & Stories", "/stories/"], ["Culture", "/category/culture/"], ["Events", "/events/"], ["Contact", "/contact/"]] },
  { title: "Community", links: [["Community Forum", "/community/"], ["Ask a Question", "/community/#ask"], ["iCount", "/i-count/"], ["Guidelines", "/community-guidelines/"]] },
  { title: "Opportunities", links: [["Jobs", "/community/jobs/"], ["Post a Job", "/community/jobs/post/"], ["Directory", "/directory/"], ["Services", "/community/services/"], ["Volunteer", "/contact/?topic=volunteer"]] },
  { title: "Resources", links: [["Careers", "/category/career-advice/"], ["Travel", "/category/japa/"], ["Education", "/category/japa-education/"], ["Wellness", "/?s=wellness"], ["Help Center", "/contact/"]] },
];

export const legalLinks: [string, string][] = [
  ["Privacy Policy", "/privacy-policy/"], ["Terms of Use", "/terms/"], ["Community Guidelines", "/community-guidelines/"],
  ["Cookie Policy", "/privacy-policy/#cookies"], ["Ad Disclosure", "/disclosure/"],
];

export const LOGO = "/wp-content/uploads/2026/12/tokunbo-central-logo-2026-12.png";
export const FOOTER_ART = "/wp-content/uploads/2026/10/tc-footer-art.webp";
