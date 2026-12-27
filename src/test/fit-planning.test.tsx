import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useState } from "react";
import type { ReactNode } from "react";
import { FitPlanningProvider, useFitPlanning } from "../lib/fit-planning";
import { FitDefaultSettings } from "../components/FitDefaultSettings";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";

afterEach(cleanup);

function Harness(): ReactNode {
  const [shown, setShown] = useState(true);
  const { plan } = useFitPlanning();
  return <><button type="button" onClick={(): void => { setShown(!shown); }}>Trocar tela</button><output data-testid="generator-plan">{JSON.stringify(plan)}</output>{shown ? <FitDefaultSettings /> : null}</>;
}

it("mantém o padrão aplicado quando a configuração desmonta e não ativa apenas ao digitar", async (): Promise<void> => {
  const root = createRootRoute({ staticData: { sitemap: false }, component: (): ReactNode => <FitPlanningProvider><Harness /></FitPlanningProvider> });
  const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
  await router.load();
  render(<RouterProvider router={router} />);
  await screen.findByLabelText("Referência da clínica (rascunho)");
  fireEvent.change(screen.getByLabelText("Referência da clínica (rascunho)"), { target: { value: "Clínica A" } });
  fireEvent.change(screen.getByLabelText("Folga de cimento (mm)"), { target: { value: "0.08" } });
  expect(screen.getByTestId("generator-plan").textContent).toContain('"cementMm":0.05');
  fireEvent.click(screen.getByRole("button", { name: "Aplicar ao rascunho da clínica" }));
  expect(screen.getByTestId("generator-plan").textContent).toContain('"cementMm":0.08');
  fireEvent.click(screen.getByRole("button", { name: "Trocar tela" }));
  expect(screen.getByTestId("generator-plan").textContent).toContain('"clinicReference":"Clínica A"');
  fireEvent.click(screen.getByRole("button", { name: "Trocar tela" }));
  expect(screen.getByLabelText("Folga de cimento (mm)")).toHaveValue(0.08);
  fireEvent.change(screen.getByLabelText("Referência da clínica (rascunho)"), { target: { value: "Clínica B" } });
  expect(screen.getByLabelText("Folga de cimento (mm)")).toHaveValue(0.05);
  expect(screen.getByTestId("generator-plan").textContent).toContain('"cementMm":0.08');
});