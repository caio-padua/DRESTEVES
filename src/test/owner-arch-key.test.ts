import { afterEach, describe, expect, it } from "vitest";
import { readOwnerArchKey, rememberOwnerArchKey } from "@/lib/exam-access";

describe("chave do dono guardada neste navegador", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("guarda e relê a chave de 64 caracteres para o botão sem senha", (): void => {
    const token = "a1".repeat(32);
    rememberOwnerArchKey(token);
    expect(readOwnerArchKey()).toBe(token);
  });

  it("não guarda valor incompleto e continua sem chave quando nada foi aberto", (): void => {
    rememberOwnerArchKey("abc");
    expect(readOwnerArchKey()).toBeNull();
    expect(readOwnerArchKey()).toBeNull();
  });
});
