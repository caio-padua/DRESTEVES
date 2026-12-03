import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EvaluationLocation } from "@/components/EvaluationLocation";

describe("Dependent location selection", () => {
  it("clears the previous city when the state changes", () => {
    render(<EvaluationLocation />);
    const state = screen.getByRole("combobox", { name: "Estado" });
    const city = screen.getByRole("combobox", { name: "Cidade" });
    expect(city).toBeDisabled();
    fireEvent.change(state, { target: { value: "SP" } });
    fireEvent.change(city, { target: { value: "3530607" } });
    expect(city).toHaveValue("3530607");
    fireEvent.change(state, { target: { value: "RJ" } });
    expect(city).toHaveValue("");
    expect(screen.queryByRole("option", { name: "Mogi das Cruzes" })).not.toBeInTheDocument();
  });
});