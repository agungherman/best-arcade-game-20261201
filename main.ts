// LUMEN DRIFT — entrypoint (program/v1).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts. Node 22, standard library only.
//
// The grader runs this program twice in a fresh container with no
// network, a read-only repository and a writable output directory, and
// both runs must write the same bytes. Everything here is deterministic:
// files are copied in sorted order, no timestamps are recorded, and the
// dossier is built by the kit library from the copied files alone.

import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// The dossier caps the bounty's scorer hands to buildDossier: the text is
// capped at 160 KiB, at most 4 screenshots of at most 256 KiB each, game/
// at most 993 files and directories and 48 MiB in all, every path at most
// 1,000 UTF-8 bytes.
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
} as const;

// Where the grader's output goes. Outside the grader, MAKEFUN_OUTPUT_DIR
// stands in for /output; defaulting to /output keeps the grader's call
// (`node main.ts`) working with no environment at all.
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// This repository's root: the directory that holds this file.
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

// How many bytes a file copy moved, and how many files there were.
interface CopySummary {
  files: number;
  bytes: number;
}

// Copy one directory tree into another, in sorted order, refusing
// symlinks (the gate only accepts plain files and directories).
function copyTree(sourceDir: string, targetDir: string): CopySummary {
  const summary: CopySummary = { files: 0, bytes: 0 };
  mkdirSync(targetDir, { recursive: true });
  const entries = readdirSync(sourceDir).sort();
  for (const name of entries) {
    const source = join(sourceDir, name);
    const target = join(targetDir, name);
    const info = lstatSync(source);
    if (info.isSymbolicLink()) {
      throw new Error(`refusing to copy symlink: ${source}`);
    }
    if (info.isDirectory()) {
      const child = copyTree(source, target);
      summary.files += child.files;
      summary.bytes += child.bytes;
    } else if (info.isFile()) {
      copyFileSync(source, target);
      summary.files += 1;
      summary.bytes += info.size;
    }
  }
  return summary;
}

// Empty a directory's contents without removing the directory itself:
// the output directory may be a bind mount, and removing it would fail.
function emptyDirectory(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

// Read the screenshot names in sorted order; the first by name is the
// cover. The gate wants 3 or 4, so refuse anything else loudly.
function listScreenshots(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => !name.startsWith("."))
    .filter((name) => statSync(join(dir, name)).isFile())
    .sort();
}

function main(): void {
  const gameDir = join(REPO_ROOT, "game");
  const shotsDir = join(REPO_ROOT, "screenshots");
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
    throw new Error(`game/ is missing from the repository at ${gameDir}`);
  }
  if (!existsSync(join(gameDir, "index.html"))) {
    throw new Error(`game/index.html is missing from ${gameDir}`);
  }
  const indexSize = statSync(join(gameDir, "index.html")).size;
  if (indexSize > 1024 * 1024) {
    throw new Error(`game/index.html is ${indexSize} bytes, over the 1 MiB cap`);
  }

  const shots = listScreenshots(shotsDir);
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(
      `screenshots/ must hold 3 or 4 images, found ${shots.length}`,
    );
  }
  for (const name of shots) {
    const size = statSync(join(shotsDir, name)).size;
    if (size > 256 * 1024) {
      throw new Error(`screenshot ${name} is ${size} bytes, over 256 KiB`);
    }
  }

  const outDir = resolve(OUTPUT_DIR);
  emptyDirectory(outDir);

  const gameSummary = copyTree(gameDir, join(outDir, "game"));
  const shotsSummary = copyTree(shotsDir, join(outDir, "screenshots"));

  // The dossier is built from the copied files, never from the repo, so
  // the dossier always matches exactly what the grader sees in /output.
  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  const dossierPath = join(outDir, "dossier.json");
  writeFileSync(dossierPath, dossier);

  // Read the dossier back and check it parses with the expected schema:
  // a truncated or half-written file must fail loudly here, not in the
  // grader's sandbox.
  const written = JSON.parse(readFileSync(dossierPath, "utf8")) as {
    schema?: string;
  };
  if (written.schema !== "makefun/dossier/v1") {
    throw new Error(`dossier.json has unexpected schema: ${String(written.schema)}`);
  }

  console.log(`LUMEN DRIFT entry written to ${outDir}`);
  console.log(
    `game: ${gameSummary.files} files, ${gameSummary.bytes} bytes; ` +
      `screenshots: ${shotsSummary.files} files (${shots.join(", ")}), ` +
      `${shotsSummary.bytes} bytes; dossier: ${dossier.length} bytes`,
  );
}

main();
