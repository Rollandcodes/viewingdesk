const wa = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '905338425559';
const walkthrough = `https://wa.me/${wa}?text=${encodeURIComponent('Hi, I would like a ViewingDesk product walkthrough for my agency.')}`;
const features = [
  ['Centralised enquiries','Website forms, WhatsApp click-to-chat and manual entries land in one agency workspace — nothing sits in a personal phone.'],
  ['Lead qualification','Transparent, explainable scoring from budget fit, move-in urgency, viewing readiness and completeness. Never personal traits.'],
  ['Viewing scheduling','Requested, confirmed, rescheduled, cancelled — a viewing is booked only when your agency confirms it. No double-bookings.'],
  ['Follow-ups that happen','Due follow-ups surface every morning so enquiries do not go cold after hours.'],
  ['Property management','Listings with price, area, bedrooms and availability, ready to match against new enquiries.'],
  ['Multilingual replies','English, Turkish, Russian and Greek templates, with AI-drafted replies your team reviews before sending.'],
  ['Team collaboration','Owners, managers and agents with role-based access. Each agency sees only its own data, enforced in the database.'],
  ['Agency analytics','Enquiries, qualification rate, viewing conversion and follow-up completion from your real records.'],
];
export default function Page(){
  return <div className='site'>
    <header className='site-nav'>
      <a className='brand brand-dark' href='/'>Viewing<span>Desk</span><small>by NorthStay Tech</small></a>
      <nav aria-label='Public'>
        <a href='#product'>Product</a><a href='#features'>Features</a><a href='#how'>How it works</a><a href='#pricing'>Pricing</a><a href='#faq'>FAQ</a>
        <a href='/login'>Login</a>
        <a className='btn btn-sm' href={walkthrough} target='_blank' rel='noreferrer'>Book a walkthrough</a>
      </nav>
    </header>
    <section className='hero'>
      <div>
        <p className='eyebrow'>The enquiry-to-viewing operating system</p>
        <h1>Every property enquiry deserves a response.</h1>
        <p className='hero-sub'>Capture property enquiries, qualify prospects, manage follow-ups and coordinate property viewings from one intelligent workspace. From the first enquiry to the confirmed viewing, every prospect stays organised.</p>
        <p className='hero-market'>Built for property agencies across Northern Cyprus and the Republic of Cyprus — one platform, distinct market settings.</p>
        <div className='hero-ctas'>
          <a className='btn' href={walkthrough} target='_blank' rel='noreferrer'>Book a walkthrough</a>
          <a className='btn btn-ghost' href='#features'>Explore features</a>
        </div>
        <p className='hero-note'>English · Türkçe · Русский · Ελληνικά &nbsp;·&nbsp; +357 and +90 numbers supported</p>
      </div>
      <div className='product-preview' id='product' aria-label='ViewingDesk dashboard preview'>
        <div className='preview-head'><span className='dot-live'/>Agency workspace<span className='pill pill-hot'>Live data only</span></div>
        <div className='preview-stats'>
          <div><b>Enquiries</b><span>captured &amp; scored</span></div>
          <div><b>Viewings</b><span>confirmed by you</span></div>
          <div><b>Follow-ups</b><span>due today</span></div>
        </div>
        <ul className='preview-rows'>
          <li><span>New enquiry qualified</span><span className='pill pill-hot'>Reply first</span></li>
          <li><span>Viewing requested — awaiting your confirmation</span><span className='pill'>Pending</span></li>
          <li><span>Follow-up due</span><span className='pill pill-pink'>Today</span></li><li><span>Lead pipeline · New → Qualified → Viewing → Outcome</span><span className='pill'>Tracked</span></li><li><span>Property record linked to enquiry</span><span className='pill'>Matched</span></li>
        </ul>
        <p className='preview-foot'>Illustrative interface. Your dashboard shows only your agency’s real records.</p>
      </div>
    </section>
    <section className='section' id='features'>
      <p className='eyebrow'>Problem → solution</p>
      <h2>Enquiries arrive at night. Replies happen… eventually.</h2>
      <p className='lede'>Tenants message on WhatsApp after hours, agents reply from personal phones, and viewings are arranged in scattered chats. ViewingDesk gives every enquiry a record, a score, an owner and a next step.</p>
      <ul className='problem-list'><li>Enquiries across WhatsApp, portals and walk-ins</li><li>Missed follow-ups after hours</li><li>Prospect details in personal phones</li><li>Viewings arranged in scattered chats</li><li>No visibility across agents</li></ul><div className='feature-grid bento'>
        {features.map(([t,d])=><article key={t} className='feature'><h3>{t}</h3><p>{d}</p></article>)}
      </div>
    </section>
    <section className='section alt' id='how'>
      <p className='eyebrow'>How it works</p><h2>From enquiry to confirmed viewing</h2>
      <ol className='steps'>
        <li><b>1. Capture the enquiry</b><p>Share your agency enquiry link or QR code on listings, Instagram and WhatsApp. Enquiries arrive with consent recorded.</p></li>
        <li><b>2. Qualify the prospect</b><p>Budget, area, move-in date and viewing readiness are scored transparently, so your team replies to the right people first.</p></li>
        <li><b>3. Follow up</b><p>Due follow-ups surface daily; prepared replies in four languages, sent by your team.</p></li><li><b>4. Schedule a viewing</b><p>Request, confirm, reschedule or cancel — booked only when your agency confirms.</p></li><li><b>5. Track the outcome</b><p>Conversion and agent activity from your real records.</p></li>
      </ol>
    </section>
    <section className='section' id='markets'>
      <p className='eyebrow'>Markets &amp; languages</p><h2>Serving property agencies across Cyprus</h2>
      <p className='lede'>One configurable platform for both markets — Republic of Cyprus and Northern Cyprus — with market, currency, timezone, phone format and operating hours set per agency. Locations from Limassol, Nicosia, Larnaca and Paphos to Kyrenia/Girne, Famagusta, Iskele, Lefke and Güzelyurt, plus your own areas.</p>
      <div className='lang-row'><span>English</span><span>Türkçe</span><span>Русский</span><span>Ελληνικά</span></div>
      <p className='meta-note'>Greek translations are flagged for native-speaker review. Legal requirements differ by market; agencies should take local advice.</p>
    </section>
    <section className='section alt' id='pricing'>
      <p className='eyebrow'>Pricing</p><h2>Simple pilot pricing</h2>
      <div className='price-grid'>
        <article className='price'><h3>Starter</h3><p className='amount'>€49<span>/month</span></p><ul><li>Enquiry capture &amp; lead scoring</li><li>Properties &amp; viewings</li><li>Follow-up reminders</li><li>WhatsApp click-to-chat templates</li></ul><a className='btn btn-ghost' href='/register'>Get started</a></article>
        <article className='price featured'><span className='pill pill-hot'>For growing teams</span><h3>Growth</h3><p className='amount'>€99<span>/month</span></p><ul><li>Everything in Starter</li><li>Team roles &amp; assignments</li><li>Analytics &amp; inbox</li><li>AI-drafted replies (reviewed by you)</li></ul><a className='btn' href='/register'>Get started</a></article>
        <article className='price'><h3>Agency setup</h3><p className='amount'>€149<span> one-time</span></p><ul><li>Agency configuration</li><li>Listings &amp; team onboarding</li><li>Enquiry link &amp; QR setup</li></ul><a className='btn btn-ghost' href={walkthrough} target='_blank' rel='noreferrer'>Book a walkthrough</a></article>
      </div>
      <p className='meta-note'>Pilot agencies are invoiced manually while online payments are finalised. No payment is taken on this site.</p>
    </section>
    <section className='section' id='faq'>
      <p className='eyebrow'>FAQ</p><h2>Honest answers</h2>
      <div className='faq'>
        <details><summary>Does ViewingDesk send WhatsApp messages automatically?</summary><p>Not yet. Version 1 opens WhatsApp with a prepared message and you press send. Official WhatsApp Business Platform integration is phase 2 and will be labelled clearly when live.</p></details>
        <details><summary>Is the lead score AI?</summary><p>The score is a transparent fixed-rule model and shows its reasons. AI is used only to draft replies and summaries where configured, and your team reviews every draft.</p></details>
        <details><summary>Can other agencies see our leads?</summary><p>No. Every record belongs to one agency and row-level security in the database restricts access to that agency’s members.</p></details>
        <details><summary>Which Cyprus market is supported?</summary><p>Both. Each agency configures its market, locations, currency, timezone and phone formats; the platform does not treat them as one legal jurisdiction.</p></details>
      <details><summary>What is ViewingDesk and who is it for?</summary><p>A property enquiry-to-viewing workspace for agencies, property managers and student accommodation providers.</p></details>
        <details><summary>Can multiple agents use one workspace?</summary><p>Yes — owners, managers and agents with role-based access and database-level agency isolation.</p></details>
        <details><summary>How do I get started?</summary><p>Book a walkthrough or register, create your agency, add your first property and share your enquiry link.</p></details>
      </div>
    </section>
    <section className='cta-band'>
      <h2>Make every property enquiry count.</h2><p>Bring your enquiries, follow-ups and viewings into one organised workspace.</p>
      <div className='hero-ctas'><a className='btn' href={walkthrough} target='_blank' rel='noreferrer'>Book a walkthrough</a><a className='btn btn-light' href='/register'>Get started</a></div>
    </section>
    <footer className='site-footer'>
      <div><a className='brand' href='/'>Viewing<span>Desk</span></a><p>By NorthStay Tech · Lefke, Cyprus</p></div>
      <nav aria-label='Footer'><a href='#product'>Product</a><a href='#features'>Features</a><a href='#pricing'>Pricing</a><a href={walkthrough} target='_blank' rel='noreferrer'>Contact</a><a href='/privacy'>Privacy Policy</a><a href='/privacy'>Terms of Service</a></nav>
      <p>© {new Date().getFullYear()} NorthStay Tech. Pilot invoicing is manual; no online payments yet.</p>
    </footer>
  </div>;
}
