"use client";
// An account's picture. Meta's picture links expire after a while, so a broken one falls back to
// the first letter of the name.
import { useState } from "react";

export function Avatar({ src, name, size = 40 }: { src?: string; name: string; size?: number }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className="acct-pic" aria-hidden="true" style={{ width: size, height: size, fontSize: size * 0.45 }}>{name.replace(/^@/, "")[0]?.toUpperCase()}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="acct-img" src={src} alt="" width={size} height={size} onError={() => setBroken(true)} />;
}
