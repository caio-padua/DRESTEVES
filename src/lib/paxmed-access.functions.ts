import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { paxmedLoginSchema, paxmedProfileSchema } from "./paxmed-access";

export const paxmedLogin = createServerFn({ method: "POST" })
  .validator(paxmedLoginSchema)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { loginPaxMed } = await import("./paxmed-access.server");
    return loginPaxMed(data);
  });

export const getPaxMedAccess = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { readPaxMedAccess } = await import("./paxmed-access.server");
  return readPaxMedAccess();
});

export const paxmedLogout = createServerFn({ method: "POST" })
  .validator(paxmedProfileSchema)
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { logoutPaxMed } = await import("./paxmed-access.server");
    return logoutPaxMed(data);
  });

export const getPaxMedPatientSummary = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { readPaxMedPatientSummary } = await import("./paxmed-access.server");
  return readPaxMedPatientSummary();
});
