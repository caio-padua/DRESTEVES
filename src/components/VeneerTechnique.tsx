import { useState } from "react";
import { veneerMaterials } from "@/lib/veneer-materials";
import type { ReactNode } from "react";
import { ArrowUpRight, Layers, FlaskConical, Sparkles, Star, Shield } from "lucide-react";
import { SmileModel, ToothModel } from "@/components/SmileModel";
import { SmileSimulator } from "@/components/SmileSimulator";
import { GumSimulator } from "@/components/GumSimulator";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { controlClass } from "@/lib/control";
import { smileConditions } from "@/lib/smile-comparison";
import { shadeImage } from "@/lib/shade-images";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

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
  const [section, setSection] = useState("cores");
  const [shadeIndex, setShadeIndex] = useState(1);
  const [conditionIndex, setConditionIndex] = useState(0);
  const [variant, setVariant] = useState<"feminino" | "masculino">("feminino");
  const condition = smileConditions[conditionIndex];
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
      <Tabs value={section} onValueChange={setSection}>
        <TabsList data-active={section} className="technique-tabs-list mb-10 grid h-auto w-full grid-cols-3 rounded-lg bg-background/60 p-1 md:w-fit">
          <TabsTrigger value="cores" className="gap-2 px-3 py-3"><Sparkles size={16} />Cores</TabsTrigger>
          <TabsTrigger value="materiais" className="gap-2 px-3 py-3"><Layers size={16} />Materiais</TabsTrigger>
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
          <div className="mt-10 rounded-lg border border-primary/35 bg-background/50 p-5 md:p-8">
            <p className="flex items-center gap-2 text-xs tracking-[0.2em] text-primary uppercase"><Shield size={14} />Comparativo de resistência</p>
            <h3 className="mt-3 font-display text-3xl">Qual material é mais resistente?</h3>
            <ul className="mt-6 grid gap-5">
              {materials.map((material) => (
                <li key={material.name} className="grid gap-2 md:grid-cols-[13rem_minmax(0,1fr)_7rem] md:items-center md:gap-5">
                  <p className="font-display text-xl">{material.name}</p>
                  <div>
                    <div className="h-3 overflow-hidden rounded-full bg-muted" role="meter" aria-label={`Resistência de ${material.name}`} aria-valuemin={0} aria-valuemax={10} aria-valuenow={material.resistance}>
                      <div className="h-full rounded-full bg-gold" style={{ width: `${material.resistance * 10}%` }} />
                    </div>
                    <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">Estética natural:{" "}
                      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} className={n <= Math.round(material.aesthetics / 2) ? "fill-primary text-primary" : "text-muted-foreground/40"} />)}
                    </p>
                  </div>
                  <p className="text-sm"><strong className="text-gold">{material.resistance}/10</strong> <span className="text-xs text-muted-foreground">{material.strengthMpa}</span></p>
                </li>
              ))}
            </ul>
            <ul className="mt-6 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
              <li>Mais resistente: zircônia, seguida do dissilicato de lítio.</li>
              <li>Mais delicada e mais natural na luz: porcelana feldspática.</li>
              <li>Resina composta: resistência intermediária e a vantagem de poder ser reparada.</li>
              <li>Notas comparativas baseadas em faixas de resistência à flexão descritas na literatura; marcas e protocolos variam.</li>
            </ul>
            <p className="mt-6 border-t border-primary/25 pt-4 text-sm leading-relaxed">Cada caso é um caso. O material ideal para você é definido na avaliação personalizada do Dr. Esteves, considerando mordida, cor do dente, espessura e expectativa estética — nem sempre o mais resistente é o mais indicado.</p>
          </div>
          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-muted-foreground">“Lente de contato dental” descreve um laminado fino, não um material diferente. O Dr. Bruno trabalha com todas essas opções; a avaliação define qual material é adequado para o seu caso.</p>
        </TabsContent>
        <TabsContent value="cores">
          <SmileSimulator shade={selected?.code ?? "BL2"} controls={<>
          <ToggleGroup type="single" value={variant} onValueChange={(value) => { if (value === "feminino" || value === "masculino") { setVariant(value); } }} aria-label="Modelo de sorriso" className="mb-2 w-fit rounded-md border border-primary/25 bg-background/50 p-1">
            <ToggleGroupItem value="feminino" className={`bevel-button ${controlClass} ${variant === "feminino" ? "bevel-gold" : ""}`}>Feminino</ToggleGroupItem>
            <ToggleGroupItem value="masculino" className={`bevel-button ${controlClass} ${variant === "masculino" ? "bevel-gold" : ""}`}>Masculino</ToggleGroupItem>
          </ToggleGroup>
          <p className="mb-1 text-xs font-semibold text-muted-foreground uppercase">Cor do resultado</p>
          <div role="group" aria-label="Referências de cor dental" className="smile-selector-grid shade-selector-grid mb-1">
            {shades.map((shade, index) => (
              <div key={shade.code} className="shade-option" data-shade={shade.code}>
                <span className="shade-tooth-float" aria-hidden="true"><span><img src={shadeImage("shade-crown", shade.code)} alt="" /></span></span>
                <Button variant="ghost" aria-pressed={shadeIndex === index} aria-label={`Cor ${shade.code}`} onClick={() => { setShadeIndex(index); }} className={`shade-sample shade-glass bevel-button ${controlClass} min-w-0 px-1 tracking-normal`} data-shade={shade.code}>
                  <span>{shade.code}</span>
                </Button>
              </div>
            ))}
          </div>
          <p className="mb-1 text-xs font-semibold text-muted-foreground uppercase">Alteração no antes</p>
          <div role="group" aria-label="Alterações do sorriso antes das lentes" className="smile-selector-grid condition-selector-grid mb-2">
            {smileConditions.map((item, index) => <Button key={item.code} variant="ghost" aria-pressed={conditionIndex === index} onClick={() => { setConditionIndex(index); }} className={`bevel-button ${controlClass} min-w-0 px-1 tracking-normal ${conditionIndex === index ? "bevel-gold" : ""}`}>{item.shortLabel}</Button>)}
          </div>
          </>} example={
          <div className="smile-comparison grid gap-4 pt-3 lg:grid-cols-[minmax(0,1fr)_10rem] lg:items-center" data-shade={selected?.code}>
            <div className="glass-table grid min-w-0 grid-cols-2 gap-3 sm:gap-5" aria-live="polite">
              <figure className="min-w-0"><figcaption className="mb-2 border-b border-primary/25 pb-2 text-center text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Antes · {condition?.shortLabel}</figcaption><SmileModel variant={variant} shade={selected?.code ?? "BL2"} condition={condition?.code ?? "stained"} /></figure>
              <figure className="min-w-0"><figcaption className="mb-2 border-b border-primary/25 pb-2 text-center text-xs font-semibold tracking-[0.14em] text-primary uppercase">Depois · {selected?.code}</figcaption><SmileModel variant={variant} shade={selected?.code ?? "BL2"} /></figure>
            </div>
            <figure className="flex flex-col items-center"><ToothModel shade={selected?.code ?? "BL2"} /><figcaption className="mt-2 text-center text-xs text-muted-foreground">Dente {selected?.code} · frente, lateral e verso</figcaption></figure>
          </div>
          } />
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground" aria-live="polite">{condition?.detail}</p>
          <div className="mt-8 grid gap-8 md:grid-cols-2" aria-live="polite">
            <div>
              <p className="text-xs tracking-[0.2em] text-primary uppercase">Escala de cor · {selected?.code}</p>
              <h3 className="mt-3 font-display text-3xl md:text-4xl">{selected?.label}</h3>
              <p className="mt-4 leading-relaxed text-muted-foreground">{selected?.detail}</p>
            </div>
            <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
              <li><strong className="text-foreground">BL1 → BL4:</strong> escala Bleach, do branco mais intenso ao mais suave.</li>
              <li><strong className="text-foreground">A1 e B1:</strong> tons naturais claros; A puxa levemente para o amarelado, B para o neutro.</li>
              <li>BL1 e BL2 são cores, não tipos de faceta.</li>
              <li>Cor do dente por baixo, espessura, translucidez e cimento alteram o resultado.</li>
            </ul>
          </div>
          <p className="mt-6 border-t border-primary/25 pt-4 text-sm leading-relaxed">Antes e depois ilustrativos gerados digitalmente, não fotografias de pacientes nem promessa de resultado. As lentes podem modificar cor e forma em casos indicados, mas não corrigem toda alteração ou substituem ortodontia. A cor e o tratamento ideais são escolhidos na avaliação personalizada do Dr. Esteves — cada caso é um caso.</p>
          <GumSimulator />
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