import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const output = resolve(process.env.MAKEFUN_OUTPUT_DIR || join(root, "out"));

type FileRecord = {
  path: string;
  bytes: number;
  sha256: string;
};

function ensureDirectory(path: string): void {
  mkdirSync(path, { recursive: true, mode: 0o755 });
  chmodSync(path, 0o755);
}

function copyTree(source: string, destination: string, records: FileRecord[]): void {
  ensureDirectory(destination);
  const entries = readdirSync(source, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const from = join(source, entry.name);
    const to = join(destination, entry.name);
    if (entry.isDirectory()) {
      copyTree(from, to, records);
    } else if (entry.isFile()) {
      copyFileSync(from, to);
      chmodSync(to, 0o644);
      const bytes = readFileSync(from);
      records.push({
        path: relative(root, from).split("\\").join("/"),
        bytes: bytes.byteLength,
        sha256: createHash("sha256").update(bytes).digest("hex"),
      });
    }
  }
}

function requireFile(path: string): void {
  if (!existsSync(path) || !statSync(path).isFile()) {
    throw new Error(`Required entry file is missing: ${relative(root, path)}`);
  }
}

const required = [
  "README.md",
  "LICENSE",
  "game/index.html",
  "screenshots/01-room.png",
  "screenshots/02-clues-and-inventory.png",
  "screenshots/03-keypad.png",
  "screenshots/04-escaped.png",
];

for (const file of required) requireFile(join(root, file));

ensureDirectory(output);
const files: FileRecord[] = [];
copyTree(join(root, "game"), join(output, "game"), files);
copyTree(join(root, "screenshots"), join(output, "screenshots"), files);

for (const file of ["README.md", "LICENSE"]) {
  const from = join(root, file);
  const to = join(output, file);
  copyFileSync(from, to);
  chmodSync(to, 0o644);
  const bytes = readFileSync(from);
  files.push({
    path: file,
    bytes: bytes.byteLength,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  });
}

files.sort((a, b) => a.path.localeCompare(b.path));

const dossier = {
  title: "雾港档案室",
  subtitle: "Fog Harbor Archive",
  kind: "escape-room-game",
  summary:
    "A complete, original, offline desktop-browser escape room in one frame. Search the archive, follow clues hidden in plain sight, open a safe and an electronic keypad lock, then use a brass key before the tide arrives.",
  entry: "game/index.html",
  screenshots: [
    "screenshots/01-room.png",
    "screenshots/02-clues-and-inventory.png",
    "screenshots/03-keypad.png",
    "screenshots/04-escaped.png",
  ],
  room: "One fog-harbor archive room shown in a single frame",
  locks: [
    "Four-digit safe keypad",
    "Battery-powered electronic door keypad",
    "Brass-key door lock",
  ],
  clues: [
    "A lighthouse year on the painting plaque",
    "A ferry ticket and stopped clock showing the same time",
    "A clock inscription explaining that the safe remembers only a year",
  ],
  inventory: ["Screwdriver", "Battery", "Brass key"],
  controls: "Mouse or touch to investigate; keyboard digits, Enter, Backspace and Escape work in keypad dialogs.",
  offline: true,
  networkRequests: false,
  files,
};

const dossierPath = join(output, "dossier.json");
writeFileSync(dossierPath, `${JSON.stringify(dossier, null, 2)}\n`, { mode: 0o644 });
chmodSync(dossierPath, 0o644);

console.log(`Wrote ${files.length} entry files and dossier.json to ${output}`);
