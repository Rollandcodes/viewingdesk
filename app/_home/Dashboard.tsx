import {BellRing, CalendarClock, Inbox, LayoutDashboard, LineChart, MessageSquareText, Building2} from 'lucide-react';

const bars = [38, 52, 44, 68, 61, 84, 72];
const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const enquiries = [
  ['A. Tenant', 'Lefke 2+1 apartment', 'Website form', 88, 'Hot'],
  ['M. Buyer', 'Limassol flat', 'WhatsApp', 71, 'Qualified'],
  ['S. Student', 'Girne studio', 'Website form', 64, 'Follow up'],
  ['E. Family', 'Larnaca 3-bed', 'Manual entry', 76, 'Qualified'],
] as const;

const tone = (s: string) => (s === 'Hot' ? 'amber' : s === 'Follow up' ? 'rose' : 'teal');

export function HeroPreview() {
  return (
    <div className="vd3-win vd3-hero-win" role="img" aria-label="Illustrative preview of the ViewingDesk workspace">
      <div className="vd3-win-bar">
        <span className="vd3-dots"><i /><i /><i /></span>
        <b>Agency workspace</b>
        <span className="vd3-tag">Preview</span>
      </div>
      <div className="vd3-win-body">
        <div className="vd3-kpi3">
          {[['New enquiries', '18'], ['Awaiting reply', '5'], ['Viewings', '7']].map(([l, v]) => (
            <div key={l}><small>{l}</small><strong>{v}</strong></div>
          ))}
        </div>
        <p className="vd3-mini-h">Recent enquiries</p>
        {enquiries.slice(0, 3).map((e) => (
          <div className="vd3-row" key={e[0]}>
            <span className="vd3-av">{e[0][0]}</span>
            <div><b>{e[0]}</b><small>{e[1]}</small></div>
            <span className={'vd3-pill ' + tone(e[4])}>{e[3]}</span>
          </div>
        ))}
        <div className="vd3-spark" aria-hidden="true">
          {bars.map((h, i) => <i key={i} style={{height: h + '%', animationDelay: i * 60 + 'ms'}} className={i === 5 ? 'hi' : ''} />)}
        </div>
      </div>
      <p className="vd3-win-note">Illustrative sample data</p>
    </div>
  );
}

export function FullPreview() {
  const nav = [[LayoutDashboard, 'Overview'], [Inbox, 'Enquiries'], [Building2, 'Properties'], [CalendarClock, 'Viewings'], [MessageSquareText, 'Inbox'], [LineChart, 'Analytics']] as const;
  const stages = [['New', 18, 'ink'], ['Qualified', 11, 'teal'], ['Viewing', 7, 'amber'], ['Outcome', 4, 'green']] as const;
  const total = stages.reduce((a, s) => a + s[1], 0);
  return (
    <div className="vd3-win vd3-full" role="img" aria-label="Illustrative preview of the ViewingDesk dashboard with enquiry statistics, pipeline, viewings and follow-ups">
      <div className="vd3-win-bar">
        <span className="vd3-dots"><i /><i /><i /></span>
        <b>ViewingDesk · Overview</b>
        <span className="vd3-tag">Product preview · sample data</span>
      </div>
      <div className="vd3-full-body">
        <aside>
          {nav.map(([Icon, l], i) => (
            <span key={l} className={i === 0 ? 'on' : ''}><Icon size={15} aria-hidden="true" />{l}</span>
          ))}
        </aside>
        <div className="vd3-full-main">
          <div className="vd3-kpi4">
            {[['New enquiries', '18', 'this week'], ['Awaiting reply', '5', 'oldest first'], ['Viewings', '7', 'next 7 days'], ['Follow-ups due', '4', 'today']].map(([l, v, s]) => (
              <div key={l}><small>{l}</small><strong>{v}</strong><i>{s}</i></div>
            ))}
          </div>
          <div className="vd3-full-grid">
            <section className="vd3-card tbl">
              <h4>Recent enquiries</h4>
              {enquiries.map((e) => (
                <div className="vd3-trow" key={e[0]}>
                  <span className="vd3-av">{e[0][0]}</span>
                  <div><b>{e[0]}</b><small>{e[1]}</small></div>
                  <small className="src">{e[2]}</small>
                  <span className={'vd3-pill ' + tone(e[4])}>{e[4]} · {e[3]}</span>
                </div>
              ))}
            </section>
            <section className="vd3-card">
              <h4>Enquiries this week</h4>
              <div className="vd3-bars" aria-hidden="true">
                {bars.map((h, i) => (
                  <div key={i}><i style={{height: h + '%', animationDelay: i * 70 + 'ms'}} className={i === 5 ? 'hi' : ''} /><span>{days[i]}</span></div>
                ))}
              </div>
            </section>
            <section className="vd3-card">
              <h4>Lead pipeline</h4>
              <div className="vd3-stack" aria-hidden="true">
                {stages.map((s) => <i key={s[0]} className={s[2]} style={{flex: s[1]}} />)}
              </div>
              <ul className="vd3-legend">
                {stages.map((s) => <li key={s[0]}><i className={s[2]} />{s[0]}<b>{s[1]}</b></li>)}
              </ul>
              <small className="vd3-tot">{total} active leads</small>
            </section>
            <section className="vd3-card">
              <h4>Viewing schedule</h4>
              {[['Sat 11:00', 'Limassol flat', 'Confirmed'], ['Mon 10:30', 'Girne studio', 'Requested'], ['Tue 16:00', 'Lefke 2+1', 'Confirmed']].map((v) => (
                <div className="vd3-vrow" key={v[0]}><b>{v[0]}</b><span>{v[1]}</span><em className={v[2] === 'Confirmed' ? 'ok' : ''}>{v[2]}</em></div>
              ))}
            </section>
            <section className="vd3-card wide">
              <h4><BellRing size={14} aria-hidden="true" /> Follow-ups</h4>
              {[['S. Student', 'Send Girne studio details', 'Due today'], ['E. Family', 'Confirm Larnaca viewing slot', 'Tomorrow']].map((f) => (
                <div className="vd3-frow" key={f[0]}><span className="chk" /><div><b>{f[0]}</b><small>{f[1]}</small></div><em>{f[2]}</em></div>
              ))}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
