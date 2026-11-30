"use client";
// The image editor, loaded only when it opens (fabric.js stays out of the page bundles).
import dynamic from "next/dynamic";
export const LazyImageEditor = dynamic(() => import("./ImageEditor"), { ssr: false, loading: () => <div className="ie" style={{ display: "grid", placeItems: "center" }}><p className="muted">Loading the editor…</p></div> });
