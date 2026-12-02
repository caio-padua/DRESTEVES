import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Building2, MapPin, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/SocialLinks";
import { clinicContact, clinicDirections } from "@/lib/clinic-contact";

export function ClinicContact(): ReactNode {
  const [mapAvailable, setMapAvailable] = useState(false);

  useEffect(() => {
    const hostname = window.location.hostname;
    setMapAvailable(hostname !== "localhost" && !hostname.includes("-devserver-"));
  }, []);

  const browserKey = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"];
  const trackingId = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"];

  return (
    <div className="mx-auto mt-20 grid max-w-7xl items-center gap-12 px-6 text-left lg:grid-cols-[0.85fr_1.15fr]">
      <div>
        <p className="text-xs tracking-[0.35em] text-primary uppercase">Contato & localização</p>
        <h3 className="mt-4 font-display text-5xl">Como chegar</h3>
        <div className="bevel-inset mt-7 rounded-2xl border border-primary/35 bg-background/45 p-6">
          <div className="flex items-start gap-4">
            <Building2 className="mt-1 shrink-0 text-primary" size={22} />
            <address className="space-y-2 text-base leading-relaxed text-muted-foreground not-italic">
              <p className="font-medium text-foreground">{clinicContact.building}</p>
              <p>{clinicContact.address}</p>
              <p>{clinicContact.locality}</p>
              <p className="pt-2 text-xs tracking-[0.2em] text-primary uppercase">14º andar · Sala 1412</p>
            </address>
          </div>
        </div>
        <Button asChild variant="link" className="mt-6 h-auto px-0 text-lg text-primary hover:text-gold-soft">
          <a href={clinicContact.whatsapp} target="_blank" rel="noreferrer"><WhatsAppIcon />{clinicContact.phone}</a>
        </Button>
        <div className="mt-8 flex flex-wrap gap-4">
          <Button asChild variant="outline" size="lg" className="bevel-button rounded-xl bg-transparent">
            <a href={clinicDirections.google} target="_blank" rel="noreferrer"><MapPin />Google Maps</a>
          </Button>
          <Button asChild variant="outline" size="lg" className="bevel-button rounded-xl bg-transparent">
            <a href={clinicDirections.waze} target="_blank" rel="noreferrer"><Navigation />Waze</a>
          </Button>
        </div>
      </div>
      <div className="bevel-button h-96 overflow-hidden rounded-2xl bg-background">
        {mapAvailable && browserKey !== undefined ? (
          <iframe
            title="Localização da clínica Dr. Bruno Esteves no Google Maps"
            className="h-full w-full border-0"
            loading="lazy"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            src={`https://www.google.com/maps/embed/v1/place?key=${browserKey}&q=${encodeURIComponent(clinicDirections.mapQuery)}&language=pt-BR&region=BR&channel=${trackingId ?? ""}`}
          />
        ) : (
          <a
            href={clinicDirections.google}
            target="_blank"
            rel="noreferrer"
            className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center text-primary"
          >
            <MapPin size={40} />
            <span className="font-display text-2xl">{clinicContact.building}</span>
            <span>Abrir no Google Maps</span>
          </a>
        )}
      </div>
    </div>
  );
}
