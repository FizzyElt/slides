import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import type { Deck } from "./decks.ts";

import { DIST_DIR, ROOT_DIR, discoverDecks } from "./decks.ts";

function escapeHtml(text: string): string {
    return text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

function renderIndexHtml(decks: Deck[]): string {
    const items = decks
        .map(
            (deck) => `      <li>
        <a href="./${escapeHtml(deck.slug)}/">
          <span>${escapeHtml(deck.title)}</span>
          <code>${escapeHtml(deck.slug)}</code>
        </a>
      </li>`,
        )
        .join("\n");

    return `<!doctype html>
<html lang="zh-Hant">

<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Slides</title>
  <style>
    :root {
      color-scheme: light dark;
      font-family:
        Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
        "Segoe UI", sans-serif;
      background: Canvas;
      color: CanvasText;
    }

    body {
      margin: 0;
      min-height: 100vh;
    }

    main {
      width: min(960px, calc(100% - 32px));
      margin: 0 auto;
      padding: 56px 0;
    }

    h1 {
      margin: 0 0 24px;
      font-size: clamp(2rem, 6vw, 4rem);
      line-height: 1;
    }

    ul {
      display: grid;
      gap: 12px;
      padding: 0;
      margin: 0;
      list-style: none;
    }

    a {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      min-height: 64px;
      padding: 16px 18px;
      border: 1px solid color-mix(in srgb, CanvasText 16%, transparent);
      border-radius: 8px;
      color: inherit;
      text-decoration: none;
    }

    a:hover {
      border-color: color-mix(in srgb, CanvasText 40%, transparent);
    }

    span {
      font-size: 1.125rem;
      font-weight: 650;
    }

    code {
      font-size: 0.875rem;
      opacity: 0.68;
    }
  </style>
</head>

<body>
  <main>
    <h1>Slides</h1>
    <ul>
${items}
    </ul>
  </main>
</body>

</html>
`;
}

const requestedSlugs = process.argv.slice(2).filter((arg) => !arg.startsWith("-"));
const allDecks = discoverDecks({ includeDrafts: requestedSlugs.length > 0 });

const targetDecks: Deck[] =
    requestedSlugs.length > 0
        ? requestedSlugs.map((slug) => {
              const found = allDecks.find((deck) => deck.slug === slug);
              if (!found) {
                  console.error(`Unknown deck: "${slug}"`);
                  console.error(`Available decks: ${allDecks.map((d) => d.slug).join(", ")}`);
                  process.exit(1);
              }
              return found;
          })
        : allDecks;

if (targetDecks.length === 0) {
    console.error("No decks found under decks/.");
    process.exit(1);
}

if (requestedSlugs.length === 0) {
    rmSync(DIST_DIR, { recursive: true, force: true });
}
mkdirSync(DIST_DIR, { recursive: true });

for (const deck of targetDecks) {
    const outDir = path.join(DIST_DIR, deck.slug);
    rmSync(outDir, { recursive: true, force: true });
    console.log(`\n==> Building ${deck.slug} (${deck.title})`);

    const result = spawnSync(
        "pnpm",
        [
            "exec",
            "slidev",
            "build",
            deck.entryFile,
            "--out",
            outDir,
            "--base",
            "./",
            "--router-mode",
            "hash",
            "--download=false",
        ],
        {
            cwd: ROOT_DIR,
            stdio: "inherit",
        },
    );

    if (result.status !== 0) {
        process.exit(result.status ?? 1);
    }
}

const indexDecks = discoverDecks({ includeDrafts: false });
writeFileSync(path.join(DIST_DIR, "index.html"), renderIndexHtml(indexDecks), "utf8");
console.log(`\nGenerated dist/index.html with ${indexDecks.length} deck(s).`);
