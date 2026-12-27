import { describe, expect, it } from "vitest";
import { maskCpf, paxmedLoginSchema, paxmedProfileSchema } from "@/lib/paxmed-access";

describe("PaxMed access input", () => {
  it("accepts patient and clinic profiles without storing credentials", () => {
    expect(paxmedLoginSchema.parse({ profile: "paciente", identifier: "293.274.948-06", password: "secret" }).profile).toBe("paciente");
    expect(paxmedLoginSchema.parse({ profile: "clinica", identifier: "doctor@example.com", password: "secret" }).profile).toBe("clinica");
    expect(paxmedProfileSchema.parse({ profile: "clinica" }).profile).toBe("clinica");
  });

  it("rejects an empty password and an unknown profile", () => {
    expect(paxmedLoginSchema.safeParse({ profile: "paciente", identifier: "29327494806", password: "" }).success).toBe(false);
    expect(paxmedLoginSchema.safeParse({ profile: "admin", identifier: "29327494806", password: "secret" }).success).toBe(false);
  });

  it("masks a CPF and never returns the complete document", () => {
    expect(maskCpf("293.274.948-06")).toBe("***.274.***-06");
    expect(maskCpf("29327494806")).not.toContain("29327494806");
    expect(maskCpf("123")).toBeNull();
    expect(maskCpf(null)).toBeNull();
  });
});
