import type { ReactNode } from "react";
import type { Citation } from "../chat.types";
import { CitationChip } from "./citation-chip";

// Renders the small Markdown subset answers use (paragraphs, lists, tables, **bold**) and turns
// [n] markers into citation chips. Everything becomes React elements: no HTML is ever parsed,
// so nothing in a document or answer can inject markup.

type Block =
  | { kind: "paragraph"; lines: string[] }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; rows: string[][] }
  | { kind: "heading"; text: string };

const LIST_ITEM = /^\s*(?:[-*•]|(\d+)[.)])\s+(.*)$/;
const TABLE_SEPARATOR = /^\s*\|?\s*:?-{2,}/;
const INLINE = /(\*\*[^*]+\*\*|\[\d{1,3}(?:\s*,\s*\d{1,3})*\])/g;

function tableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((cell) => cell.trim());
}

function toBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  for (const line of text.split("\n")) {
    const last = blocks[blocks.length - 1];
    const listItem = LIST_ITEM.exec(line);
    if (!line.trim()) blocks.push({ kind: "paragraph", lines: [] });
    else if (line.trim().startsWith("|")) {
      if (TABLE_SEPARATOR.test(line)) continue;
      if (last?.kind === "table") last.rows.push(tableCells(line));
      else blocks.push({ kind: "table", rows: [tableCells(line)] });
    } else if (listItem) {
      const ordered = listItem[1] !== undefined;
      if (last?.kind === "list" && last.ordered === ordered) last.items.push(listItem[2] ?? "");
      else blocks.push({ kind: "list", ordered, items: [listItem[2] ?? ""] });
    } else if (/^#{1,6}\s/.test(line))
      blocks.push({ kind: "heading", text: line.replace(/^#+\s*/, "") });
    else if (last?.kind === "paragraph") last.lines.push(line);
    else blocks.push({ kind: "paragraph", lines: [line] });
  }
  return blocks.filter((block) => block.kind !== "paragraph" || block.lines.length > 0);
}

type InlineProps = { text: string; citations: Map<number, Citation> };

function Inline({ text, citations }: InlineProps): ReactNode {
  return text.split(INLINE).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    }
    if (/^\[\d/.test(part)) {
      return part
        .slice(1, -1)
        .split(",")
        .map((value) => Number(value.trim()))
        .map((marker) => (
          <CitationChip
            key={`${index}-${marker}`}
            marker={marker}
            citation={citations.get(marker)}
          />
        ));
    }
    return part;
  });
}

type AnswerContentProps = { text: string; citations: Citation[] };

export function AnswerContent({ text, citations }: AnswerContentProps) {
  const byMarker = new Map(citations.map((citation) => [citation.marker, citation]));
  return (
    <div className="flex flex-col gap-3 leading-relaxed">
      {toBlocks(text).map((block, index) => {
        if (block.kind === "heading") {
          return (
            <p key={index} className="font-semibold text-slate-900">
              <Inline text={block.text} citations={byMarker} />
            </p>
          );
        }
        if (block.kind === "list") {
          const List = block.ordered ? "ol" : "ul";
          return (
            <List key={index} className={block.ordered ? "list-decimal pl-5" : "list-disc pl-5"}>
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex} className="mt-1">
                  <Inline text={item} citations={byMarker} />
                </li>
              ))}
            </List>
          );
        }
        if (block.kind === "table") {
          const [header = [], ...rows] = block.rows;
          return (
            <div key={index} className="overflow-x-auto rounded-xl ring-1 ring-slate-200">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 font-semibold text-slate-900">
                  <tr>
                    {header.map((cell, cellIndex) => (
                      <th key={cellIndex} className="px-3 py-2">
                        <Inline text={cell} citations={byMarker} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, rowIndex) => (
                    <tr key={rowIndex}>
                      {row.map((cell, cellIndex) => (
                        <td key={cellIndex} className="px-3 py-2 align-top">
                          <Inline text={cell} citations={byMarker} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <p key={index} className="whitespace-pre-wrap">
            <Inline text={block.lines.join("\n")} citations={byMarker} />
          </p>
        );
      })}
    </div>
  );
}
