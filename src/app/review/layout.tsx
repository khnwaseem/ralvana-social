import type { Metadata } from "next";

// The client review page is private: never indexed, and the link's secret stays in the # part.
export const metadata: Metadata = { title: "Review posts", robots: { index: false, follow: false } };

export default function ReviewLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
