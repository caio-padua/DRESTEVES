import { describe, expect, it } from "vitest";
import { clinicContact, clinicDirections } from "@/lib/clinic-contact";

describe("Clinic contact", () => {
  it("opens WhatsApp for the supplied number", () => {
    expect(clinicContact.whatsapp).toBe("https://wa.me/5511964619998");
    expect(clinicContact.phone).toBe("(11) 96461-9998");
  });
  it("uses the supplied street and room", () => {
    expect(clinicContact.address).toBe("Rua Prefeito Carlos Lopes, 703 — Sala 1412");
    expect(clinicContact.locality).toBe("Vila Mogilar, Mogi das Cruzes — SP · CEP 08773-490");
  });
  it("sends both navigation services to the supplied destination", () => {
    const google = new URL(clinicDirections.google);
    const waze = new URL(clinicDirections.waze);
    const destination = "Rua Prefeito Carlos Lopes, 703, Vila Mogilar, Mogi das Cruzes, SP, 08773-490";
    expect(google.searchParams.get("destination")).toBe(destination);
    expect(waze.searchParams.get("q")).toBe(destination);
    expect(waze.searchParams.get("navigate")).toBe("yes");
  });
});