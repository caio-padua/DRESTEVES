import { z } from "zod";
import type { AccessProfile } from "./access-security";

export const paxmedLoginSchema = z.object({
  profile: z.enum(["paciente", "clinica"]),
  identifier: z.string().trim().min(3).max(160),
  password: z.string().min(1).max(512),
});

export const paxmedProfileSchema = z.object({
  profile: z.enum(["paciente", "clinica"]),
});

export type PaxMedLoginInput = z.infer<typeof paxmedLoginSchema>;
export type PaxMedProfileInput = z.infer<typeof paxmedProfileSchema>;

export type PaxMedAccount = {
  profile: AccessProfile;
  name: string;
  role: string | null;
  category: string | null;
  destination: string | null;
  cpfMasked: string | null;
};

export type PaxMedAccessState = Record<AccessProfile, PaxMedAccount | null>;

export const emptyPaxMedAccess: PaxMedAccessState = {
  paciente: null,
  clinica: null,
};

export type PaxMedLoginResult =
  | { status: "ok"; account: PaxMedAccount }
  | { status: "password-change-required" }
  | { status: "invalid-credentials" }
  | { status: "locked" }
  | { status: "unavailable" };

export type PaxMedNextSession = {
  scheduledDate: string;
  scheduledTime: string;
  unit: string;
  status: string;
};

export type PaxMedPatientSummary = {
  name: string;
  cpfMasked: string | null;
  protocolsCount: number;
  activeProtocolsCount: number;
  totalSessions: number;
  completedSessions: number;
  nextSession: PaxMedNextSession | null;
};

export type PaxMedPatientSummaryResult =
  | { status: "ok"; summary: PaxMedPatientSummary }
  | { status: "expired" }
  | { status: "unavailable" };

export function maskCpf(value: string | null): string | null {
  if (value === null) { return null; }
  const digits = value.replaceAll(/\D/gu, "");
  if (digits.length !== 11) { return null; }
  return `***.${digits.slice(3, 6)}.***-${digits.slice(9)}`;
}
