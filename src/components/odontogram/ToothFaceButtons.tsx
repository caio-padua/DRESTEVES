import type { ReactNode } from "react";
import type { Face } from "@/lib/odontogram";

type Props = { faces: ReadonlyArray<Face>; selected: Face; disabled: boolean; onSelect: (face: Face) => void; viewer?: boolean };

/**
 * One set of synchronized anatomical view controls.
 * @param props - Available faces, selection, callback and layout.
 * @param props.faces - Faces available for this tooth.
 * @param props.selected - Currently selected face.
 * @param props.disabled - Whether a tooth is unavailable.
 * @param props.onSelect - Selection callback.
 * @param props.viewer - Use the viewer's compact layout.
 * @returns Accessible face buttons.
 */
export function ToothFaceButtons({ faces, selected, disabled, onSelect, viewer = false }: Props): ReactNode {
  return <div className={viewer ? "mt-3 grid grid-cols-3 gap-1" : "grid grid-cols-4 gap-1"} role="group" aria-label={viewer ? "Vistas rápidas do dente" : "Faces do dente"}>
    {faces.map((face) => <button key={face} type="button" disabled={disabled} aria-pressed={selected === face} onClick={() => { onSelect(face); }} className={selected === face ? "pax-well pax-mini" : "pax-key pax-mini"}>{viewer && face === "apical" ? "Apical / implante" : face}</button>)}
  </div>;
}
