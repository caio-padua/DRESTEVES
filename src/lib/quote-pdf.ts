import { jsPDF } from "jspdf";
import type { Totals } from "./treatment-quote";
import { brl } from "./treatment-quote";

export type QuoteHeader = { patient: string; professional: string; date: string; validity: string; revision: number };
export type PdfRow = { tooth: number; description: string; quantity: number; unit: number; total: number };

/** Right edge of the money columns (15 mm margin on A4). */
const RIGHT = 195;
const pdfMoney = (c: number): string => brl(c).replaceAll("\u00A0", " ");

/**
 * Patient-facing quote PDF, A4, paginated without splitting a row; no internal costs or credits.
 * @param h Header.
 * @param rows Item rows.
 * @param t Totals shown in the panel.
 * @returns The jsPDF document.
 */
export function quotePdf(h: QuoteHeader, rows: ReadonlyArray<PdfRow>, t: Totals): jsPDF {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const bottom = 278;
  let y = 20;
  const room = (needed: number): void => {
    if (y + needed > bottom) { doc.addPage(); y = 20; }
  };
  doc.setFontSize(16);
  doc.text("Orçamento odontológico", 15, y);
  y += 8;
  doc.setFontSize(10);
  for (const line of [...wrap(doc, `Paciente: ${h.patient}`), ...wrap(doc, `Profissional: ${h.professional}`)]) {
    doc.text(line, 15, y);
    y += 6;
  }
  for (const line of [`Data: ${h.date} · Validade: ${h.validity} · Revisão ${String(h.revision)}`]) {
    doc.text(line, 15, y);
    y += 6;
  }
  y += 2;
  const head = (): void => {
    doc.setFont("helvetica", "bold");
    doc.text("Dente", 15, y); doc.text("Tratamento", 32, y); doc.text("Qtd", 128, y); doc.text("Unitário", 165, y, { align: "right" }); doc.text("Total", RIGHT, y, { align: "right" });
    doc.setFont("helvetica", "normal");
    y += 6;
  };
  head();
  for (const r of rows) {
    const raw: unknown = doc.splitTextToSize(r.description, 92);
    const wrapped = Array.isArray(raw) ? raw.map(String) : [r.description];
    const height = wrapped.length * 5 + 1;
    if (y + height > bottom) { doc.addPage(); y = 20; head(); }
    doc.text(String(r.tooth), 15, y);
    doc.text(wrapped, 32, y);
    doc.text(String(r.quantity), 128, y);
    doc.text(pdfMoney(r.unit), 165, y, { align: "right" });
    doc.text(pdfMoney(r.total), RIGHT, y, { align: "right" });
    y += height;
  }
  y += 4;
  const summary: Array<[string, number]> = [["Subtotal", t.subtotal], ["Desconto", -t.discount], ["Total", t.total], ["Entrada", t.entry], ["Saldo", t.balance]];
  for (const [label, value] of summary) {
    room(6);
    doc.text(label, 130, y); doc.text(pdfMoney(value), RIGHT, y, { align: "right" });
    y += 6;
  }
  if (t.installments.length > 0) {
    room(8);
    y += 2;
    doc.setFont("helvetica", "bold");
    doc.text(`Saldo em ${String(t.installments.length)}x`, 15, y);
    doc.setFont("helvetica", "normal");
    y += 6;
    t.installments.forEach((v, i): void => {
      room(5);
      doc.text(`${String(i + 1)}ª parcela: ${pdfMoney(v)}`, 15, y);
      y += 5;
    });
  }
  room(12);
  y += 6;
  doc.setFontSize(8);
  doc.text("Valores sujeitos à avaliação clínica. Este orçamento não é prescrição.", 15, y);
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.text(`Página ${String(p)} de ${String(pages)}`, RIGHT, 290, { align: "right" });
  }
  return doc;
}

function wrap(doc: jsPDF, text: string): Array<string> {
  const raw: unknown = doc.splitTextToSize(text, 180);
  return Array.isArray(raw) ? raw.map(String) : [text];
}
