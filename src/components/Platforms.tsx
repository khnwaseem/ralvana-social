import { PlatformLogo } from "./PlatformLogo";
import { PLATFORMS } from "@/lib/site";

/** The networks Ralvana Social publishes to: live ones first, then what's coming. */
export function Platforms({ id = "platforms" }: { id?: string }) {
  return (
    <section id={id} className="wrap sec">
      <div className="sec-h">
        <h2>Supported<br />platforms</h2>
        <p>Connect each account with the network&apos;s own secure sign-in, then plan and publish to all of them from one calendar.</p>
      </div>
      <ul className="plats">
        {PLATFORMS.map((p) => (
          <li key={p.id} className={p.status === "soon" ? "soon" : undefined}>
            <div className="row between" style={{ alignItems: "flex-start" }}>
              <PlatformLogo id={p.id} />
              {p.status === "live" ? <span className="badge teal"><span className="dot" />Live</span> : <span className="badge amber">Coming soon</span>}
            </div>
            <h3>{p.name}</h3>
            <p className="muted">{p.what}</p>
            {p.note && <span className="label">{p.note}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
