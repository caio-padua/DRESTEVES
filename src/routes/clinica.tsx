import { Outlet, createFileRoute } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ClinicBar } from "@/components/ClinicBar";

export const Route = createFileRoute("/clinica")({
  staticData: { sitemap: "exclude-subtree" },
  component: ClinicLayout,
});

function ClinicLayout(): ReactNode {
  return (
    <>
      <ClinicBar />
      <Outlet />
    </>
  );
}
