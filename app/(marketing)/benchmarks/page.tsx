import type { Metadata } from "next";

import { Section } from "@/components/section";
import { RegistryBadges } from "@/components/benchmarks/registry-badges";
import { EnvCard } from "@/components/benchmarks/env-card";
import { CoverageBars } from "@/components/benchmarks/coverage-bars";
import { CoverageBreakdown } from "@/components/benchmarks/coverage-breakdown";
import { SpeedPooled } from "@/components/benchmarks/speed-pooled";
import { MetadataRichness } from "@/components/benchmarks/metadata-richness";
import { CoverageMatrix } from "@/components/benchmarks/coverage-matrix";
import { Limitations } from "@/components/benchmarks/limitations";
import { FitTokensBench } from "@/components/benchmarks/fit-tokens";

const description =
  "Extraction coverage and speed vs Docling and Unstructured across a full 654-file corpus on neutral x86 hardware — every figure re-derivable from the committed raw results.";

export const metadata: Metadata = {
  title: "Benchmarks",
  description,
  alternates: { canonical: "/benchmarks" },
  // Declaring openGraph here replaces the root layout's wholesale (Next does
  // not deep-merge it), so url/title/description must all follow this page.
  openGraph: {
    type: "website",
    url: "/benchmarks",
    title: "Benchmarks",
    description,
  },
};

export default function BenchmarksPage() {
  return (
    <>
      <Section
        eyebrow="Benchmarks"
        title="Measured on neutral hardware"
        titleAs="h1"
        description="The whole 654-file corpus on a neutral x86 box, against the peers that do the same job — Docling and Unstructured, each running its full documented install. Every number re-derives from raw results committed alongside the report."
      >
        <RegistryBadges />
        <EnvCard />
      </Section>

      {/* Extraction coverage — the one measured axis */}
      <Section
        className="border-t border-border/60"
        eyebrow="Coverage"
        title="Reads formats the others don't"
        description="Every tool attempted every file for real. Encrypted documents and deliberately hostile fixtures are excluded from the counts rather than quietly scored as wins or losses."
      >
        <CoverageBars />
      </Section>

      {/* Where the gap actually falls */}
      <Section
        className="border-t border-border/60 bg-surface/30"
        eyebrow="Where the gap is"
        title="Format breadth, not magic"
        description="The headline is a coverage result. It is worth being specific about which formats produce it."
      >
        <CoverageBreakdown />
      </Section>

      {/* Speed — on files all three tools actually read */}
      <Section
        className="border-t border-border/60"
        eyebrow="Speed"
        title="Two orders of magnitude"
        description="Measured only on the files all three tools successfully read, so nothing is credited for returning fast because it returned nothing."
      >
        <SpeedPooled />
      </Section>

      {/* Token-budget layer (0.6.4) — absolute, self-only */}
      <Section
        className="border-t border-border/60 bg-surface/30"
        eyebrow="Token budgets"
        title="The budget holds — audited, not assumed"
        description="fit_tokens / fitTokens (0.6.4) re-fit engine chunks to your tokenizer's budget. Every output part is re-counted after the run; a part over budget would be a recorded failure, and there are none. Absolute numbers only — no competitor is run on this axis."
      >
        <FitTokensBench />
      </Section>

      {/* Metadata schemas (engine fact, not a competitive measurement) */}
      <Section
        className="border-t border-border/60"
        eyebrow="Metadata"
        title="Provenance shaped to the format"
        description="Not part of the competitive run — an engine property you can verify by chunking one file of each kind."
      >
        <MetadataRichness />
      </Section>

      {/* Coverage matrix (formats × modes) */}
      <Section
        className="border-t border-border/60 bg-surface/30"
        eyebrow="Coverage"
        title="Formats × modes"
        description="Which chunking modes each format family supports — derived directly from the library source."
      >
        <CoverageMatrix />
      </Section>

      {/* Honest limitations */}
      <Section
        className="border-t border-border/60"
        eyebrow="Full disclosure"
        title="What this does not measure"
        description="A benchmark is only worth the caveats printed next to it."
      >
        <Limitations />
      </Section>
    </>
  );
}
