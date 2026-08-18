import { ImageResponse } from "next/og";

import { OgCard, OG_SIZE, OG_CONTENT_TYPE } from "@/lib/og";

export const alt = "chunk-engine benchmarks — coverage and speed vs Docling and Unstructured on neutral x86";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return new ImageResponse(
    (
      <OgCard
        eyebrow="Benchmarks"
        title="Measured on neutral hardware"
        subtitle="A full 654-file corpus on neutral x86 — coverage and speed vs Docling and Unstructured, every figure traceable to committed raw results."
      />
    ),
    { ...OG_SIZE }
  );
}
