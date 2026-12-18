import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="site-footer"><div className="wrap">
      <div className="cols">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/img/logo-white.webp" alt="Greencross Pet Wellness Company" />
          <p className="small" style={{ marginTop: 14, maxWidth: 300 }}>GX Academy: on-demand CPD, live webinars and journal summaries for veterinarians and vet nurses.</p>
        </div>
        <div><h4>Learn</h4><Link href="/lecture-categories">Lecture Library</Link><Link href="/procedural-videos">Procedural Videos</Link><Link href="/learning-pathways">On-Demand Courses</Link><Link href="/journal-library">Journal Library</Link></div>
        <div><h4>Events</h4><Link href="/upcoming-webinars">Webinars</Link><Link href="/live-courses">Live Courses</Link><Link href="/connect26-highlights">Connect26 Highlights</Link><Link href="/scientia">Insights</Link></div>
        <div><h4>Help</h4><Link href="/faq">FAQ</Link><Link href="/contact">Contact</Link><Link href="/terms">Terms &amp; Conditions</Link><Link href="/privacy">Privacy Policy</Link></div>
      </div>
      <div className="copy"><span>© 2026 Greencross Pet Wellness Company. All rights reserved.</span><span>Demo build by WEQ Technologies · sample data only</span></div>
    </div></footer>
  );
}
