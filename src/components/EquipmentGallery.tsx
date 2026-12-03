import { useState } from "react";
import type { ReactNode } from "react";
import { Plus, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import scanner from "@/assets/bench-scanner.jpg.asset.json";
import planning from "@/assets/bench-planning.jpg.asset.json";
import printer from "@/assets/bench-printer.jpg.asset.json";
import microscope from "@/assets/bench-microscope.jpg.asset.json";
import piezo from "@/assets/bench-piezo.jpg.asset.json";
import laser from "@/assets/bench-laser.jpg.asset.json";

const equipment = [
  { name: "Escaneamento intraoral 3D", text: "Scanner óptico que registra dentes e gengivas em três dimensões, sem moldeiras, para apoiar o planejamento das facetas.", image: scanner.url },
  { name: "Planejamento digital do sorriso", text: "Software que combina fotografias e modelos digitais para estudar proporções, alinhamento e a proposta estética do sorriso.", image: planning.url },
  { name: "Impressão 3D & fresagem CAD/CAM", text: "Impressoras 3D produzem modelos e protótipos. Sistemas CAD/CAM auxiliam o desenho e a fresagem de restaurações, conforme o material indicado.", image: printer.url },
  { name: "Microscopia operatória", text: "Microscópio com iluminação e ampliação para observar detalhes dos dentes e apoiar procedimentos delicados e conservadores.", image: microscope.url },
  { name: "Extração atraumática piezoelétrica", text: "Aparelho ultrassônico com pontas específicas para procedimentos cirúrgicos de precisão, conforme avaliação e indicação clínica.", image: piezo.url },
  { name: "Laser de alta potência", text: "Equipamento com ponteira de fibra para procedimentos em tecidos gengivais, de acordo com a avaliação e o protocolo clínico.", image: laser.url },
];

export function EquipmentGallery(): ReactNode {
  const [selected, setSelected] = useState<number | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <div>
      <div className="bevel-inset grid gap-px overflow-hidden rounded-2xl border border-primary/40 bg-primary/25 sm:grid-cols-2 lg:grid-cols-3">
        {equipment.map((item, index) => {
          const expanded = selected === index || hovered === index;
          return (
            <div
              key={item.name}
              className="bg-background"
              onMouseEnter={() => { setHovered(index); }}
              onMouseLeave={() => { setHovered(null); }}
            >
              <Button
                variant="ghost"
                aria-expanded={expanded}
                aria-controls={`equipment-${index}`}
                onFocus={() => { setHovered(index); }}
                onBlur={() => { setHovered(null); }}
                onClick={() => { setSelected(selected === index ? null : index); }}
                className="flex h-auto min-h-28 w-full justify-between rounded-none px-6 py-6 whitespace-normal text-left hover:bg-secondary"
              >
                <span className="font-display text-2xl">{item.name}</span>
                <span className="bevel-button ml-4 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-primary">
                  {expanded ? <Minus size={17} /> : <Plus size={17} />}
                </span>
              </Button>
              <div id={`equipment-${index}`} className="equipment-detail" data-expanded={expanded}>
                <div className="overflow-hidden">
                  <img src={item.image} alt={item.name} loading="lazy" className="aspect-square w-full object-cover grayscale-[20%]" />
                  <p className="px-6 py-6 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Equipamentos instalados na bancada e no mobiliário do consultório. Imagens ilustrativas. A indicação dos equipamentos depende da avaliação clínica.</p>
    </div>
  );
}
