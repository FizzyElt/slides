import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export interface Deck {
    slug: string;
    dir: string;
    entryFile: string;
    title: string;
    date: string;
    draft: boolean;
}

export interface DiscoverDecksOptions {
    includeDrafts?: boolean;
}

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DECKS_DIR = path.join(ROOT_DIR, "decks");
export const DIST_DIR = path.join(ROOT_DIR, "dist");

function toTitleCase(slug: string): string {
    return slug
        .split("-")
        .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ""))
        .join(" ");
}

function unquote(value: string): string {
    const trimmed = value.trim();
    if (
        (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
        (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
        return trimmed.slice(1, -1);
    }
    return trimmed;
}

function parseFrontmatter(content: string): Record<string, string> {
    const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
    if (!match) {
        return {};
    }

    const meta: Record<string, string> = {};
    for (const line of match[1].split(/\r?\n/)) {
        if (!line || /^\s*#/.test(line) || /^\s/.test(line)) {
            continue;
        }
        const colonIndex = line.indexOf(":");
        if (colonIndex === -1) {
            continue;
        }
        const key = line.slice(0, colonIndex).trim();
        const rawValue = line.slice(colonIndex + 1).trim();
        if (!key || !rawValue || rawValue === "|" || rawValue === ">") {
            continue;
        }
        meta[key] = unquote(rawValue);
    }
    return meta;
}

export function discoverDecks({ includeDrafts = false }: DiscoverDecksOptions = {}): Deck[] {
    if (!existsSync(DECKS_DIR)) {
        return [];
    }

    const entries = readdirSync(DECKS_DIR, { withFileTypes: true });
    const decks: Deck[] = [];

    for (const entry of entries) {
        if (!entry.isDirectory() || entry.name.startsWith(".")) {
            continue;
        }

        const slug = entry.name;
        const dir = path.join(DECKS_DIR, slug);
        const candidates = [path.join(dir, "slides.md"), path.join(dir, `${slug}.md`)];
        const entryFile = candidates.find((candidate) => existsSync(candidate));

        if (!entryFile) {
            continue;
        }

        const content = readFileSync(entryFile, "utf8");
        const meta = parseFrontmatter(content);
        const draft = meta.draft === "true";

        if (!includeDrafts && draft) {
            continue;
        }

        decks.push({
            slug,
            dir,
            entryFile,
            title: meta.title || toTitleCase(slug),
            date: meta.date || "",
            draft,
        });
    }

    return decks.sort((a, b) => {
        if (a.date && b.date && a.date !== b.date) {
            return b.date.localeCompare(a.date);
        }
        return a.slug.localeCompare(b.slug);
    });
}
