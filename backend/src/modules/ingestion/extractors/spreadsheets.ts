import * as XLSX from 'xlsx';
import { INGESTION } from '@shared/config/constants';
import { ingestionErrors } from '../ingestion.errors';
import {
  assertWithinLimits,
  decodeText,
  spanLabel,
  type ExtractedDocument,
} from './extracted-document';

// Spreadsheets (Excel, OpenDocument, CSV, TSV) become Markdown tables. Each sheet is cut into
// blocks of rows; every block repeats the header row and names its sheet, so a chunk never
// loses its column names and a citation can say "Sheet “Payments”, rows 2–26".

type Table = {
  sheet: string | null;
  header: string[];
  rows: { number: number; cells: string[] }[];
};
type Block = { sheet: string | null; firstRow: number; lastRow: number; markdown: string };

function cleanCell(value: string): string {
  return value.replace(/\s+/g, ' ').trim().replace(/\|/g, '\\|');
}

// The cell as Excel shows it (formatted numbers and dates), falling back to its raw value.
function displayValue(cell: XLSX.CellObject): string {
  if (cell.w !== undefined) return cell.w;
  if (cell.v === undefined || cell.v === null) return '';
  return cell.v instanceof Date ? cell.v.toISOString().slice(0, 10) : String(cell.v);
}

// Built from the cells that exist, not the sheet's declared range: a file can claim a range of
// a million rows. Empty rows and columns are dropped.
function sheetToTable(sheet: XLSX.WorkSheet, name: string | null): Table | null {
  const grid = new Map<number, Map<number, string>>();
  const usedColumns = new Set<number>();
  for (const address of Object.keys(sheet)) {
    if (address.startsWith('!')) continue;
    const text = cleanCell(displayValue(sheet[address] as XLSX.CellObject));
    if (!text) continue;
    const { r, c } = XLSX.utils.decode_cell(address);
    let row = grid.get(r);
    if (!row) grid.set(r, (row = new Map<number, string>()));
    row.set(c, text);
    usedColumns.add(c);
  }
  const rowNumbers = [...grid.keys()].sort((a, b) => a - b);
  const columns = [...usedColumns].sort((a, b) => a - b);
  if (!rowNumbers.length) return null;
  if (rowNumbers.length * columns.length > INGESTION.MAX_SHEET_GRID_CELLS) {
    throw ingestionErrors.tooLarge();
  }
  const [headerRow, ...bodyRows] = rowNumbers.map((r) => ({
    number: r + 1,
    cells: columns.map((c) => grid.get(r)?.get(c) ?? ''),
  }));
  return { sheet: name, header: headerRow?.cells ?? [], rows: bodyRows };
}

function markdownTable(header: string[], rows: string[][]): string {
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`;
  return [line(header), `|${' --- |'.repeat(header.length)}`, ...rows.map(line)].join('\n');
}

function tableBlocks(table: Table): Block[] {
  const title = table.sheet ? `## Sheet: ${table.sheet}` : null;
  const size = INGESTION.SPREADSHEET_ROWS_PER_UNIT;
  const blocks: Block[] = [];
  // At least one block, so a sheet holding only a header row (a list of labels) still counts.
  for (let start = 0; start < Math.max(table.rows.length, 1); start += size) {
    const rows = table.rows.slice(start, start + size);
    const markdown = markdownTable(
      table.header,
      rows.map((row) => row.cells),
    );
    blocks.push({
      sheet: table.sheet,
      firstRow: rows[0]?.number ?? 1,
      lastRow: rows.at(-1)?.number ?? 1,
      markdown: title ? `${title}\n\n${markdown}` : markdown,
    });
  }
  return blocks;
}

function blockLabel(sheet: string | null, firstRow: number, lastRow: number): string {
  const rows = firstRow === lastRow ? `row ${firstRow}` : `rows ${firstRow}–${lastRow}`;
  return sheet ? `Sheet “${sheet}”, ${rows}` : rows.charAt(0).toUpperCase() + rows.slice(1);
}

function toDocument(tables: Table[]): ExtractedDocument {
  const blocks = tables.flatMap(tableBlocks);
  const units = blocks.map((block, index) => ({ pageNumber: index + 1, markdown: block.markdown }));
  assertWithinLimits(units);
  return {
    units,
    pageCount: null,
    locate: (start, end) => {
      const first = blocks[start - 1];
      const last = blocks[end - 1];
      if (!first || !last) return null;
      if (first.sheet === last.sheet) {
        return blockLabel(first.sheet, first.firstRow, last.lastRow);
      }
      return spanLabel(
        blockLabel(first.sheet, first.firstRow, first.lastRow),
        blockLabel(last.sheet, last.firstRow, last.lastRow),
      );
    },
  };
}

function readWorkbook(data: Buffer | string, kind: string): XLSX.WorkBook {
  try {
    return XLSX.read(data, {
      type: typeof data === 'string' ? 'string' : 'buffer',
      // Values as written: no formulas evaluated, no HTML, no styles.
      cellFormula: false,
      cellHTML: false,
      cellStyles: false,
      // CSV text stays as typed: "0012" must not become 12.
      raw: typeof data === 'string',
    });
  } catch (error) {
    if (error instanceof Error && /password|encrypt/i.test(error.message)) {
      throw ingestionErrors.encrypted();
    }
    throw ingestionErrors.unreadable(kind);
  }
}

export function extractWorkbook(bytes: Buffer, kind: string): ExtractedDocument {
  const workbook = readWorkbook(bytes, kind);
  const tables = workbook.SheetNames.flatMap((name) => {
    const sheet = workbook.Sheets[name];
    const table = sheet ? sheetToTable(sheet, name) : null;
    return table ? [table] : [];
  });
  return toDocument(tables);
}

export function extractCsv(bytes: Buffer): ExtractedDocument {
  const workbook = readWorkbook(decodeText(bytes), 'a CSV file');
  const name = workbook.SheetNames[0];
  const sheet = name ? workbook.Sheets[name] : undefined;
  const table = sheet ? sheetToTable(sheet, null) : null;
  return toDocument(table ? [table] : []);
}

// Tab-separated files don't quote, so they are split directly.
export function extractTsv(bytes: Buffer): ExtractedDocument {
  const lines = decodeText(bytes)
    .split(/\r?\n/)
    .map((line, index) => ({ number: index + 1, cells: line.split('\t').map(cleanCell) }))
    .filter((row) => row.cells.some(Boolean));
  const width = Math.max(0, ...lines.map((row) => row.cells.length));
  const pad = (cells: string[]) => Array.from({ length: width }, (_, i) => cells[i] ?? '');
  const [header, ...rows] = lines;
  if (!header) return toDocument([]);
  return toDocument([
    {
      sheet: null,
      header: pad(header.cells),
      rows: rows.map((row) => ({ number: row.number, cells: pad(row.cells) })),
    },
  ]);
}
