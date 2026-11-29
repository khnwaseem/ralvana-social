// Building blocks of the public pages: the page hero with its breadcrumb, and the closing call to action.
import Link from "next/link";
import { accountUrl } from "@/lib/site";
import { breadcrumbLd, JsonLd } from "@/lib/seo";

type Crumb = { name: string; path: string };

export function PageHero({ crumbs, kicker, title, accent, after, lead, children }: {
  crumbs: Crumb[]; kicker: string; title: string; accent?: string; after?: string; lead: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <>
      <JsonLd data={breadcrumbLd(crumbs)} />
      <section className="wrap hero" style={{ paddingBottom: 24 }}>
        <div className="stack" style={{ gap: 18 }}>
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">Home</Link>
            {crumbs.map((c, i) => (
              <span key={c.path} className="row" style={{ gap: 8 }}>
                <span aria-hidden="true">/</span>
                {i === crumbs.length - 1 ? <span aria-current="page">{c.name}</span> : <Link href={c.path}>{c.name}</Link>}
              </span>
            ))}
          </nav>
          <span className="kicker">{kicker}</span>
          <h1>{title}{accent && <> <span className="accent">{accent}</span></>}{after && <> {after}</>}</h1>
          <p className="lead" style={{ marginTop: 0 }}>{lead}</p>
          {children}
        </div>
      </section>
    </>
  );
}

export function Cta({ title = "Your next month of posts, planned this afternoon.", body = "Connect your accounts in two minutes. Sign up once with your Ralvana account." }: { title?: string; body?: string }) {
  return (
    <section className="wrap sec">
      <div className="cta">
        <div className="stack" style={{ gap: 8 }}><h2>{title}</h2><span style={{ color: "#E8ECFF" }}>{body}</span></div>
        <div className="row"><a className="btn lg" href={accountUrl("signup")}>Start free →</a><Link className="btn lg" href="/pricing">See prices</Link></div>
      </div>
    </section>
  );
}
