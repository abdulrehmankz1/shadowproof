"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { diff } from "@/lib/diff";

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** A value with the parts that differ from `expected` under a highlighter mark. */
export function MarkedValue({ actual, expected }: { actual: string; expected?: string }) {
  const root = useRef<HTMLSpanElement>(null);
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          ".hl",
          { "--hl": 0 },
          { "--hl": 1, duration: 0.5, ease: "power2.out", stagger: 0.08, scrollTrigger: { trigger: root.current, start: "top 85%", once: true } },
        );
      });
      return () => mm.revert();
    },
    { scope: root },
  );
  return (
    <span ref={root}>
      {diff(expected, actual).map((t, i) => (t.changed ? <mark key={i} className="hl">{t.text}</mark> : <span key={i}>{t.text}</span>))}
    </span>
  );
}
