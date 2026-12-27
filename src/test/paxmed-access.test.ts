import { describe, expect, it } from "vitest";
import { maskCpf, paxmedLoginSchema, paxmedProfileSchema } from "@/lib/paxmed-access";

describe("PaxMed access input", () => {
  it("accepts patient and clinic profiles without storing credentials", () => {
    expect(paxmedLoginSchema.parse({ profile: "paciente", identifier: "529.982.247-25", password: "secret" }).profile).toBe("paciente");
    expect(paxmedLoginSchema.parse({ profile: "clinica", identifier: "doctor@example.com", password: "secret" }).profile).toBe("clinica");
    expect(paxmedProfileSchema.parse({ profile: "clinica" }).profile).toBe("clinica");
  });

  it("rejects an empty password and an unknown profile", () => {
    expect(paxmedLoginSchema.safeParse({ profile: "paciente", identifier: "52998224725", password: "" }).success).toBe(false);
    expect(paxmedLoginSchema.safeParse({ profile: "admin", identifier: "52998224725", password: "secret" }).success).toBe(false);
  });

  it("masks a CPF and never returns the complete document", () => {
    expect(maskCpf("529.982.247-25")).toBe("***.982.***-25");
    expect(maskCpf("52998224725")).not.toContain("52998224725");
    expect(maskCpf("123")).toBeNull();
    expect(maskCpf(null)).toBeNull();
  });
});
