import { useState } from "react";
import type { ReactNode } from "react";
import { brazilLocations, citiesForState } from "@/lib/evaluation";

export const evaluationFieldClass =
  "bevel-inset mt-2 h-11 w-full rounded-control border border-input bg-background/70 px-4 text-base sm:text-sm text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-50";

export function EvaluationLocation(): ReactNode {
  const [state, setState] = useState("");
  const [city, setCity] = useState("");
  return (
    <>
      <label className="block">
        <span className="text-sm text-muted-foreground">Estado</span>
        <select
          name="state"
          required
          autoComplete="address-level1"
          className={evaluationFieldClass}
          value={state}
          onChange={(event) => {
            setState(event.target.value);
            setCity("");
          }}
        >
          <option value="" disabled>
            Selecione o estado
          </option>
          {brazilLocations.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name} ({item.code})
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="text-sm text-muted-foreground">Cidade</span>
        <select
          name="city_id"
          required
          autoComplete="address-level2"
          disabled={state === ""}
          className={evaluationFieldClass}
          value={city}
          onChange={(event) => {
            setCity(event.target.value);
          }}
        >
          <option value="" disabled>
            {state === "" ? "Escolha o estado primeiro" : "Selecione a cidade"}
          </option>
          {citiesForState(state).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <input
        type="hidden"
        name="city_name"
        value={citiesForState(state).find((item) => item.id === city)?.name ?? ""}
      />
    </>
  );
}
