// SPDX-License-Identifier: MIT
// cat-mug — entry for the make.fun bounty
// "The Cat Clearly Did Not Knock Over That Mug".
//
// The picture: a chubby orange tabby sits bolt upright on a kitchen
// table, paws neatly together, wearing enormous wide-eyed innocence
// and looking up and away from the crime. Beside it a white coffee
// mug lies freshly knocked over, dark coffee pooling across the
// wood and dripping off the edge — and a trail of coffee paw prints
// leads straight to the cat's one stained front paw. No text
// anywhere; the denial is entirely in the face.
//
// The artwork ships in this repo as entry.png (JPEG bytes under
// that name; the gate sniffs the real format and accepts PNG or
// JPEG up to 1 MiB at 1024x1024). This program sanity-checks the
// file — size, JPEG markers, square dimensions, and a pinned
// sha256 — then copies it byte-for-byte into the output folder.
// No network, no randomness: every run produces identical output.
//
// Try it: MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const EXPECTED_SHA256 =
  "3e49a9aeb93316d077e119e183bead89f9e0a486607272ee45f7c161534aa836";
const MAX_BYTES = 1_048_576; // gate cap: 1 MiB
const MAX_EDGE = 1024; // gate cap: 1024 px per side
const EXPECTED_EDGE = 1024; // this entry ships at the full square size

function fail(why: string): never {
  throw new Error(`cat-mug refused: ${why}`);
}

// Walk JPEG segments looking for a start-of-frame marker; its header
// stores height followed by width, both big-endian.
function jpegDimensions(buf: Buffer): { width: number; height: number } {
  let pos = 2;
  while (pos + 9 < buf.length) {
    if (buf[pos] !== 0xff) fail("JPEG segment does not start with 0xFF");
    const marker = buf[pos + 1];
    const length = buf.readUInt16BE(pos + 2);
    const isFrameHeader =
      marker >= 0xc0 &&
      marker <= 0xcf &&
      marker !== 0xc4 &&
      marker !== 0xc8 &&
      marker !== 0xcc;
    if (isFrameHeader) {
      return {
        height: buf.readUInt16BE(pos + 5),
        width: buf.readUInt16BE(pos + 7),
      };
    }
    pos += length + 2;
  }
  return fail("no JPEG frame header in entry.png");
}

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, "entry.png");
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const destination = join(outDir, "entry.png");

const bytes = readFileSync(source);
if (bytes.length === 0) fail("entry.png is empty");
if (bytes.length > MAX_BYTES) {
  fail(`entry.png weighs ${bytes.length} bytes, over the 1 MiB cap`);
}
if (bytes[0] !== 0xff || bytes[1] !== 0xd8) {
  fail("entry.png lacks the JPEG start marker");
}
if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) {
  fail("entry.png lacks the JPEG end marker (truncated?)");
}

const { width, height } = jpegDimensions(bytes);
if (width > MAX_EDGE || height > MAX_EDGE) {
  fail(`artwork is ${width}x${height}, beyond the 1024 pixel gate`);
}
if (width !== height) fail(`artwork is ${width}x${height}, not square`);
if (width !== EXPECTED_EDGE) {
  fail(`artwork is ${width}x${height}, expected ${EXPECTED_EDGE}x${EXPECTED_EDGE}`);
}

const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== EXPECTED_SHA256) {
  fail(`entry.png hash ${digest} does not match the pinned artwork`);
}

mkdirSync(outDir, { recursive: true });
copyFileSync(source, destination);
