import { ArrowUpRight, Box, Clock3, Headphones, Inbox, LayoutDashboard, MessageSquareText, ShieldCheck, Truck } from 'lucide-react';
import { getDashboard } from '../lib/dashboard';
import Link from 'next/link';
import Refresh from './refresh';
import StartButton from './start-button';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const params = await searchParams;
  const search = typeof params.q === 'string' ? params.q : '';
  const selectedStatus = typeof params.status === 'string' ? params.status : '';
  let data = null;
  try { data = await getDashboard(search, selectedStatus); } catch { /* Show a safe setup state when storage is unavailable. */ }
  return <div className="shell"><Refresh/>
    <aside className="sidebar">
      <div className="brand"><span className="brand-icon"><Truck size={19}/></span><span>Dellivery<small>NDR DESK</small></span></div>
      <div className="side-label">WORKSPACE</div>
      <nav aria-label="Main navigation"><div className="nav-active"><LayoutDashboard size={18}/> Overview</div><a href="#conversations"><MessageSquareText size={18}/> Conversations</a><a href="#shipments"><Box size={18}/> Shipments</a></nav>

    </aside>
    <main className="main">
      <header className="topbar"><div><span className="breadcrumb">Workspace</span><span className="slash">/</span><strong>Overview</strong></div><div className="header-right"><span className="pilot"><span/> Pilot workspace</span><div className="avatar">OP</div></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow">OPERATIONS OVERVIEW</div><h1>Delivery recovery desk</h1><p>Review failed deliveries, open customer chats and track the next action.</p></div></div>
        {!data && <div className="notice"><div className="notice-icon"><ShieldCheck size={19}/></div><div><strong>Shipment data is unavailable</strong><p>Check the database connection and try again.</p></div><ArrowUpRight size={18}/></div>}
        <div className="section-heading"><div><h2>Pilot activity</h2></div></div>
        <div className="cards"><Metric label="Open cases" value={data?.open} description="Open shipment cases" icon={<Inbox size={18}/>}/><Metric label="Customer replies" value={data?.contacted} description="Shipments with a reply" icon={<MessageSquareText size={18}/>}/><Metric label="Resolved" value={data?.resolved} description="Cases with an outcome" icon={<ShieldCheck size={18}/>}/><Metric label="Recovery actions" value={data?.rescued} description="Recorded in the sandbox" icon={<Truck size={18}/>}/><Metric label="Resolution time" value={data?.resolutionMinutes ?? undefined} description="Median minutes since attempt" icon={<Clock3 size={18}/>}/></div>
        <div id="shipments" className="panel"><div className="panel-head"><div><h2>Recent cases</h2><p>Latest shipments synced from the TMS sandbox.</p></div><span className="quiet-pill">{data ? `${data.shipments.length} shown` : 'No data yet'}</span></div>{data && <form className="filters" action="/"><label><span className="sr-only">Search by shipment or brand</span><input name="q" defaultValue={search} placeholder="Search shipment or brand" /></label><label><span className="sr-only">Status</span><select name="status" defaultValue={selectedStatus}><option value="">All statuses</option><option value="open">Open</option><option value="resolved">Resolved</option><option value="opted_out">Opted out</option></select></label><button type="submit">Filter</button><a href="/">Clear</a></form>}{data && data.shipments.length > 0 ? <div className="table-wrap"><table><thead><tr><th>Shipment</th><th>Brand</th><th>Reason</th><th>Status</th><th></th></tr></thead><tbody>{data.shipments.map(s => <tr key={s.id}><td>{s.awb}</td><td>{s.brand || '—'}</td><td>{s.reason_code.replaceAll('_', ' ').toLowerCase()}</td><td>{s.status === "opted_out" ? "Opted out" : s.status}</td><td>{s.status === "open" && <StartButton awb={s.awb}/>}</td></tr>)}</tbody></table></div> : <div className="empty"><div className="empty-icon"><Headphones size={24}/></div><h3>{data ? 'No matching cases' : 'Your queue will appear here'}</h3><p>{data ? 'Try a different search or status.' : 'Once the sandbox is connected, incoming delivery cases and their conversations will be shown in this space.'}</p></div>}</div>
        {data && <div id="conversations" className="panel conversation-panel"><div className="panel-head"><div><h2>Conversations</h2><p>Open a conversation to review its messages or take over.</p></div><span className="quiet-pill">{data.conversations.length} shown</span></div>{data.conversations.length ? <div className="table-wrap"><table><thead><tr><th>Shipment</th><th>Status</th><th></th></tr></thead><tbody>{data.conversations.map(c => <tr key={c.id}><td>{c.awb}</td><td>{c.status === 'opted_out' ? 'Opted out' : c.status.replaceAll('_', ' ')}</td><td><Link href={`/ops/conversations/${c.id}`}>View conversation →</Link></td></tr>)}</tbody></table></div> : <div className="empty"><h3>No conversations yet</h3><p>New conversations will appear here.</p></div>}</div>}

      </div>
    </main>
  </div>;
}

function Metric({label,description,icon,value}:{label:string;description:string;icon:React.ReactNode;value?:number}) { return <div className="metric"><div className="metric-top"><span>{label}</span><div>{icon}</div></div><div className="metric-value">{value ?? '—'}</div><p>{description}</p></div>; }
