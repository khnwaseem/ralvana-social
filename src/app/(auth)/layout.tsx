import Link from "next/link";
import { Mark } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <header className="top"><div className="wrap"><Link href="/" className="brand"><Mark /> Ralvana <span className="accent">Social</span></Link></div></header>
      <main className="wrap" style={{ flex: 1, display: "grid", placeItems: "center", paddingBlock: 48 }}>
        <div style={{ width: "100%", maxWidth: 480 }}>{children}</div>
      </main>
    </div>
  );
}
