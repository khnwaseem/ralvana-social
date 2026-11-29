import Link from "next/link";
import { PlatformLogo } from "./PlatformLogo";
import { PLATFORMS } from "@/lib/site";

/** The networks Ralvana Social publishes to. With `link`, each card opens its own page. */
export function Platforms({ id = "platforms", link = false, heading = true }: { id?: string; link?: boolean; heading?: boolean }) {
  return (
    <section id={id} className="wrap sec">
      {heading && (
        <div className="sec-h">
          <h2>Supported<br />platforms</h2>
          <p>Connect each account with the network&apos;s own secure sign-in, then plan and publish to all of them from one calendar.{link && <> <Link className="link" href="/platforms">All platforms →</Link></>}</p>
        </div>
      )}
      <ul className="plats">
        {PLATFORMS.map((p) => {
          const body = (
            <>
              <div className="row between" style={{ alignItems: "flex-start" }}>
                <PlatformLogo id={p.id} />
                {p.status !== "live" ? <span className="badge amber">Coming soon</span> : p.limited ? <span className="badge amber" title={p.limited}>Limited</span> : <span className="badge teal"><span className="dot" />Live</span>}
              </div>
              <h3>{p.name}</h3>
              <p className="muted">{p.what}</p>
              {p.note && <span className="label">{p.note}</span>}
              {p.limited && <small className="muted">{p.limited}</small>}
              {link && <span className="label" style={{ marginTop: "auto", color: "var(--blue)" }}>{p.name} scheduling →</span>}
            </>
          );
          return <li key={p.id} className={p.status === "soon" ? "soon" : undefined}>{link ? <Link href={`/platforms/${p.id}`} className="stack" style={{ gap: 10, textDecoration: "none", height: "100%" }}>{body}</Link> : body}</li>;
        })}
      </ul>
    </section>
  );
}
