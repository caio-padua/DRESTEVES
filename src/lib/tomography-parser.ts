import { parseDicom } from "dicom-parser";
import type { DicomSlice } from "./tomography";

function numbers(value: string | undefined): Array<number> {
  return value === undefined ? [] : value.split("\\").map(Number);
}
function finitePositive(value: number | undefined): boolean {
  return value !== undefined && Number.isFinite(value) && value > 0;
}

/**
 * Reads native grayscale CT pixels.
 * @param bytes - DICOM Part 10 file bytes.
 * @returns Pixel data and spatial metadata without patient identifiers.
 */
export function readDicom(bytes: Uint8Array): DicomSlice {
  const data = parseDicom(bytes);
  const syntax = data.string("x00020010");
  if (syntax !== "1.2.840.10008.1.2" && syntax !== "1.2.840.10008.1.2.1" && syntax !== "1.2.840.10008.1.2.2") {
    throw new Error("DICOM comprimido não suportado. Exporte a série sem compressão.");
  }
  const modality = data.string("x00080060") ?? "";
  if (modality !== "CT") { throw new Error("Selecione uma série de tomografia CT, não uma radiografia ou escaneamento."); }
  if ((data.intString("x00280008") ?? 1) !== 1) { throw new Error("DICOM multiframe: exporte os cortes como arquivos individuais."); }
  const rows = data.uint16("x00280010") ?? 0;
  const columns = data.uint16("x00280011") ?? 0;
  const bits = data.uint16("x00280100");
  const stored = data.uint16("x00280101") ?? bits;
  const highBit = data.uint16("x00280102");
  const photo = data.string("x00280004");
  if (rows < 2 || columns < 2 || rows * columns > 4_194_304 || bits !== 16 || stored === undefined || stored < 1 || stored > 16 || highBit !== stored - 1 || (data.uint16("x00280002") ?? 1) !== 1 || (photo !== "MONOCHROME1" && photo !== "MONOCHROME2")) {
    throw new Error("Formato de pixels não suportado. Use CT monocromático nativo de 16 bits.");
  }
  const element = data.elements["x7fe00010"];
  if (element === undefined || element.encapsulatedPixelData === true || element.length < rows * columns * 2 || element.dataOffset + rows * columns * 2 > bytes.length) { throw new Error("Pixels DICOM incompletos."); }
  const spacing = numbers(data.string("x00280030"));
  const orientation = numbers(data.string("x00200037"));
  const position = numbers(data.string("x00200032"));
  const rowSpacing = spacing[0]; const columnSpacing = spacing[1];
  if (!finitePositive(rowSpacing) || !finitePositive(columnSpacing) || orientation.length !== 6 || position.length !== 3 || ![...orientation, ...position].every((n) => Number.isFinite(n))) { throw new Error("O exame precisa de posição, orientação e espaçamento dos cortes."); }
  const [a = 0, b = 0, c = 0, d = 0, e = 0, f = 0] = orientation;
  if (Math.abs(a*a+b*b+c*c-1) > 0.01 || Math.abs(d*d+e*e+f*f-1) > 0.01 || Math.abs(a*d+b*e+c*f) > 0.01) { throw new Error("Orientação DICOM inválida."); }
  const normal = [b*f-c*e, c*d-a*f, a*e-b*d];
  const location = position.reduce((sum, n, i) => sum + n * (normal[i] ?? 0), 0);
  const slope = data.floatString("x00281053") ?? 1;
  const intercept = data.floatString("x00281052") ?? 0;
  if (!Number.isFinite(slope) || slope <= 0 || !Number.isFinite(intercept)) { throw new Error("Calibração DICOM inválida."); }
  const signed = data.uint16("x00280103") === 1;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const pixels = new Float32Array(rows * columns);
  const mask = 2 ** stored - 1;
  for (let i = 0; i < pixels.length; i++) {
    const raw = view.getUint16(element.dataOffset + i*2, syntax !== "1.2.840.10008.1.2.2") & mask;
    const value = signed && raw >= 2 ** (stored - 1) ? raw - 2 ** stored : raw;
    pixels[i] = value * slope + intercept;
  }
  const series = data.string("x0020000e");
  const frame = data.string("x00200052");
  if (series === undefined || frame === undefined) { throw new Error("Série sem identificação espacial DICOM."); }
  return { series, frame, description: data.string("x0008103e") ?? "Série CT", modality, rows, columns, spacing: [rowSpacing ?? 1, columnSpacing ?? 1], orientation, position, location, pixels, calibrated: data.string("x00281054") === "HU" || (data.elements["x00281053"] !== undefined && data.elements["x00281052"] !== undefined) };
}

