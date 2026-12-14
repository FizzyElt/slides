import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";

import { DECKS_DIR } from "./decks.ts";

function toSlug(input: string): string {
    return input
        .trim()
        .toLowerCase()
        .replaceAll(/[^a-z0-9]+/g, "-")
        .replaceAll(/^-+|-+$/g, "");
}

function toTitleCase(slug: string): string {
    return slug
        .split("-")
        .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ""))
        .join(" ");
}

function formatToday(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function renderTemplate({
    title,
    date,
    draft,
}: {
    title: string;
    date: string;
    draft: boolean;
}): string {
    const frontmatterLines = [
        "---",
        "theme: seriph",
        "transition: fade",
        `title: ${title}`,
        `date: ${date}`,
        ...(draft ? ["draft: true"] : []),
        "---",
    ];

    return `${frontmatterLines.join("\n")}

# ${title}

副標題或一句話摘要

---
layout: center
---

# 目錄

- 主題一
- 主題二
- 總結

---

# 主題一

<v-click>

- 重點一

</v-click>

<v-click>

- 重點二

</v-click>

<!--
圖片放進 public/images/ 後可用 /images/example.png 引用
-->

---
layout: center
class: text-center
---

# Thank You
`;
}

const rawArgs = process.argv.slice(2);
let draft = rawArgs.includes("--draft");
const positionalArgs = rawArgs.filter((arg) => !arg.startsWith("-"));

let rawSlug = positionalArgs[0];
let title = positionalArgs[1];

if (!rawSlug) {
    if (!process.stdin.isTTY) {
        console.error('Usage: pnpm new <slug> [title] [--draft]');
        process.exit(1);
    }

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rawSlug = (await rl.question("Deck slug (e.g. my-new-talk): ")).trim();

    if (!rawSlug) {
        rl.close();
        console.error("Slug is required.");
        process.exit(1);
    }

    const normalizedPreview = toSlug(rawSlug);
    const defaultTitle = toTitleCase(normalizedPreview);
    const titleInput = (await rl.question(`Title [${defaultTitle}]: `)).trim();
    title = titleInput || defaultTitle;

    if (!draft) {
        const draftInput = (await rl.question("Mark as draft? (y/N): ")).trim().toLowerCase();
        draft = draftInput === "y" || draftInput === "yes";
    }

    rl.close();
}

const slug = toSlug(rawSlug);
if (!slug) {
    console.error(`Invalid slug: "${rawSlug}". Use letters, numbers, and hyphens.`);
    process.exit(1);
}

const deckDir = path.join(DECKS_DIR, slug);
if (existsSync(deckDir)) {
    console.error(`Deck "${slug}" already exists at decks/${slug}`);
    process.exit(1);
}

const finalTitle = title?.trim() || toTitleCase(slug);
const imagesDir = path.join(deckDir, "public", "images");
const entryFile = path.join(deckDir, "slides.md");

mkdirSync(imagesDir, { recursive: true });
writeFileSync(
    entryFile,
    renderTemplate({
        title: finalTitle,
        date: formatToday(),
        draft,
    }),
    "utf8",
);

console.log(`Created decks/${slug}/slides.md`);
console.log(`Images folder: decks/${slug}/public/images/`);
console.log(`\nStart previewing with:\n  pnpm dev ${slug}`);
