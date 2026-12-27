import { getSession, updateSession } from "@tanstack/react-start/server";
import type { SessionConfig } from "@tanstack/react-start/server";
import { z } from "zod";
import { maskCpf } from "./paxmed-access";
import type {
  PaxMedAccessState,
  PaxMedAccount,
  PaxMedLoginInput,
  PaxMedLoginResult,
  PaxMedPatientSummaryResult,
  PaxMedProfileInput,
} from "./paxmed-access";

type StoredAccount = {
  token: string;
  account: PaxMedAccount;
};

type StoredSessions = {
  paciente: StoredAccount | null;
  clinica: StoredAccount | null;
};

type StoredSessionData = {
  paciente?: StoredAccount | null;
  clinica?: StoredAccount | null;
};

const patientLoginResponse = z.union([
  z.object({ mustChangePassword: z.literal(true) }),
  z.object({
    id: z.number(),
    name: z.string(),
    cpf: z.string().nullable(),
    token: z.string().min(10),
  }),
]);

const clinicLoginResponse = z.union([
  z.object({ mustChangePassword: z.literal(true) }),
  z.object({
    token: z.string().min(10),
    professional: z.object({
      id: z.number(),
      name: z.string(),
      role: z.string().nullable(),
      category: z.string().nullable(),
      isPrimaryDoctor: z.boolean(),
    }),
    destino: z.string().nullable(),
  }),
]);

const patientSummaryResponse = z.object({
  client: z.object({
    id: z.number(),
    name: z.string(),
    cpf: z.string().nullable(),
  }),
  protocolsCount: z.number(),
  activeProtocolsCount: z.number(),
  totalSessions: z.number(),
  completedSessions: z.number(),
  nextSession: z
    .object({
      id: z.number(),
      scheduledDate: z.string(),
      scheduledTime: z.string(),
      unit: z.string(),
      status: z.string(),
    })
    .nullable(),
});

function sessionConfig(): SessionConfig {
  const password = process.env["PAXMED_SESSION_SECRET"];
  if (password === undefined || password.length < 32) {
    throw new Error("A sessão temporária não está configurada.");
  }
  return {
    password,
    name: "paxmed_access",
    maxAge: 60 * 60 * 12,
    cookie: {
      httpOnly: true,
      secure: true,
      sameSite: "none",
      partitioned: true,
      path: "/",
    },
  };
}

function apiBase(): string {
  const configured = process.env["PAXMED_API_BASE_URL"]?.trim();
  return (
    configured === undefined || configured === "" ? "https://paxmed.com.br/api" : configured
  ).replace(/\/+$/u, "");
}

function managerFetch(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  return fetch(`${apiBase()}${path}`, {
    ...init,
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
}

function readSessions(data: StoredSessionData): StoredSessions {
  return {
    paciente: data.paciente ?? null,
    clinica: data.clinica ?? null,
  };
}

function publicState(sessions: StoredSessions): PaxMedAccessState {
  return {
    paciente: sessions.paciente?.account ?? null,
    clinica: sessions.clinica?.account ?? null,
  };
}

async function saveAccount(
  config: SessionConfig,
  current: StoredSessions,
  profile: PaxMedLoginInput["profile"],
  stored: StoredAccount,
): Promise<void> {
  if (profile === "paciente") {
    await updateSession(config, { paciente: stored, clinica: current.clinica });
    return;
  }
  await updateSession(config, { paciente: current.paciente, clinica: stored });
}

export async function loginPaxMed(input: PaxMedLoginInput): Promise<PaxMedLoginResult> {
  try {
    const path = input.profile === "paciente" ? "/area-paciente/login" : "/collaborator/login";
    const body =
      input.profile === "paciente"
        ? { cpf: input.identifier, password: input.password }
        : { identifier: input.identifier, password: input.password };
    const response = await managerFetch(path, { method: "POST", body: JSON.stringify(body) });
    if (response.status === 401) { return { status: "invalid-credentials" }; }
    if (response.status === 429) { return { status: "locked" }; }
    if (!response.ok) { return { status: "unavailable" }; }

    const payload: unknown = await response.json();
    const config = sessionConfig();
    const session = await getSession<StoredSessions>(config);
    const current = readSessions(session.data);

    if (input.profile === "paciente") {
      const parsed = patientLoginResponse.safeParse(payload);
      if (!parsed.success) { return { status: "unavailable" }; }
      if ("mustChangePassword" in parsed.data) { return { status: "password-change-required" }; }
      const account: PaxMedAccount = {
        profile: "paciente",
        name: parsed.data.name,
        role: null,
        category: null,
        destination: null,
        cpfMasked: maskCpf(parsed.data.cpf),
      };
      await saveAccount(config, current, input.profile, { token: parsed.data.token, account });
      return { status: "ok", account };
    }

    const parsed = clinicLoginResponse.safeParse(payload);
    if (!parsed.success) { return { status: "unavailable" }; }
    if ("mustChangePassword" in parsed.data) { return { status: "password-change-required" }; }
    const account: PaxMedAccount = {
      profile: "clinica",
      name: parsed.data.professional.name,
      role: parsed.data.professional.role,
      category: parsed.data.professional.category,
      destination: parsed.data.destino,
      cpfMasked: null,
    };
    await saveAccount(config, current, input.profile, { token: parsed.data.token, account });
    return { status: "ok", account };
  } catch {
    return { status: "unavailable" };
  }
}

export async function readPaxMedAccess(): Promise<PaxMedAccessState> {
  const session = await getSession<StoredSessions>(sessionConfig());
  return publicState(readSessions(session.data));
}

export async function logoutPaxMed(input: PaxMedProfileInput): Promise<PaxMedAccessState> {
  const config = sessionConfig();
  const session = await getSession<StoredSessions>(config);
  const current = readSessions(session.data);
  const updated =
    input.profile === "paciente"
      ? await updateSession(config, { paciente: null, clinica: current.clinica })
      : await updateSession(config, { paciente: current.paciente, clinica: null });
  return publicState(readSessions(updated.data));
}

export async function readPaxMedPatientSummary(): Promise<PaxMedPatientSummaryResult> {
  const config = sessionConfig();
  const session = await getSession<StoredSessions>(config);
  const current = readSessions(session.data);
  const stored = current.paciente;
  if (stored === null) { return { status: "expired" }; }

  try {
    const response = await managerFetch("/area-paciente/resumo", {
      method: "GET",
      headers: { Authorization: `Bearer ${stored.token}` },
    });
    if (response.status === 401) {
      await updateSession(config, { paciente: null, clinica: current.clinica });
      return { status: "expired" };
    }
    if (!response.ok) { return { status: "unavailable" }; }
    const parsed = patientSummaryResponse.safeParse(await response.json());
    if (!parsed.success) { return { status: "unavailable" }; }
    const value = parsed.data;
    return {
      status: "ok",
      summary: {
        name: value.client.name,
        cpfMasked: maskCpf(value.client.cpf),
        protocolsCount: value.protocolsCount,
        activeProtocolsCount: value.activeProtocolsCount,
        totalSessions: value.totalSessions,
        completedSessions: value.completedSessions,
        nextSession:
          value.nextSession === null
            ? null
            : {
                scheduledDate: value.nextSession.scheduledDate,
                scheduledTime: value.nextSession.scheduledTime,
                unit: value.nextSession.unit,
                status: value.nextSession.status,
              },
      },
    };
  } catch {
    return { status: "unavailable" };
  }
}
