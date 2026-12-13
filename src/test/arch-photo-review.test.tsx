import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ArchPhotoSeries } from "@/components/odontogram/ArchPaint";
import { CLINICAL_VIEWS } from "@/lib/clinical-views";

const poses = vi.fn<(pose: { yaw: number; pitch: number; jaw: string }) => void>();
const remotePaint = vi.fn((): Promise<never> => Promise.reject(new Error("unexpected paid request")));

function PhotoTest(): ReactNode {
  const [open, setOpen] = useState(false);
  return <ArchPhotoSeries simulate={remotePaint} loadSaved={(): Promise<Array<string>> => Promise.resolve(CLINICAL_VIEWS.map((view): string => "foto-" + view.id))} token="test-scope" photosOpen={open} onPhotosOpen={setOpen}
    hasFixtures={false} comparing={false} implantMode={false} gumColor="#e8a9b2"
    onGumColor={(): void => {}} toothColor="#f7f4ec" onToothColor={(): void => {}}
    pose={{yaw: 0, pitch: 0, jaw: "both"}} onPose={poses} missing={[]}
    captureMask={(): null => null} onPlanVeneers={(): void => {}} />;
}
describe("arquivo das fotos da arcada", (): void => {
  beforeEach((): void => { localStorage.clear(); poses.mockClear(); remotePaint.mockClear(); });
  it("abre em 3D e seleciona a mesma pose ao consultar uma foto", async (): Promise<void> => {
    render(<PhotoTest />);
    const saved = await screen.findByRole("button", {name: "Fotos salvas"});
    expect(screen.queryByRole("img")).toBeNull();
    fireEvent.click(saved);
    fireEvent.click(screen.getByRole("radio", {name: "Direita 90°"}));
    expect(screen.getByRole("img")).toHaveAttribute("src", "foto-dir90b");
    expect(poses).toHaveBeenLastCalledWith({yaw: -90, pitch: 0, jaw: "both"});
    fireEvent.click(screen.getByRole("button", {name: "Voltar ao 3D"}));
    expect(screen.queryByRole("img")).toBeNull();
    expect(remotePaint).not.toHaveBeenCalled();
  });
  it("oculta só a vista escolhida, reabre o caso e restaura o mesmo arquivo", async (): Promise<void> => {
    const mounted = render(<PhotoTest />);
    fireEvent.click(await screen.findByRole("button", {name: "Fotos salvas"}));
    fireEvent.click(screen.getByRole("radio", {name: "Direita 90°"}));
    fireEvent.click(screen.getByRole("button", {name: "Ocultar esta foto"}));
    expect(screen.queryByRole("img")).toBeNull();
    mounted.unmount();
    render(<PhotoTest />);
    fireEvent.click(await screen.findByRole("button", {name: "Fotos salvas"}));
    expect(screen.getByRole("img")).toHaveAttribute("src", "foto-frente");
    fireEvent.click(screen.getByRole("radio", {name: "Direita 90°"}));
    expect(screen.queryByRole("img")).toBeNull();
    fireEvent.click(screen.getByRole("button", {name: "Restaurar esta foto"}));
    expect(screen.getByRole("img")).toHaveAttribute("src", "foto-dir90b");
    expect(remotePaint).not.toHaveBeenCalled();
  });
});
