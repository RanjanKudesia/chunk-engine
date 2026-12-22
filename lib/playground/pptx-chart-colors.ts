/**
 * Workaround for pptx-preview 1.0.7: it reads each series' (pie: each data
 * point's) `c:spPr/a:solidFill` unguarded. One missing fill throws inside the
 * chart parser, which swallows the error and draws the chart without bars or
 * slices. PowerPoint colours those automatically from the theme accents, so
 * write that into the chart XML before the previewer sees it.
 */
const C = "http://schemas.openxmlformats.org/drawingml/2006/chart";
const A = "http://schemas.openxmlformats.org/drawingml/2006/main";

const child = (el: Element, name: string) =>
  Array.from(el.children).find((c) => c.nodeName === name);

function add(parent: Element, ns: string, name: string, val?: string) {
  const el = parent.ownerDocument.createElementNS(ns, name);
  if (val !== undefined) el.setAttribute("val", val);
  return parent.appendChild(el);
}

/** Gives `el` (a c:ser or c:dPt) a solid fill if it has none. */
function fill(el: Element, index: number, isLine: boolean): boolean {
  const spPr = child(el, "c:spPr") ?? add(el, C, "c:spPr");
  const ln = child(spPr, "a:ln");
  if (child(spPr, "a:solidFill") || (isLine && ln && child(ln, "a:solidFill")))
    return false;
  const solid = add(spPr, A, "a:solidFill");
  if (!isLine && child(spPr, "a:noFill")) {
    // Deliberately invisible (waterfall spacers): keep it that way.
    add(add(solid, A, "a:srgbClr", "000000"), A, "a:alpha", "0");
  } else {
    add(solid, A, "a:schemeClr", `accent${(index % 6) + 1}`);
  }
  return true;
}

/** Returns the chart XML with fills added, or null if nothing was missing. */
function fillChart(xml: string): string | null {
  const doc = new DOMParser().parseFromString(xml, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) return null;
  let changed = false;
  for (const ser of Array.from(doc.getElementsByTagName("c:ser"))) {
    const type = ser.parentElement?.nodeName ?? "";
    if (/^c:(bar|line|area)(3D)?Chart$/.test(type)) {
      const idx = Number(child(ser, "c:idx")?.getAttribute("val") ?? 0);
      changed = fill(ser, idx, type.startsWith("c:line")) || changed;
    } else if (/^c:(pie|pie3D|doughnut)Chart$/.test(type)) {
      // pptx-preview takes slice colours from c:dPt by position: one per point.
      // The count is the file's own claim, so cap it.
      const count = Math.min(
        1000,
        Number(
          ser.getElementsByTagName("c:val")[0]
            ?.getElementsByTagName("c:ptCount")[0]
            ?.getAttribute("val") ?? 0
        )
      );
      const points = new Map(
        Array.from(ser.children)
          .filter((c) => c.nodeName === "c:dPt")
          .map((p) => [Number(child(p, "c:idx")?.getAttribute("val")), p])
      );
      for (let i = 0; i < count; i++) {
        let point = points.get(i);
        if (!point) {
          point = add(ser, C, "c:dPt");
          add(point, C, "c:idx", String(i));
        }
        changed = fill(point, i, false) || changed;
        ser.appendChild(point); // keep c:dPt in point order
      }
    }
  }
  if (!changed) return null;
  // ECharts picks a colour per series *name*, so two series sharing one would
  // share the first one's colour. A zero-width space tells them apart.
  const seen = new Set<string>();
  for (const ser of Array.from(doc.getElementsByTagName("c:ser"))) {
    const v = child(ser, "c:tx")?.getElementsByTagName("c:v")[0];
    if (!v) continue;
    let name = v.textContent ?? "";
    while (seen.has(name)) name += "\u200b";
    seen.add(name);
    v.textContent = name;
  }
  return new XMLSerializer().serializeToString(doc);
}

/** Returns the original buffer unless some chart needed a colour. */
export async function fillChartColors(ab: ArrayBuffer): Promise<ArrayBuffer> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(ab);
  let changed = false;
  for (const entry of zip.file(/charts\/chart[^/]*\.xml$/)) {
    const xml = fillChart(await entry.async("string"));
    if (xml) {
      zip.file(entry.name, xml);
      changed = true;
    }
  }
  return changed ? zip.generateAsync({ type: "arraybuffer" }) : ab;
}
