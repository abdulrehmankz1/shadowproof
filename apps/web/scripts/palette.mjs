// Builds ShadowProof's colour tokens and checks every text/background pair.
// Method: the color-expert skill (meodai, CC BY 4.0), see .claude/skills/color-expert.
// Reference ramps are made in OKLCH; semantic tokens point at ramp steps;
// each pair a component draws is checked for WCAG 2 contrast in light and dark.
// Run: node scripts/palette.mjs        prints a contrast report; exits 1 if a pair fails
//      node scripts/palette.mjs --css  prints the tokens for src/app/globals.css
import { clampChroma, formatCss, wcagContrast } from "culori";

const ok = (l, c, h) => clampChroma({ mode: "oklch", l, c, h }, "oklch");
const css = (c) => formatCss(c).replace(/(\d\.\d{3})\d+/g, "$1");

// Character first: an evidence report. Cool stone neutrals, near-black ink,
// and one marker colour, a highlighter yellow, laid behind the exact value
// where your function and its twin disagree. Red and green are kept for verdicts.
const stone = (l, c = 0.005) => ok(l, c, 230);
const marker = { light: ok(0.92, 0.15, 102), dark: ok(0.42, 0.09, 102) };

const themes = {
  light: {
    background: stone(0.985, 0.003), foreground: stone(0.2, 0.012),
    card: stone(0.96), muted: stone(0.945), "muted-foreground": stone(0.46, 0.012),
    border: stone(0.87), input: stone(0.82), popover: stone(0.99, 0.002),
    primary: stone(0.2, 0.012), "primary-foreground": stone(0.985, 0.003),
    accent: stone(0.93), "accent-foreground": stone(0.2, 0.012),
    marker: marker.light, "on-marker": stone(0.2, 0.012),
    fail: ok(0.5, 0.18, 27), pass: ok(0.48, 0.12, 150),
  },
  dark: {
    background: stone(0.17, 0.006), foreground: stone(0.93, 0.006),
    card: stone(0.205, 0.007), muted: stone(0.23), "muted-foreground": stone(0.72, 0.01),
    border: stone(0.3, 0.008), input: stone(0.35, 0.008), popover: stone(0.2, 0.007),
    primary: stone(0.93, 0.006), "primary-foreground": stone(0.17, 0.006),
    accent: stone(0.26), "accent-foreground": stone(0.93, 0.006),
    marker: marker.dark, "on-marker": ok(0.97, 0.02, 102),
    fail: ok(0.72, 0.15, 27), pass: ok(0.75, 0.13, 150),
  },
};

// [text, background, minimum ratio]
const pairs = [
  ["foreground", "background", 7], ["foreground", "card", 7], ["muted-foreground", "background", 4.5],
  ["muted-foreground", "card", 4.5], ["primary-foreground", "primary", 7], ["accent-foreground", "accent", 7],
  ["on-marker", "marker", 7], ["fail", "background", 4.5], ["fail", "card", 4.5],
  ["pass", "background", 4.5], ["pass", "card", 4.5],
  ["border", "background", 1.2], ["input", "background", 1.4],
];

if (process.argv.includes("--css")) {
  for (const k of Object.keys(themes.light)) console.log(`  --${k}: light-dark(${css(themes.light[k])}, ${css(themes.dark[k])});`);
  process.exit(0);
}

let failed = 0;
for (const [name, t] of Object.entries(themes)) {
  console.log(`/* ${name} */`);
  for (const [k, v] of Object.entries(t)) console.log(`  --${k}: ${css(v)};`);
  for (const [fg, bg, min] of pairs) {
    const r = wcagContrast(t[fg], t[bg]);
    if (r < min) failed++;
    console.log(`  /* ${fg} on ${bg}: ${r.toFixed(2)} (min ${min}) ${r < min ? "FAIL" : "ok"} */`);
  }
}
process.exit(failed ? 1 : 0);
