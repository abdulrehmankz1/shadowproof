# Design skills

Claude Code loads these skills for UI work in this repository. They are copied
from open-source projects, and each folder keeps its upstream licence.

| Skill | Source | Licence | What it is for |
| --- | --- | --- | --- |
| `frontend-design-deslop` | [samber/cc-skills](https://github.com/samber/cc-skills/tree/e5d716ee487337a59875121469094e8fa0e84fbe/skills/frontend-design-deslop) | MIT, © 2026 Samuel Berthe | Rules against the generic "AI-made" look: fonts, accents, layouts and effects to avoid |
| `color-expert` | [meodai/skill.color-expert](https://github.com/meodai/skill.color-expert/tree/5bf7c7704d56bccc6aeea38c36bcf449abe56a6c) | CC BY 4.0, by David Aerne (meodai) | Choosing a palette: OKLCH ramps, semantic tokens, contrast checks |
| `color-palette` | [jezweb/claude-skills](https://github.com/jezweb/claude-skills/tree/1260fa7439b36b18dbf16648ccc7fb44783f6c23/plugins/design-assets/skills/color-palette) | MIT, © 2025 Jeremy Dawes (Jezweb) | Turning a brand colour into Tailwind v4 tokens with paired foregrounds |

Changes: `color-expert` is trimmed to its `SKILL.md`, licence, notices and the
reference index (`INDEX.md`, moved from `references/INDEX.md`); the 180+
reference files it points to are in the upstream repository. The evals folder
of `frontend-design-deslop` is left out. No skill text was edited.

How this repository applies them is in `DESIGN.md`.
