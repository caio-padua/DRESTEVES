import { fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { ToothFaceButtons } from "@/components/odontogram/ToothFaceButtons";
import { regionAt, toothFromId } from "@/lib/odontogram";
import type { Face } from "@/lib/odontogram";
import { toothFaceAngles } from "@/lib/tooth-view-presets";

function Views(): ReactNode {
  const tooth = toothFromId(11);
  const [face, setFace] = useState<Face>("vestibular");
  if (tooth === null) { return null; }
  const options: Array<Face> = ["vestibular", "mesial", "distal", "palatina", "incisal", "apical"];
  const angles = toothFaceAngles(tooth, face);
  return <>
    <ToothFaceButtons faces={options} selected={face} disabled={false} onSelect={setFace} viewer />
    <ToothFaceButtons faces={options} selected={face} disabled={false} onSelect={setFace} />
    <output>{regionAt(tooth, angles.yaw, angles.pitch).label} · {angles.yaw}° · {angles.pitch}°</output>
  </>;
}

describe("controles de face do odontograma", () => {
  it("sincroniza os dois controles e os ângulos da vista selecionada", () => {
    render(<Views />);
    const panel = screen.getByRole("group", { name: "Vistas rápidas do dente" });
    const ficha = screen.getByRole("group", { name: "Faces do dente" });
    fireEvent.click(within(panel).getByRole("button", { name: "Apical / implante" }));
    expect(within(ficha).getByRole("button", { name: "apical" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Ápice radicular · 0° · -80°")).toBeInTheDocument();
    fireEvent.click(within(ficha).getByRole("button", { name: "mesial" }));
    expect(within(panel).getByRole("button", { name: "mesial" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText("Face mesial · 90° · 0°")).toBeInTheDocument();
  });
});
