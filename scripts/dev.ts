import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";

import { ROOT_DIR, discoverDecks } from "./decks.ts";

const decks = discoverDecks({ includeDrafts: true });

if (decks.length === 0) {
    console.error("No decks found under decks/.");
    process.exit(1);
}

let [slug, ...extraArgs] = process.argv.slice(2);

if (!slug) {
    if (!process.stdin.isTTY) {
        console.log("Usage: pnpm dev <deck> [slidev options]");
        console.log("Available decks:");
        for (const deck of decks) {
            console.log(`  - ${deck.slug} (${deck.title})`);
        }
        process.exit(0);
    }

    console.log("Select a deck to preview:\n");
    decks.forEach((deck, index) => {
        const draftTag = deck.draft ? " [draft]" : "";
        console.log(`  ${index + 1}. ${deck.title} (${deck.slug})${draftTag}`);
    });
    console.log("");

    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const answer = (await rl.question("Enter number or slug: ")).trim();
    rl.close();

    if (!answer) {
        process.exit(0);
    }

    const numericIndex = Number.parseInt(answer, 10);
    if (!Number.isNaN(numericIndex) && numericIndex >= 1 && numericIndex <= decks.length) {
        slug = decks[numericIndex - 1].slug;
    } else {
        slug = answer;
    }
}

const deck = decks.find((d) => d.slug === slug);

if (!deck) {
    console.error(`Unknown deck: "${slug}"`);
    console.error(`Available decks: ${decks.map((d) => d.slug).join(", ")}`);
    process.exit(1);
}

const result = spawnSync("pnpm", ["exec", "slidev", deck.entryFile, ...extraArgs], {
    cwd: ROOT_DIR,
    stdio: "inherit",
});

process.exit(result.status ?? 0);
