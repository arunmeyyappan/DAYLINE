/**
 * Minimal dependency-free PDF writer for plain-text reports.
 * Produces a valid PDF 1.4 document with Helvetica text split across pages.
 */

function escapePdfText(value: string): string {
  const ascii = value
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7e]/g, '?');
  return ascii.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN_X = 48;
const LINES_PER_PAGE = 48;

export function renderTextPdf(title: string, lines: string[]): Buffer {
  const chunks: string[][] = [];
  const maxLinesPerPage = Math.max(1, LINES_PER_PAGE - (lines.length > LINES_PER_PAGE ? 2 : 0));
  for (let index = 0; index < lines.length; index += maxLinesPerPage) {
    chunks.push(lines.slice(index, index + maxLinesPerPage));
  }
  if (chunks.length === 0) chunks.push([]);

  const objects: string[] = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';

  const pageIds: number[] = [];
  let nextId = 4;
  for (let pageIndex = 0; pageIndex < chunks.length; pageIndex += 1) {
    const pageId = nextId;
    const contentId = nextId + 1;
    nextId += 2;
    pageIds.push(pageId);

    const pageLines = chunks[pageIndex];
    let stream = 'BT\n';
    let y = 760;
    stream += `/F1 16 Tf\n1 0 0 1 ${MARGIN_X} ${y} Tm\n(${escapePdfText(
      pageIndex === 0 ? title : `${title} (continued)`,
    )}) Tj\n`;
    y -= 26;
    stream += '/F1 9.5 Tf\n';
    for (const line of pageLines) {
      stream += `1 0 0 1 ${MARGIN_X} ${y} Tm\n(${escapePdfText(line)}) Tj\n`;
      y -= 13.5;
    }
    stream += 'ET';

    objects[pageId] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      `/Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] =
      `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`;
  }

  objects[2] =
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const parts: Buffer[] = [Buffer.from('%PDF-1.4\n', 'latin1')];
  const offsets: number[] = [];
  let offset = parts[0].length;
  for (let id = 1; id < objects.length; id += 1) {
    const body = objects[id];
    if (body === undefined) continue;
    offsets[id] = offset;
    const obj = `${id} 0 obj\n${body}\nendobj\n`;
    const buf = Buffer.from(obj, 'latin1');
    parts.push(buf);
    offset += buf.length;
  }

  const xrefOffset = offset;
  let xref = `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) {
    const isUsed = objects[id] !== undefined;
    xref += isUsed
      ? `${String(offsets[id]).padStart(10, '0')} 00000 n \n`
      : '0000000000 65535 f \n';
  }
  const trailer =
    `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\n` +
    `startxref\n${xrefOffset}\n%%EOF\n`;
  parts.push(Buffer.from(xref + trailer, 'latin1'));
  return Buffer.concat(parts);
}
