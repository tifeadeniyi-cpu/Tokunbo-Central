export function JobsSubnav({ current }: { current: string }) {
  const links: [string, string][] = [["/community/jobs/", "Find jobs"], ["/community/jobs/candidates/", "Find candidates"], ["/community/jobs/profile/", "My candidate profile"],
    ["/community/jobs/resume/", "Resume builder"], ["/community/jobs/post/", "Post a job"]];
  return (
    <nav className="jobs-sub" aria-label="Jobs menu">
      {links.map(([h, l]) => <a key={h} href={h} className={h === current ? "on" : undefined} aria-current={h === current ? "page" : undefined}>{l}</a>)}
    </nav>
  );
}
