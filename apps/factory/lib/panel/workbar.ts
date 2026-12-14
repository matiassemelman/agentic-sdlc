// The work bar of the run page: a pure function from a run's view and a clock to the blocks and flags of its layout (STAGE-003-004).
// The axis is the minutes the factory worked. A flag is a stop for a person: it sits on the axis but has no width.
import { STATION_NAMES } from "./band";
import { formatDate, formatDuration } from "./format";
import { PERSON_STATIONS, resultOf, type RunView, type Span, type Station } from "./project";

// A block never gets narrower than this share of the bar, so a station of 22 s inside a run of 64 min is still there to see.
export const MIN_BLOCK_PERCENT = 3;
// The narrowest bar the page is read on is about 300 px (a 375 px phone minus its margins and the result's shape).
// Label widths are estimated against it, so labels that do not meet here do not meet on a wider bar either.
export const BAR_PX = 300;
const CHAR_PX = 7;
const PAD_PX = 6;
const GAP_PX = 8;
// How a flag's label is drawn (`.flag-label` and `.pole` in globals.css; a test holds the two to these numbers).
export const LABEL_OFFSET_PX = 6; // from the pole to the label's box
export const LABEL_PADDING_PX = 3; // inside the box, each side
export const POLE_PX = 5;
// More flags than this and the search for a clear arrangement is skipped: each label gets a row of its own.
const MAX_SEARCHED_FLAGS = 10;

export type Block = {
  station: Station;
  seconds: number;
  left: number;
  width: number;
  label: string | null; // the name and time, when the block is wide enough and has a stretch clear of the flags' poles
  labelAt: number; // percent of the block's width where the label begins
  labelPx: { from: number; to: number } | null; // where the label falls on a 300 px bar
};
export type FlagKind = "stopped" | "waiting" | "parked";
export type Flag = {
  station: Station;
  kind: FlagKind;
  at: number; // percent of the bar
  seconds: number;
  label: string;
  lane: number; // 0 is the row right under the bar; a flag whose label would meet another one goes down a row
  anchor: "start" | "end"; // "start": the label begins at its pole and runs right; "end": it ends at the pole and runs back left
  labelPx: { from: number; to: number }; // where the label falls on a 300 px bar
};
export type WorkBar = { totalSeconds: number; blocks: Block[]; flags: Flag[]; lanes: number; result: ReturnType<typeof resultOf> };

export type RawFlag = Omit<Flag, "lane" | "anchor" | "labelPx">;

const seconds = (span: Span, now: number) => Math.max(0, (span.to === null ? now : Date.parse(span.to)) - Date.parse(span.from)) / 1000;

// Percent widths for the given worked seconds, none under the minimum; the rest share what is left, in proportion.
function widths(worked: number[]): number[] {
  const pinned = new Set<number>();
  for (;;) {
    const free = worked.map((_, i) => i).filter((i) => !pinned.has(i));
    const total = free.reduce((sum, i) => sum + worked[i], 0);
    const room = 100 - pinned.size * MIN_BLOCK_PERCENT;
    const small = free.filter((i) => total === 0 || (worked[i] / total) * room < MIN_BLOCK_PERCENT);
    if (small.length === 0) return worked.map((s, i) => (pinned.has(i) ? MIN_BLOCK_PERCENT : (s / total) * room));
    small.forEach((i) => pinned.add(i));
  }
}

type Item = { lane: number; x: number; box: { from: number; to: number } };

// Two labels clash when their boxes meet in one row, or when a pole crosses the other's label. A pole runs from the bar
// down to the row of its own label, so it crosses every row above it.
function clash(a: Item, b: Item): boolean {
  const meet = (p: Item["box"], q: Item["box"]) => p.from < q.to + GAP_PX && q.from < p.to + GAP_PX;
  const covers = (box: Item["box"], pole: number) => pole + POLE_PX / 2 + 2 > box.from && pole - POLE_PX / 2 - 2 < box.to;
  return (a.lane === b.lane && meet(a.box, b.box)) || (b.lane <= a.lane && covers(b.box, a.x)) || (a.lane <= b.lane && covers(a.box, b.x));
}

// The first arrangement, with the fewest rows, in which no two flags clash. When none exists every label gets its own row.
function arrange(items: Item[]): number[] {
  const lanes: number[] = [];
  const fill = (i: number, deepest: number): boolean => {
    if (i === items.length) return true;
    for (let lane = 0; lane <= deepest; lane++) {
      items[i].lane = lane;
      if (items.slice(0, i).some((other) => clash(other, items[i]))) continue;
      lanes[i] = lane;
      if (fill(i + 1, deepest)) return true;
    }
    return false;
  };
  if (items.length <= MAX_SEARCHED_FLAGS) {
    for (let deepest = 0; deepest < items.length; deepest++) if (fill(0, deepest)) return lanes;
  }
  return items.map((_, i) => i);
}

// Puts each flag's label where it is drawn: LABEL_OFFSET_PX from its pole, in the row `arrange` finds.
export function place(raw: RawFlag[]): Flag[] {
  const items = raw.map((flag): Item & { anchor: Flag["anchor"] } => {
    const width = flag.label.length * CHAR_PX + 2 * LABEL_PADDING_PX;
    const x = (flag.at / 100) * BAR_PX;
    const anchor = x + LABEL_OFFSET_PX + width > BAR_PX ? "end" : "start"; // near the end of the bar the label runs back over it
    const from = anchor === "start" ? x + LABEL_OFFSET_PX : x - LABEL_OFFSET_PX - width;
    return { lane: 0, x, anchor, box: { from, to: from + width } };
  });
  const lanes = arrange(items);
  return raw.map((flag, i) => ({ ...flag, lane: lanes[i], anchor: items[i].anchor, labelPx: items[i].box }));
}

export function workBar(run: RunView, now: Date): WorkBar {
  const clock = now.getTime();
  const worked = run.cells.filter((cell) => cell.state !== "not-reached" && !PERSON_STATIONS.includes(cell.station));
  const percent = widths(worked.map((cell) => cell.workedSeconds ?? 0));
  let edge = 0;
  const blocks: Block[] = worked.map((cell, i) => {
    const block: Block = { station: cell.station, seconds: cell.workedSeconds ?? 0, left: edge, width: percent[i], label: null, labelAt: 0, labelPx: null };
    edge += percent[i];
    return block;
  });

  const raw: RawFlag[] = [];
  let right = 0; // where the last block so far ends: a person's station stops the run there
  for (const cell of run.cells) {
    if (cell.state === "not-reached" || cell.span === null) continue;
    const block = blocks.find((b) => b.station === cell.station);
    if (block === undefined) {
      // A station where a person decides: the whole station is one stop.
      raw.push(flagOf(cell.station, cell.span, right, cell.state === "parked", clock));
      continue;
    }
    right = block.left + block.width;
    let stopped = 0; // seconds of the station spent in earlier stops: they are not work
    for (const wait of cell.waits) {
      const before = seconds({ from: cell.span.from, to: wait.from }, clock) - stopped;
      const at = block.seconds === 0 ? block.left : block.left + (block.width * before) / block.seconds;
      raw.push(flagOf(cell.station, wait, at, cell.state === "parked" && wait.to === null, clock));
      stopped += seconds(wait, clock);
    }
  }

  for (const block of blocks) nameBlock(block, raw.map((flag) => (flag.at / 100) * BAR_PX));
  const flags = place(raw);
  return {
    totalSeconds: blocks.reduce((sum, block) => sum + block.seconds, 0),
    blocks,
    flags,
    lanes: flags.reduce((most, flag) => Math.max(most, flag.lane + 1), 0),
    result: resultOf(run),
  };
}

// Gives a block its label if one fits: the first stretch of the block, from its start or from just after a pole, where the text meets no pole.
function nameBlock(block: Block, poles: number[]) {
  const text = `${STATION_NAMES[block.station].toLowerCase()} ${formatDuration(block.seconds)}`;
  const start = (block.left / 100) * BAR_PX;
  const end = start + (block.width / 100) * BAR_PX;
  const length = text.length * CHAR_PX;
  const candidates = [start + PAD_PX, ...poles.filter((pole) => pole > start && pole < end).map((pole) => pole + GAP_PX)];
  const from = candidates.find((c) => c + length + PAD_PX <= end && !poles.some((pole) => pole > c - GAP_PX / 2 && pole < c + length + GAP_PX / 2));
  if (from === undefined) return;
  block.label = text;
  block.labelAt = ((from - start) / (end - start)) * 100;
  block.labelPx = { from, to: from + length };
}

function flagOf(station: Station, span: Span, at: number, parked: boolean, clock: number): RawFlag {
  const length = seconds(span, clock);
  const open = span.to === null;
  const kind: FlagKind = parked ? "parked" : open ? "waiting" : "stopped";
  const label = parked ? `parked since ${formatDate(span.from)}` : open ? `waiting ${formatDuration(length)}` : formatDuration(length);
  return { station, kind, at, seconds: length, label };
}
