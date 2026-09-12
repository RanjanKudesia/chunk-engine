#!/usr/bin/env python3
"""Generate data/visualizer.ts from a REAL engine run.

The landing page's "see it" section used to be hand-authored, and had drifted
into being wrong: it showed headings absorbed into section/semantic chunks (the
engine always emits a heading as its own chunk), split consecutive paragraphs
that the engine merges, and gave `section` and `semantic` byte-identical block
groupings so the two animations were indistinguishable.

Hand-authoring cannot be kept honest, so this derives every grouping by running
py-chunks over the sample below and mapping each chunk back to the source
blocks it contains.

    python scripts/gen_visualizer.py            # print the file
    python scripts/gen_visualizer.py --write    # overwrite data/visualizer.ts

Run it (and re-check the page) whenever chunking behaviour changes. It needs
py-chunks installed, so it is a manual step rather than part of `npm run build`
— Vercel has no Python.
"""

from __future__ import annotations

import argparse
import json
import sys
import tempfile
from pathlib import Path

import py_chunks

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "data" / "visualizer.ts"

# Source blocks, in document order. Paragraphs are deliberately MULTI-SENTENCE:
# with one-sentence paragraphs, `sentence` mode has nothing to regroup and its
# output is identical to `structural`, which is how the old sample ended up
# with several modes that looked the same.
#
# The short lead-in paragraph before the bullet list (block 4) is equally
# load-bearing: `semantic` merges it WITH the list while keeping the table
# whole, `section` swallows lead-in + list + table together, and `structural`
# keeps all three apart. Without it, `structural` and `semantic` produce the
# same partition and are again indistinguishable. Every mode's partition is
# asserted distinct at the end of this script.
BLOCKS: list[tuple[str, str]] = [
    ("heading", "Q3 Financial Summary"),
    ("paragraph",
     "Revenue grew 18% quarter-over-quarter. Enterprise accounts drove most of "
     "the expansion. Mid-market held flat against a softer pipeline."),
    ("paragraph",
     "Operating margin held steady at 22%. R&D investment rose 30% year over "
     "year. Sales efficiency absorbed the increase."),
    ("heading", "Regional Breakdown"),
    ("paragraph", "Regional performance diverged sharply this quarter."),
    ("bullet_list",
     "\u2022 North America led growth at +21%\n\u2022 EMEA steady at +12%\n"
     "\u2022 APAC accelerating into Q4"),
    ("table", "| Region | Revenue | YoY |\n| EMEA | $4.2M | +12% |\n| AMER | $6.8M | +21% |"),
    ("heading", "Ingest Example"),
    ("code_block", 'chunks = get_chunks("q3.pdf", mode="semantic")'),
]

# Rendered as markdown for the engine. Kept beside BLOCKS so the two cannot
# describe different documents.
MARKDOWN = """# Q3 Financial Summary

Revenue grew 18% quarter-over-quarter. Enterprise accounts drove most of the expansion. Mid-market held flat against a softer pipeline.

Operating margin held steady at 22%. R&D investment rose 30% year over year. Sales efficiency absorbed the increase.

# Regional Breakdown

Regional performance diverged sharply this quarter.

- North America led growth at +21%
- EMEA steady at +12%
- APAC accelerating into Q4

| Region | Revenue | YoY |
| EMEA | $4.2M | +12% |
| AMER | $6.8M | +21% |

# Ingest Example

```python
chunks = get_chunks("q3.pdf", mode="semantic")
```
"""

# A short, distinctive probe per block used to decide membership. Chosen to be
# unique across the document so a match cannot be ambiguous.
PROBES = [
    "Q3 Financial Summary",
    "Revenue grew 18%",
    "Operating margin held steady",
    "Regional Breakdown",
    "Regional performance diverged",
    "North America led growth",
    "| Region | Revenue",
    "Ingest Example",
    'get_chunks("q3.pdf"',
]

# `default` is omitted: it produces byte-identical output to `structural` on
# this document. `page_aware` is omitted: markdown has no pages, so it is
# byte-identical to `section` — it only means something for DOCX/DOC. Showing
# either would add an animation a viewer cannot distinguish, which is the exact
# problem this regeneration exists to fix.
MODES = [
    ("structural", "One chunk per element — each heading, table, and list stands alone."),
    ("section", "Everything under a heading collapses into one section chunk."),
    ("semantic", "Coherent passages grouped for embeddings — atomic units like tables stay whole."),
    ("sentence", "Fixed sentence runs — boundaries ignore paragraph breaks."),
    ("sliding_window", "Overlapping windows (size 3, overlap 1) — note the shared blocks."),
]

# content_type -> hue token. Checked against the types the engine actually
# emits; a type with no colour renders as an invisible dot, which is how
# `short_disconnected_paragraph` (guessed as `short_paragraph`) slipped through.
COLORS = {
    "heading": "--ct-heading",
    "plain_paragraph": "--ct-paragraph",
    "short_disconnected_paragraph": "--ct-paragraph",
    "bullet_list": "--ct-list",
    "table": "--ct-table",
    "code_block": "--ct-code",
    "section": "--ct-section",
    "semantic": "--ct-semantic",
    "sentence": "--ct-sentence",
    "sliding_window": "--ct-window",
}

LABELS = {
    "heading": lambda blocks: BLOCKS[blocks[0]][1],
    "code_block": lambda blocks: "get_chunks(…) call",
    "table": lambda blocks: "Region / Revenue table",
    "bullet_list": lambda blocks: "Growth bullet list",
}


def members(text: str) -> list[int]:
    flat = " ".join(text.split())
    return [i for i, probe in enumerate(PROBES) if " ".join(probe.split()) in flat]


def label_for(content_type: str, blocks: list[int]) -> str:
    if content_type in LABELS:
        return LABELS[content_type](blocks)
    first = BLOCKS[blocks[0]][1] if blocks else ""
    words = " ".join(first.split())
    return (words[:34] + "…") if len(words) > 34 else words


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--write", action="store_true")
    args = ap.parse_args()

    path = Path(tempfile.mkdtemp()) / "q3.md"
    path.write_text(MARKDOWN)

    modes_ts = []
    partitions: dict[str, list[list[int]]] = {}
    used_types: set[str] = set()
    for mode, note in MODES:
        chunks = py_chunks.get_chunks(str(path), mode=mode)
        rows = []
        partition: list[list[int]] = []
        for c in chunks:
            blocks = members(c["content"])
            if not blocks:
                continue
            partition.append(blocks)
            rows.append(
                f'      {{ contentType: "{c["content_type"]}", '
                f"blocks: {json.dumps(blocks)}, "
                f'label: {json.dumps(label_for(c["content_type"], blocks))} }},'
            )
        partitions[mode] = partition
        used_types.update(c["content_type"] for c in chunks)
        modes_ts.append(
            f'  {{\n    id: "{mode}",\n    label: "{mode}",\n'
            f"    note: {json.dumps(note)},\n"
            "    chunks: [\n" + "\n".join(rows) + "\n    ],\n  },"
        )

    # The whole point of this section is that a viewer can SEE the modes differ.
    # Two modes that group the blocks identically animate identically, however
    # different their content types are — that is the defect this regeneration
    # was written to fix, so it fails rather than quietly reintroducing it.
    names = list(partitions)
    identical = [
        (a, b)
        for i, a in enumerate(names)
        for b in names[i + 1:]
        if partitions[a] == partitions[b]
    ]
    if identical:
        pairs = ", ".join(f"{a} == {b}" for a, b in identical)
        raise SystemExit(
            f"REFUSING TO GENERATE: these modes partition the sample identically "
            f"and would animate the same: {pairs}.\n"
            "Change the sample document until each mode groups the blocks "
            "differently, or drop the duplicate mode from MODES."
        )
    print(f"partition check: {len(names)} modes, all distinct", file=sys.stderr)

    uncoloured = sorted(used_types - COLORS.keys())
    if uncoloured:
        raise SystemExit(
            f"REFUSING TO GENERATE: no colour for content type(s) {uncoloured}. "
            "They would render as an invisible legend dot. Add them to COLORS "
            "(and add the CSS token to app/globals.css)."
        )
    print(f"colour check: {len(used_types)} content types, all mapped", file=sys.stderr)

    colors_ts = "\n".join(
        f'  {k}: "var({v})",' for k, v in COLORS.items() if k in used_types
    )

    blocks_ts = "\n".join(
        f'  {{ id: {i}, kind: "{kind}", text: {json.dumps(text)} }},'
        for i, (kind, text) in enumerate(BLOCKS)
    )

    out = f'''/** GENERATED by scripts/gen_visualizer.py — do not hand-edit.
 *
 * Every grouping below comes from running py-chunks over `sampleDoc` and
 * mapping each chunk back to the blocks it contains. It is generated because
 * the hand-written version had drifted into being wrong: it absorbed headings
 * into section/semantic chunks (the engine always emits a heading separately),
 * split consecutive paragraphs the engine merges, and gave `section` and
 * `semantic` identical groupings — so those two animations were
 * indistinguishable, which is what a viewer noticed.
 *
 * Regenerate with:  python scripts/gen_visualizer.py --write
 */

export interface DocBlock {{
  id: number;
  kind: string;
  text: string;
}}

export const sampleDoc: DocBlock[] = [
{blocks_ts}
];

export interface Chunk {{
  contentType: string;
  blocks: number[];
  label: string;
}}

export interface VisualizerMode {{
  id: string;
  label: string;
  note: string;
  chunks: Chunk[];
}}

export const visualizerModes: VisualizerMode[] = [
{chr(10).join(modes_ts)}
];

/** content_type → theme-agnostic hue token used by legend + chunk cards. */
export const contentTypeColors: Record<string, string> = {{
{colors_ts}
}};
'''
    if args.write:
        OUT.write_text(out)
        print(f"wrote {OUT}")
    else:
        print(out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
