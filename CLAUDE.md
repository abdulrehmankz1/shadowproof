# ShadowProof

Fuzzes TypeScript functions against twins: reference versions with contracts,
written in TypeScript and Rattle. npm workspaces:

- `packages/shadowproof/`: the engine and CLI.
- `examples/`: buggy billing functions and their twins.
- `apps/web/`: the static report site, built from `apps/web/public/report.json`.

## Checks

From the root: `npm run build`, `npm test`, `npm run typecheck`.
In `apps/web/`: `npm run lint`, `npm test`, `npm run palette`, `npm run build`.
After changing the engine or examples, regenerate the report with `npm run examples`.

## UI work

- Follow `DESIGN.md`. It is the source of truth for type, colour, shape and motion.
- Use the skills in `.claude/skills/`: `frontend-design-deslop` for layout and style,
  `color-expert` and `color-palette` for colour.
- Use the shadcn/ui components in `apps/web/src/components/ui/` and lucide icons.
  No bare form controls.
- Change colours only in `apps/web/scripts/palette.mjs`, then paste
  `npm run palette -- --css` into `apps/web/src/app/globals.css` and run
  `npm run palette` to recheck contrast.
- Keep animations small, and off under `prefers-reduced-motion`.

## Honesty

Don't call a twin proved unless the Rattle compiler accepted it. The report and
README say which proofs are unchecked.
