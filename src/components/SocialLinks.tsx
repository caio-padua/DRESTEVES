import { useState } from "react";
import type { ReactNode } from "react";
import { siInstagram, siTelegram, siWhatsapp } from "simple-icons";
import type { SimpleIcon } from "simple-icons";
import { MessageCircle, X } from "lucide-react";
import { clinicContact, clinicSocial } from "@/lib/clinic-contact";

function BrandIcon({ icon, size = 22 }: { icon: SimpleIcon; size?: number }): ReactNode {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
      <path d={icon.path} />
    </svg>
  );
}

export const socialChannels = [
  { name: "WhatsApp", href: clinicContact.whatsapp, icon: siWhatsapp },
  { name: "Telegram", href: clinicSocial.telegram, icon: siTelegram },
  { name: "Instagram", href: clinicSocial.instagram, icon: siInstagram },
];

export function InstagramIcon({ size }: { size?: number }): ReactNode {
  return size === undefined ? <BrandIcon icon={siInstagram} /> : <BrandIcon icon={siInstagram} size={size} />;
}

export function SocialRow(): ReactNode {
  return (
    <div className="flex flex-wrap justify-center gap-4">
      {socialChannels.map((c) => (
        <a
          key={c.name}
          href={c.href}
          target="_blank"
          rel="noreferrer"
          className="group flex items-center gap-3 rounded-full border border-primary/40 bg-card py-2 pr-6 pl-2 text-sm tracking-[0.2em] uppercase shadow-sm transition hover:-translate-y-0.5 hover:border-primary hover:shadow-md"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gold text-primary-foreground transition group-hover:scale-110">
            <BrandIcon icon={c.icon} />
          </span>
          {c.name}
        </a>
      ))}
    </div>
  );
}

export function SocialDock(): ReactNode {
  const [open, setOpen] = useState(false);
  return (
    <div className="social-dock fixed right-6 bottom-6 z-50 flex flex-col items-center gap-3" data-open={open ? "true" : "false"}>
      {socialChannels.map((c, i) => (
        <a
          key={c.name}
          href={c.href}
          target="_blank"
          rel="noreferrer"
          aria-label={`Falar pelo ${c.name}`}
          title={c.name}
          tabIndex={open ? 0 : -1}
          style={{ transitionDelay: open ? `${(socialChannels.length - i) * 50}ms` : "0ms" }}
          className="social-dock-item flex h-12 w-12 items-center justify-center rounded-full bg-gold text-primary-foreground shadow-lg ring-2 ring-card transition hover:scale-110"
        >
          <BrandIcon icon={c.icon} />
        </a>
      ))}
      <button
        type="button"
        onClick={() => { setOpen((v) => !v); }}
        aria-expanded={open}
        aria-label={open ? "Fechar contatos" : "Abrir contatos: WhatsApp, Telegram e Instagram"}
        className="flex h-16 w-16 items-center justify-center rounded-full bg-gold text-primary-foreground shadow-xl ring-4 ring-card transition hover:scale-105"
      >
        {open ? <X size={26} /> : <MessageCircle size={28} />}
      </button>
    </div>
  );
}

export function WhatsAppIcon(): ReactNode {
  return <BrandIcon icon={siWhatsapp} size={18} />;
}
