import './home.css';
import {
  ArrowRight, BarChart3, BellRing, Building2, CalendarClock, Check, ChevronDown, Clock, Coins, Globe2,
  Inbox, Languages, MessageCircleWarning, Phone, Target, TimerOff, Users, CalendarX2, Layers,
} from 'lucide-react';
import Nav, {Logo} from './_home/Nav';
import {FullPreview, HeroPreview} from './_home/Dashboard';

const wa = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || '905338425559';
const chat = (t: string) => `https://wa.me/${wa}?text=${encodeURIComponent(t)}`;
const walkthrough = chat('Hi, I would like a ViewingDesk product walkthrough for my agency.');
const contact = chat('Hi, I have a question about ViewingDesk.');

const headline = 'Every property enquiry deserves a response.';
const [headStart, headEnd] = [headline.slice(0, headline.lastIndexOf(' response.')), 'response.'];

const problems = [
  [MessageCircleWarning, 'Missed enquiries', 'Late-night messages are read once and forgotten by morning.'],
  [Layers, 'Disorganised WhatsApp threads', 'Prospects, listings and viewings are buried across personal phones.'],
  [TimerOff, 'Delayed responses', 'Without a queue, nobody knows who should reply first.'],
  [BellRing, 'Forgotten follow-ups', 'A promised call-back slips and the prospect moves on.'],
  [CalendarX2, 'Poor viewing coordination', 'Requested, confirmed and rescheduled viewings drift out of sync.'],
] as const;

const steps = [
  [Inbox, 'Capture the enquiry', 'Website forms, WhatsApp click-to-chat and manual entries land in one queue.'],
  [Target, 'Qualify the prospect', 'A transparent score from budget fit, move-in timing and completeness.'],
  [BellRing, 'Follow up', 'Assign an owner and a next step so nothing goes quiet.'],
  [CalendarClock, 'Schedule a viewing', 'A viewing is requested first and confirmed only by your agency.'],
  [BarChart3, 'Track the outcome', 'Record what happened and see conversion from real records.'],
] as const;

const plans = [
  {name: 'Starter', price: '€49', unit: '/month', blurb: 'For a single agency getting organised.', items: ['Enquiry capture and scoring', 'Property records', 'Viewing management']},
  {name: 'Growth', price: '€99', unit: '/month', blurb: 'For teams that work enquiries together.', items: ['Team access', 'Analytics', 'Shared inbox', 'AI reply drafts, reviewed by you'], featured: true},
  {name: 'Agency onboarding', price: '€149', unit: ' one-time', blurb: 'We set your agency up properly.', items: ['Agency configuration', 'Guided onboarding', 'Enquiry link setup']},
];

const faqs = [
  ['Does it send WhatsApp messages automatically?', 'Not yet. ViewingDesk prepares the message and your team presses send. The official WhatsApp Business API is planned for a later phase.'],
  ['Is the lead score AI?', 'No. Scoring uses fixed, transparent rules and shows the reasons. AI is used only to draft replies where it is configured, and your team reviews every draft.'],
  ['Can other agencies see our leads?', 'No. Row-level security in the database restricts records to members of your own agency.'],
  ['Does it support both Cyprus markets?', 'Yes. Each agency has its own market configuration. The two markets are configured separately and are not treated as one legal jurisdiction.'],
  ['Which languages are supported?', 'English, Turkish, Russian and Greek. Greek and the other translations are flagged for native-speaker review.'],
  ['Do you take online payments?', 'Not yet. Pilot plans are invoiced manually, and no payment is taken on this site.'],
] as const;

export default function Page() {
  return (
    <div className="vd3">
      <Nav walkthrough={walkthrough} />
      <main>
        {/* HERO */}
        <section className="vd3-hero">
          <div className="vd3-grid-bg" aria-hidden="true" />
          <div className="vd3-wrap vd3-hero-in">
            <div className="vd3-hero-copy">
              <span className="vd3-badge"><i /> Built for both Cyprus markets</span>
              <h1>{headStart} <span className="u">{headEnd}</span></h1>
              <p className="lede">Capture property enquiries, qualify prospects, manage follow-ups and coordinate property viewings from one intelligent workspace.</p>
              <p className="market">Built for property agencies across Northern Cyprus and the Republic of Cyprus.</p>
              <div className="vd3-ctas">
                <a className="vd3-btn" href={walkthrough} target="_blank" rel="noreferrer">Book a walkthrough <ArrowRight size={16} aria-hidden="true" /></a>
                <a className="vd3-btn ghost" href="#product">Explore the platform</a>
              </div>
              <p className="langs">English · Türkçe · Русский · Ελληνικά</p>
            </div>
            <HeroPreview />
          </div>
        </section>

        <div className="vd3-places" aria-label="Locations the product is designed around">
          <div className="vd3-wrap">
            <span>Designed around</span>
            {['Lefke', 'Girne', 'Famagusta', 'Iskele', 'Güzelyurt', 'Limassol', 'Nicosia', 'Larnaca', 'Paphos'].map((p) => <b key={p}>{p}</b>)}
          </div>
        </div>

        {/* PRODUCT */}
        <section className="vd3-sec" id="product">
          <div className="vd3-wrap">
            <div className="vd3-head">
              <p className="eyebrow">Product</p>
              <h2>One workspace. Every prospect accounted for.</h2>
              <p>Enquiry statistics, the lead pipeline, viewings and follow-ups in a single view.</p>
            </div>
            <FullPreview />
            <p className="vd3-foot">Product preview with illustrative sample data. Not a real agency, customer or live result.</p>
          </div>
        </section>

        {/* PROBLEM */}
        <section className="vd3-sec dark" id="problem">
          <div className="vd3-wrap vd3-problem">
            <div>
              <p className="eyebrow">The problem</p>
              <h2>Property enquiries shouldn’t get lost between conversations.</h2>
              <div className="vd3-chaos" aria-hidden="true">
                <div className="m a"><p>Is the 2+1 in Lefke still available?</p><small>02:14 · unanswered</small></div>
                <div className="m b"><p>Can I see it on Saturday?</p><small>buried in a group chat</small></div>
                <div className="m c"><p>Just following up…</p><small>third message · no reply</small></div>
              </div>
              <p className="vd3-foot light">Illustrative example, not a real conversation.</p>
            </div>
            <ol className="vd3-plist">
              {problems.map(([Icon, t, d], i) => (
                <li key={t}>
                  <span className="n">0{i + 1}</span>
                  <span className="ic"><Icon size={18} aria-hidden="true" /></span>
                  <div><h3>{t}</h3><p>{d}</p></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FEATURES */}
        <section className="vd3-sec" id="features">
          <div className="vd3-wrap">
            <div className="vd3-head">
              <p className="eyebrow">Features</p>
              <h2>Everything between the first message and the viewing.</h2>
            </div>
            <div className="vd3-bento">
              <article className="c6a">
                <div className="t"><Inbox size={18} aria-hidden="true" /><h3>Centralised enquiries</h3></div>
                <p>Website forms, WhatsApp click-to-chat and manual entries land in one workspace, not on personal phones.</p>
                <div className="v flow">
                  <span>Website form</span><span>WhatsApp</span><span>Manual entry</span>
                  <i aria-hidden="true" />
                  <b>One queue</b>
                </div>
              </article>
              <article className="c6b">
                <div className="t"><Target size={18} aria-hidden="true" /><h3>Lead qualification</h3></div>
                <p>An explainable score from budget fit, move-in timing and completeness. Never personal traits.</p>
                <div className="v bars">
                  {[['Budget fit', 90], ['Move-in timing', 70], ['Completeness', 82]].map(([l, w]) => (
                    <div key={l}><span>{l}</span><em><i style={{width: w + '%'}} /></em></div>
                  ))}
                </div>
              </article>
              <article className="c2">
                <div className="t"><Building2 size={18} aria-hidden="true" /><h3>Property management</h3></div>
                <p>Listings linked to the enquiries they attract.</p>
                <div className="v list"><span>Lefke 2+1 <em>3 enquiries</em></span><span>Girne studio <em>2 enquiries</em></span></div>
              </article>
              <article className="c2">
                <div className="t"><CalendarClock size={18} aria-hidden="true" /><h3>Viewing scheduling</h3></div>
                <p>Requested is not booked. Only your agency confirms.</p>
                <div className="v list"><span>Sat 11:00 <em className="ok">Confirmed</em></span><span>Mon 10:30 <em>Requested</em></span></div>
              </article>
              <article className="c2">
                <div className="t"><BellRing size={18} aria-hidden="true" /><h3>Follow-up management</h3></div>
                <p>Every prospect keeps an owner and a next step.</p>
                <div className="v list"><span>Send details <em className="due">Due today</em></span><span>Confirm slot <em>Tomorrow</em></span></div>
              </article>
              <article className="c2">
                <div className="t"><Users size={18} aria-hidden="true" /><h3>Team collaboration</h3></div>
                <p>Role-based access with agency data isolation at database level.</p>
                <div className="v avs"><i>A</i><i>M</i><i>S</i><span>Assigned to you</span></div>
              </article>
              <article className="c2">
                <div className="t"><Languages size={18} aria-hidden="true" /><h3>Multilingual communication</h3></div>
                <p>Work in the language your prospects write in.</p>
                <div className="v chips"><span>EN</span><span>TR</span><span>RU</span><span>EL</span></div>
              </article>
              <article className="c2">
                <div className="t"><BarChart3 size={18} aria-hidden="true" /><h3>Performance analytics</h3></div>
                <p>Conversion measured from your real records.</p>
                <div className="v mini" aria-hidden="true"><i style={{height: '40%'}} /><i style={{height: '62%'}} /><i style={{height: '50%'}} /><i style={{height: '86%'}} /><i style={{height: '70%'}} /></div>
              </article>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section className="vd3-sec tint" id="how">
          <div className="vd3-wrap vd3-how">
            <div className="vd3-head left">
              <p className="eyebrow">How it works</p>
              <h2>Capture. Qualify. Follow up. View. Track.</h2>
              <p>A simple path from the first message to a recorded outcome.</p>
            </div>
            <ol className="vd3-tl">
              {steps.map(([Icon, t, d], i) => (
                <li key={t}>
                  <span className="node">0{i + 1}</span>
                  <div className="card"><span className="ic"><Icon size={18} aria-hidden="true" /></span><div><h3>{t}</h3><p>{d}</p></div></div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* CYPRUS */}
        <section className="vd3-sec" id="markets">
          <div className="vd3-wrap">
            <div className="vd3-head">
              <p className="eyebrow">Cyprus coverage</p>
              <h2>Two markets, configured separately.</h2>
              <p>Each agency sets its own market, so currency, timezone, phone format, operating hours and languages match how it actually works. The two markets are not treated as one legal jurisdiction.</p>
            </div>
            <div className="vd3-markets">
              {[
                ['Northern Cyprus', 'Lefke · Girne · Famagusta · Iskele · Güzelyurt', '+90 …'],
                ['Republic of Cyprus', 'Limassol · Nicosia · Larnaca · Paphos', '+357 …'],
              ].map(([n, loc, ph]) => (
                <article key={n}>
                  <h3><Globe2 size={18} aria-hidden="true" /> {n}</h3>
                  <p className="loc">{loc}</p>
                  <dl>
                    <div><dt><Coins size={15} aria-hidden="true" /> Currency</dt><dd>Set per agency</dd></div>
                    <div><dt><Clock size={15} aria-hidden="true" /> Timezone</dt><dd>Set per agency</dd></div>
                    <div><dt><Phone size={15} aria-hidden="true" /> Phone format</dt><dd>{ph}</dd></div>
                    <div><dt><Clock size={15} aria-hidden="true" /> Operating hours</dt><dd>Set per agency</dd></div>
                    <div><dt><Languages size={15} aria-hidden="true" /> Languages</dt><dd>EN · TR · RU · EL</dd></div>
                  </dl>
                </article>
              ))}
            </div>
            <p className="vd3-foot">Legal and regulatory systems differ between the two markets. Take local advice.</p>
          </div>
        </section>

        {/* PRICING */}
        <section className="vd3-sec tint" id="pricing">
          <div className="vd3-wrap">
            <div className="vd3-head">
              <p className="eyebrow">Pricing</p>
              <h2>Pilot pricing, kept simple.</h2>
              <p>Plans are invoiced manually during the pilot. No online payment is taken on this site.</p>
            </div>
            <div className="vd3-plans">
              {plans.map((p) => (
                <article key={p.name} className={p.featured ? 'feat' : ''}>
                  {p.featured && <span className="vd3-badge solid">Most teams start here</span>}
                  <h3>{p.name}</h3>
                  <p className="bl">{p.blurb}</p>
                  <p className="price"><strong>{p.price}</strong><span>{p.unit}</span></p>
                  <ul>{p.items.map((i) => <li key={i}><Check size={16} aria-hidden="true" />{i}</li>)}</ul>
                  <a className={'vd3-btn block' + (p.featured ? ' light' : ' ghost')} href={walkthrough} target="_blank" rel="noreferrer">Book a walkthrough</a>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="vd3-sec" id="faq">
          <div className="vd3-wrap vd3-faqw">
            <div className="vd3-head left">
              <p className="eyebrow">FAQ</p>
              <h2>Honest answers.</h2>
              <p>Including what is not live yet.</p>
            </div>
            <div className="vd3-faq">
              {faqs.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}<ChevronDown size={18} aria-hidden="true" /></summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="vd3-cta">
          <div className="vd3-wrap">
            <h2>Take control of every property enquiry.</h2>
            <p>Bring your enquiries, prospects and viewings into one organised workspace.</p>
            <div className="vd3-ctas center">
              <a className="vd3-btn light" href={walkthrough} target="_blank" rel="noreferrer">Book a walkthrough <ArrowRight size={16} aria-hidden="true" /></a>
              <a className="vd3-btn outline" href={contact} target="_blank" rel="noreferrer">Contact us</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="vd3-footer">
        <div className="vd3-wrap">
          <div className="fb">
            <Logo light />
            <p>An enquiry-to-viewing workspace for property agencies across Cyprus, by NorthStay Studio.</p>
          </div>
          <nav aria-label="Product"><h4>Product</h4><a href="#product">Product</a><a href="#features">Features</a><a href="#how">How it works</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a></nav>
          <nav aria-label="Company"><h4>Company</h4><a href="/login">Login</a><a href="/register">Get started</a><a href={contact} target="_blank" rel="noreferrer">Contact us on WhatsApp</a></nav>
          <nav aria-label="Legal"><h4>Legal</h4><a href="/privacy">Privacy policy</a><a href="/terms">Terms of service</a></nav>
        </div>
        <div className="vd3-wrap vd3-copy">© {new Date().getFullYear()} NorthStay Studio. ViewingDesk is a product of NorthStay Studio.</div>
      </footer>
    </div>
  );
}
