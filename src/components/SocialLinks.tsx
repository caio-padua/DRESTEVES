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
      {socialChannels.map((channel) => (
        <a
          key={channel.name}
          href={channel.href}
          target="_blank"
          rel="noreferrer"
          className="bevel-button group flex h-10 items-center gap-2 rounded-full border-primary/45 bg-card pr-4 pl-1 text-[0.68rem] font-medium tracking-[0.16em] whitespace-nowrap uppercase"
        >
          <span className="bevel-inset flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold text-primary-foreground transition group-hover:scale-105">
            <BrandIcon icon={channel.icon} size={16} />
          </span>
          {channel.name}
        </a>
      ))}
    </div>
  );
}

export function SocialDock(): ReactNode {
  const [open, setOpen] = useState(false);

  return (
    <div className="social-dock fixed right-5 bottom-5 z-50 flex flex-col items-center gap-3 md:right-6 md:bottom-6" data-open={open ? "true" : "false"}>
      {socialChannels.map((channel, index) => (
        <a
          key={channel.name}
          href={channel.href}
          target="_blank"
          rel="noreferrer"
          aria-label={`Falar pelo ${channel.name}`}
          title={channel.name}
          tabIndex={open ? 0 : -1}
          style={{ transitionDelay: open ? `${(socialChannels.length - index) * 50}ms` : "0ms" }}
          className="social-dock-item bevel-button bevel-gold flex h-10 w-10 items-center justify-center rounded-full ring-2 ring-background"
        >
          <BrandIcon icon={channel.icon} size={18} />
        </a>
      ))}
      <button
        type="button"
        onClick={() => { setOpen((value) => !value); }}
        aria-expanded={open}
        aria-label={open ? "Fechar contatos" : "Abrir contatos: WhatsApp, Telegram e Instagram"}
        className="bevel-button bevel-gold flex h-12 w-12 items-center justify-center rounded-full ring-4 ring-background"
      >
        {open ? <X size={20} /> : <MessageCircle size={22} />}
      </button>
    </div>
  );
}

export function WhatsAppIcon(): ReactNode {
  return <BrandIcon icon={siWhatsapp} size={18} />;
}
