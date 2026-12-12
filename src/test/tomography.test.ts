import { describe, expect, it } from "vitest";
import { assembleVolume, windowValue } from "@/lib/tomography";
import type { DicomSlice } from "@/lib/tomography";

function slice(location: number, overrides: Partial<DicomSlice> = {}): DicomSlice {
  return { series: "series-a", frame: "frame-a", description: "CT", modality: "CT", rows: 4, columns: 4, spacing: [0.5, 0.5], orientation: [1,0,0,0,1,0], position: [0,0,location], location, pixels: new Float32Array(16), calibrated: true, ...overrides };
}
describe("tomografia do paciente", () => {
  it("ordena pelos cortes físicos, preserva pixels e espaçamento", () => {
    const a = slice(0); const b = slice(1); const c = slice(2);
    const volume = assembleVolume([c, a, b]);
    expect(volume.slices).toEqual([a,b,c]);
    expect(volume.slices[0]?.pixels).toBe(a.pixels);
    expect(volume.spacing).toEqual([0.5,0.5,1]);
  });
  it("não mistura séries de pacientes ou grades espaciais", () => {
    expect(() => assembleVolume([slice(0),slice(1),slice(2,{series:"other"})])).toThrow("mesma série");
    expect(() => assembleVolume([slice(0),slice(1),slice(2,{frame:"other"})])).toThrow("mesma série");
  });
  it("não preenche cortes ausentes ou duplicados", () => {
    expect(() => assembleVolume([slice(0),slice(1),slice(3)])).toThrow("ausentes");
    expect(() => assembleVolume([slice(0),slice(0),slice(1)])).toThrow("duplicados");
  });
  it("recusa corte deslocado em vez de deformar o paciente", () => {
    expect(() => assembleVolume([slice(0),slice(1,{position:[1,0,1]}),slice(2)])).toThrow("deslocada");
  });
  it("exige volume e não transforma um corte em arcada genérica", () => {
    expect(() => assembleVolume([slice(0)])).toThrow("três cortes");
  });
  it("aplica a janela sem alterar os valores do exame", () => {
    expect(windowValue(-500,500,2000)).toBe(0);
    expect(windowValue(500,500,2000)).toBe(128);
    expect(windowValue(1500,500,2000)).toBe(255);
  });
});
