import { useState } from "react";
import { veneerMaterials } from "@/lib/veneer-materials";
import type { ReactNode } from "react";
import { ArrowUpRight, Layers, FlaskConical, Sparkles } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { controlClass } from "@/lib/control";

const materials = veneerMaterials;

const shades = [
  { code: "BL1", label: "Branco de maior luminosidade", detail: "Na escala Bleach apresentada, é a referência mais clara. Sua escolha precisa considerar rosto, dentes vizinhos e naturalidade." },
  { code: "BL2", label: "Branco luminoso", detail: "Referência Bleach um passo abaixo de BL1. A translucidez e a caracterização ajudam a evitar um aspecto excessivamente opaco." },
  { code: "BL3", label: "Luminosidade intermediária", detail: "Referência Bleach menos clara que BL1 e BL2. A escolha final depende do conjunto do sorriso, não apenas de uma amostra." },
  { code: "BL4", label: "Transição para tons naturais", detail: "A menos clara entre as quatro referências Bleach exibidas. Não representa uma cor universal: cada sistema tem sua própria escala." },
  { code: "A1", label: "Família A · tom natural claro", detail: "Uma referência da família A nas escalas A–D. Não é um nível da escala Bleach; matiz, luminosidade e saturação são analisados separadamente." },
  { code: "B1", label: "Família B · tom natural claro", detail: "Uma referência clara da família B nas escalas A–D. O mesmo código pode parecer diferente conforme material, espessura e iluminação." },
];

export function VeneerTechnique(): ReactNode {
  const [shadeIndex, setShadeIndex] = useState(1);
  const selected = shades[shadeIndex];
  return (
    <div className="mx-auto max-w-7xl px-6 py-24 md:py-28">
      <div className="mb-12 grid gap-6 md:grid-cols-2 md:items-end">
        <div>
          <p className="mb-4 text-xs tracking-[0.25em] text-primary uppercase">O detalhe faz o sorriso</p>
          <h2 className="font-display text-4xl leading-tight md:text-6xl">A beleza tem uma <em className="text-gold">ciência.</em></h2>
        </div>
        <p className="max-w-xl leading-relaxed text-muted-foreground">Não é apenas deixar os dentes mais brancos. É encontrar a combinação de material, forma e luz que valoriza a sua expressão.</p>
      </div>
      <Tabs defaultValue="materiais">
        <TabsList className="mb-10 grid h-auto w-full grid-cols-3 rounded-lg bg-background/60 p-1 md:w-fit">
          <TabsTrigger value="materiais" className="gap-2 px-3 py-3"><Layers size={16} />Materiais</TabsTrigger>
          <TabsTrigger value="cores" className="gap-2 px-3 py-3"><Sparkles size={16} />Cores</TabsTrigger>
          <TabsTrigger value="adesao" className="gap-2 px-3 py-3"><FlaskConical size={16} />Adesão</TabsTrigger>
        </TabsList>
        <TabsContent value="materiais">
          <div className="grid gap-x-12 md:grid-cols-2">
            {materials.map((material, index) => (
              <article key={material.name} className="border-t border-primary/30 py-7">
                <p className="mb-3 text-xs tracking-[0.18em] text-primary uppercase">0{index + 1} · {material.label}</p>
                <h3 className="font-display text-3xl">{material.name}</h3>
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{material.detail}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">“Lente de contato dental” descreve um laminado fino, não um material diferente. O Dr. Bruno trabalha com todas essas opções; a avaliação define qual material é adequado para o seu caso.</p>
        </TabsContent>
        <TabsContent value="cores">
          <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
            <div className="shade-workbench bevel-inset rounded-lg border border-primary/35 px-4 py-10 md:px-8">
              <div role="group" aria-label="Referências de cor dental" className="grid grid-cols-6 gap-2 md:gap-4">
                {shades.map((shade, index) => (
                  <Button key={shade.code} variant="ghost" aria-pressed={shadeIndex === index} aria-label={`Cor ${shade.code}`} onClick={() => { setShadeIndex(index); }} className="shade-sample flex h-auto flex-col gap-6 rounded-lg px-1 py-4" data-shade={shade.code}>
                    <span className="shade-tooth" aria-hidden="true" />
                    <span className="text-xs font-semibold">{shade.code}</span>
                  </Button>
                ))}
              </div>
              <p className="mt-7 text-center text-xs leading-relaxed text-muted-foreground">Representação digital aproximada. Tela e iluminação alteram as cores; a escolha é presencial, com escala física.</p>
            </div>
            <div aria-live="polite">
              <p className="text-xs tracking-[0.2em] text-primary uppercase">Escala de cor · {selected?.code}</p>
              <h3 className="mt-4 font-display text-3xl md:text-4xl">{selected?.label}</h3>
              <p className="mt-5 leading-relaxed text-muted-foreground">{selected?.detail}</p>
              <p className="mt-5 text-sm leading-relaxed text-muted-foreground">BL1 e BL2 são referências de cor, não tipos de faceta. O resultado também depende da cor do dente por baixo, da espessura, da translucidez e do cimento.</p>
            </div>
          </div>
        </TabsContent>
        <TabsContent value="adesao">
          <div className="grid gap-8 md:grid-cols-3">
            {[
              ["01", "Material", "Resina composta contém matriz polimérica e partículas de carga. As vitrocerâmicas combinam fase vítrea e cristais; a zircônia é policristalina. Essa estrutura orienta a escolha e o tratamento da superfície."],
              ["02", "União", "Cerâmicas vítreas e zircônia não recebem o mesmo preparo. Silano, primers e sistemas adesivos são selecionados conforme o material e as instruções do fabricante, sempre em ambiente clínico."],
              ["03", "Luz e acabamento", "O cimento resinoso, sua polimerização, a espessura da faceta e o acabamento influenciam a união e o efeito óptico. O planejamento considera também esmalte, gengiva e função da mordida."],
            ].map(([number, title, text]) => (
              <article key={number} className="border-t border-primary/30 pt-6"><p className="font-display text-4xl text-gold">{number}</p><h3 className="mt-4 font-display text-3xl">{title}</h3><p className="mt-4 text-sm leading-relaxed text-muted-foreground">{text}</p></article>
            ))}
          </div>
        </TabsContent>
      </Tabs>
      <div className="mt-10 grid gap-6 border-t border-primary/25 pt-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">Seu sorriso não precisa parecer com o de outra pessoa. Precisa fazer sentido para você. A avaliação reúne seus desejos e o que é clinicamente adequado.</p>
        <Button asChild className={`bevel-button bevel-gold ${controlClass}`}><Link to="/avaliacao">Planejar meu sorriso <ArrowUpRight size={16} /></Link></Button>
      </div>
      <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
        <a href="https://www.mouthhealthy.org/all-topics-a-z/veneers" target="_blank" rel="noreferrer" className="underline underline-offset-4">Referência: ADA · facetas</a>
        <a href="https://www.ivoclar.com/en_us/products/digital-processes/ips-e.max-cad" target="_blank" rel="noreferrer" className="underline underline-offset-4">Referência: Ivoclar · materiais e cores</a>
      </div>
    </div>
  );
}