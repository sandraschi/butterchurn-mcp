# butterchurn-mcp — Agent Guide

## Overview
Universal visualizer toolbox (FastMCP 3.4+). Pluggable engines: **GLSL Shaders** (modern WebGL2) and **Butterchurn/MilkDrop** (legacy presets). BPM sync for mixx-dj-mcp.

## Entry Points
- `uv run butterchurn-mcp` → `butterchurn_mcp.__main__:main`

## Ports
| Role | Port |
|------|------|
| FastAPI + MCP HTTP | 10878 |
| Vite dev (SPA) | 10879 |

## Visualizer engines
| Engine | Era | Runtime |
|--------|-----|---------|
| `shader` | modern | WebGL2 GLSL (6 bundled scenes) |
| `butterchurn` | legacy | butterchurn + 500+ MilkDrop presets |

## Key Files
- `webapp/src/pages/ToolboxPage.tsx` — engine picker + scene grid + live preview
- `webapp/src/visualizers/shader/scenes.ts` — bundled GLSL fragment shaders
- `webapp/src/visualizers/shader/ShaderCanvas.tsx` — WebGL2 renderer
- `webapp/src/visualizers/registry.ts` — engine catalog
- `webapp/src/components/Visualizer.tsx` — butterchurn fullscreen
- `src/butterchurn_mcp/app.py` — `/api/visualizers`, `/api/bpm`

## Webapp routes
Dashboard · **Toolbox** · Presets · Visualizer · Tools · Settings · Logs · Help

Fullscreen: `/visualizer?engine=shader&scene=gyroid-pulse` or `?engine=butterchurn&i=42`

## Launch
```powershell
just serve
just web
```


## Fleet rules: line endings and branches

- Line endings are LF only (UTF-8, no BOM); only `.bat` and `.cmd` keep CRLF. The repo's
  `.gitattributes` (`* text=auto eol=lf`) and `.editorconfig` enforce this; do not remove or
  loosen them. If a tool wrote CRLF, convert your own files back to LF before committing, and
  never commit a whole-file line-ending diff.
- One trunk: work on the default branch. Do not leave `agent/*`, feature or WIP branches behind.
  If a risky change needs isolation, use a short-lived branch or worktree, rebase it onto the
  trunk, merge it and delete it before you finish.
- Before pushing, `git fetch` and rebase onto the remote trunk. Never force-push the trunk.
- Full rules: `mcp-central-docs/templates/agent_kit/AGENTS.md` and
  `mcp-central-docs/standards/GIT_AND_GITHUB.md`.
