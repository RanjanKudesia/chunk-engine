// Types for the structured document the playground renders (`getJson`).
// COPIED from ../js-chunks/src/document.ts (the published js-chunks types) —
// the site cannot import a sibling repo on Vercel. Types only, erased at
// build time. Refresh together with lib/js-chunks-web/.

export interface DocumentMetadata {
  title?: string;
  subject?: string;
  author?: string;
  keywords?: string[];
  description?: string;
  category?: string;
  language?: string;
  created?: string;
  modified?: string;
  last_modified_by?: string;
  revision?: string;
  application?: string;
  company?: string;
  template?: string;
  /** Counts the producing application recorded (pages, words, …) — reported, not recomputed. */
  stats?: Record<string, unknown>;
  /** Format-specific or user-defined properties, typed where the source is. */
  custom?: Record<string, unknown>;
}

export interface Location {
  page?: number;
  section?: number;
  slide?: number;
  /** The chapter (an EPUB spine document), from 1 in reading order. */
  chapter?: number;
  /** The record of a JSON / JSON Lines file the block came from, from 0. */
  record?: number;
  /** The shape on the slide the text came from, from 1 in drawing order. */
  shape?: number;
  sheet?: string;
  /** The cells a spreadsheet block covers, A1-style (`"B5:K200"`). */
  range?: string;
  /** The message of a mailbox the block came from, from 1. */
  message?: number;
  /** The first line of a `.txt` or `.md` file the block was read from, from 1.
   * Informational: chunking and rendering ignore it. */
  line?: number;
  /** The block's last line, inclusive; absent when it is `line`. */
  line_end?: number;
}

export interface Span {
  text: string;
  bold?: true;
  italic?: true;
  underline?: true;
  strike?: true;
  superscript?: true;
  subscript?: true;
  code?: true;
  link?: string;
  /** The field this run displays the result of (PAGE, TOC, REF, DATE, …). */
  field?: string;
  /** The phonetic reading printed above `text` (furigana, pinyin). Not part of
   * the block's text. */
  ruby?: string;
  /** Word: text formatted as hidden. PowerPoint: text of a hidden shape. */
  hidden?: true;
}

export interface Control {
  kind?: string;
  tag?: string;
  label?: string;
  /** The control still shows its placeholder: the text is a prompt, not data. */
  placeholder?: true;
}

export interface BlockCommon {
  id: number;
  /** Ids of the headings this block sits under, outermost first (its section
   * in the outline). A heading's path holds its ancestors, not itself. */
  heading_path?: number[];
  style?: string;
  /** HTML and EPUB only: the part of the page the block is in, when it is not
   * the content. */
  region?: "header" | "navigation" | "footer" | "sidebar";
  location?: Location;
  bookmarks?: string[];
  footnotes?: string[];
  endnotes?: string[];
  comments?: string[];
  control?: Control;
  /** Id of an earlier block from the same source paragraph: a picture or a
   * break sharing a paragraph with text (or another picture). Word only. */
  paragraph?: number;
  /** Only on a block nested in `Cell.blocks` that is not after all of the
   * cell's text: the number of lines of `Cell.text` that come before it. */
  cell_line?: number;
  /** Only on the first picture of a heading with no text (so no heading
   * block): that heading's level. */
  heading_level?: number;
  /**
   * The block as written in a Markdown or plain-text file, from where it
   * starts to where the next block starts; joined in order, the sources are
   * the body. Read in place of the other fields by `chunkDocument` /
   * `renderMarkdown`, so delete it after editing the block.
   */
  source?: string;
}

export interface Cell {
  text: string;
  /**
   * What a spreadsheet cell holds when `text` does not say it. Omitted on a
   * non-empty string and on an empty cell; `"string"` marks an empty string.
   */
  type?: "string" | "number" | "boolean" | "date" | "duration" | "error";
  /** Omitted when 1. */
  colspan?: number;
  /** Omitted when 1. Cells a rowspan covers are not repeated in later rows. */
  rowspan?: number;
  /** Blocks nested inside the cell (tables within tables). */
  blocks?: Block[];
  /** Word: some of `text` is formatted as hidden. PowerPoint: the table is
   * in a hidden shape. */
  hidden?: true;
  /** Spreadsheets only: the plain number, where the sheet's format makes
   * `text` show it otherwise (`25%` for `0.25`). */
  value?: string;
}

export interface Row {
  /** Grid columns the row skips before its first cell (Word). */
  before?: number;
  cells: Cell[];
  header?: true;
}

export interface ListItem extends BlockCommon {
  level: number;
  text: string;
  /** The marker the source displays ("1.", "a)", "•"). */
  marker?: string;
  spans?: Span[];
}

export type Block =
  | (BlockCommon & { type: "heading"; level: number; text: string; spans?: Span[]; numbering?: string })
  | (BlockCommon & { type: "paragraph"; text: string; spans?: Span[] })
  | (BlockCommon & { type: "list"; ordered: boolean; items: ListItem[] })
  | (BlockCommon & { type: "table"; rows: Row[] })
  | (BlockCommon & { type: "image"; alt?: string; name?: string })
  /** A drawing with no picture behind it (chart, shape, SmartArt). */
  | (BlockCommon & {
      type: "drawing";
      alt?: string;
      /** What it holds as content: a chart's data table, SmartArt's text. */
      blocks?: Block[];
      /** ProgID of the embedded object the drawing stands for. */
      object?: string;
      /** A bare shape: no picture, content or description, so Markdown and
       * chunks show no placeholder for it. */
      shape?: true;
    })
  | (BlockCommon & { type: "code"; language?: string; text: string })
  | (BlockCommon & { type: "text_box"; blocks: Block[] })
  | (BlockCommon & { type: "page_break" })
  | (BlockCommon & { type: "section_break" });

export interface Note {
  id: string;
  text: string;
  /** Id of the block that references the note, when resolvable. */
  block?: number;
  /** Where in that block's text the reference sits, in characters. In a
   * table: over the cells' texts in reading order, one more between cells. */
  offset?: number;
  /** Word only: some of `text` is formatted as hidden. */
  hidden?: true;
}

export interface Comment {
  id: string;
  author?: string;
  initials?: string;
  date?: string;
  text: string;
  blocks?: number[];
  /** Id of the comment this replies to. */
  parent?: string;
  resolved?: true;
  /** Spreadsheets: the sheet the comment is on. */
  sheet?: string;
  /** Spreadsheets: the commented cell, `"B7"`. */
  cell?: string;
  /** Word only: some of `text` is formatted as hidden. */
  hidden?: true;
}

export interface Revision {
  kind: "inserted" | "deleted" | "moved_from" | "moved_to";
  author?: string;
  date?: string;
  text: string;
  /** Block the change sits in; absent when nothing is left of it there. */
  block?: number;
}

export interface HeaderFooter {
  kind: "default" | "first" | "even";
  section?: number;
  text: string;
  /** In the file, but the document's settings mean it is never displayed. */
  unused?: true;
  /** Word only: some of `text` is formatted as hidden. */
  hidden?: true;
}

export interface Annotations {
  footnotes?: Note[];
  endnotes?: Note[];
  comments?: Comment[];
  headers?: HeaderFooter[];
  footers?: HeaderFooter[];
  /** Tracked changes. The blocks are the accepted view. */
  revisions?: Revision[];
  /** One record per slide, in order, empty slides included. */
  slides?: SlideRecord[];
  /** One per worksheet, in order, empty and unreadable ones included. */
  sheets?: SheetRecord[];
  /** One per chapter, in reading order, empty ones included. */
  chapters?: ChapterRecord[];
  /** One per message of a mailbox, in file order. */
  messages?: MessageRecord[];
}

/** One message of a mailbox (`.mbox`). */
export interface MessageRecord {
  /** Its number in the mailbox, as the markdown's `Message N` heading. */
  number: number;
  subject?: string;
  from?: string;
  date?: string;
  message_id?: string;
  in_reply_to?: string[];
  references?: string[];
}

/** One content document of a book (an EPUB spine item). */
export interface ChapterRecord {
  number: number;
  /** Its path inside the package. */
  href: string;
  /** The book's own table of contents, not content. */
  navigation?: boolean;
}

/** A worksheet's own facts. */
export interface SheetRecord {
  name: string;
  /** Why the sheet could not be read. */
  error?: string;
  hidden?: "hidden" | "very_hidden";
  /** Hidden rows and columns, as ranges (`"3:5"`, `"C:C"`). Their cells are
   * still in `blocks`. */
  hidden_rows?: string[];
  hidden_columns?: string[];
  /** Named tables (OOXML table parts). */
  tables?: { name: string; range: string; columns?: string[] }[];
  /** Named cell ranges (ODS). */
  named_ranges?: { name: string; range: string }[];
  /** A1-style print areas. */
  print_areas?: string[];
  /** Merged ranges (`"A2:A5"`). A table block holds a merge's value in its
   * first cell only, as the file does. */
  merged_cells?: string[];
}

/** A slide's own facts (PowerPoint). */
export interface SlideRecord {
  number: number;
  title?: string;
  /** Hidden from the slide show; its content is still in `blocks`. */
  hidden?: boolean;
  section?: string;
  /** Speaker notes, one line per paragraph. */
  notes?: string;
}

export interface Pagination {
  /** layout: the application's saved layout (Word's lastRenderedPageBreak);
   * breaks: only author-forced page breaks; physical: real pages (PDF);
   * estimated: no saved layout, so estimated from breaks and paragraph counts. */
  basis: "layout" | "breaks" | "physical" | "estimated";
  pages: number;
  /** True when pages are inferred (a word-processing file has no pages until laid out). */
  estimated: boolean;
}

export interface StructuredDocument {
  schema: "chunk-engine/document@1";
  /** The source file's extension, e.g. "docx", "docm". */
  format: string;
  metadata: DocumentMetadata;
  /** How location.page was obtained; absent when the source has no page information. */
  pagination?: Pagination;
  blocks: Block[];
  annotations?: Annotations;
}
