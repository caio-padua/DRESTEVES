import { unzipSync } from "fflate";
import type { DicomSlice } from "./tomography";

const MAX_BYTES = 256 * 1024 * 1024;
const MAX_FILES = 600;

/**
 * Checks ZIP metadata before decompression; data stays in memory.
 * @param files - Selected DICOM files or ZIP archives.
 * @returns Parsed CT slices without uploading files.
 */
export async function importTomography(files: ReadonlyArray<File>): Promise<Array<DicomSlice>> {
  if (files.reduce((sum, file) => sum + file.size, 0) > MAX_BYTES) { throw new Error("Selecione até 256 MB por importação."); }
  const arrays: Array<Uint8Array> = [];
  let total = 0;
  let count = 0;
  const filterEntry = (entry: { name: string; originalSize: number }): boolean => {
    if (entry.name.endsWith("/") || entry.name.includes("__MACOSX") || /(?:^|\/)DICOMDIR$/iu.test(entry.name)) { return false; }
    total += entry.originalSize; count++;
    if (total > MAX_BYTES || count > MAX_FILES) { throw new Error("ZIP excede 256 MB ou 600 arquivos."); }
    return true;
  };
  const loaded = await Promise.all(files.map(async (file) => ({ file, bytes: new Uint8Array(await file.arrayBuffer()) })));
  for (const { file, bytes } of loaded) {
    if (/\.zip$/iu.test(file.name)) {
      const entries = unzipSync(bytes, { filter: filterEntry });
      arrays.push(...Object.values(entries));
    } else { total += bytes.length; arrays.push(bytes); }
    if (arrays.length > MAX_FILES || total > MAX_BYTES) { throw new Error("Limite de 600 cortes e 256 MB por importação."); }
  }
  const dicom = arrays.filter((bytes) => bytes.length >= 132 && String.fromCodePoint(...bytes.subarray(128, 132)) === "DICM");
  if (dicom.length === 0) { throw new Error("Nenhum DICOM Part 10 encontrado. Selecione os cortes ou o ZIP da tomografia."); }
  const { readDicom } = await import("./tomography-parser");
  return dicom.map((bytes) => readDicom(bytes));
}
