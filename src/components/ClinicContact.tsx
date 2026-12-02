import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { MapPin, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { clinicContact, clinicDirections } from "@/lib/clinic-contact";

export function WhatsAppIcon(): ReactNode {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M20.5 11.6a8.5 8.5 0 0 1-12.6 7.5L3 20.5l1.4-4.8a8.5 8.5 0 1 1 16.1-4.1Z" />
      <path d="m8.1 7.4 1.4 2.5-.9 1.1a9.3 9.3 0 0 0 3.5 3.5l1.1-.9 2.5 1.4c-.2 1.4-1.2 2-2.5 1.7-3.6-.7-6.7-3.8-7.4-7.4-.3-1.3.3-2.3 1.7-2.5Z" />
    </svg>
  );
}

export function FloatingWhatsApp(): ReactNode {
  return (
    <Button asChild variant="outline" size="icon" className="fixed right-6 bottom-6 z-50 h-14 w-14 rounded-full border-primary bg-background text-primary shadow-lg" >
      <a href={clinicContact.whatsapp} target="_blank" rel="noreferrer" aria-label="Conversar pelo WhatsApp" title="Conversar pelo WhatsApp">
        <WhatsAppIcon />
      </a>
    </Button>
  );
}

export function ClinicContact(): ReactNode {
  const [mapAvailable, setMapAvailable] = useState(false);
  useEffect(() => {
    const hostname = window.location.hostname;
    setMapAvailable(hostname !== "localhost" && !hostname.includes("-devserver-"));
  }, []);
  const browserKey = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY"];
  const trackingId = import.meta.env["VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID"];
  return (
    <div className="mx-auto mt-16 grid max-w-7xl gap-12 px-6 text-left lg:grid-cols-2">
      <div>
        <p className="text-xs text-primary uppercase">Contato & localização</p>
        <h3 className="mt-4 font-display text-4xl">Como chegar</h3>
        <address className="mt-6 space-y-2 text-base text-muted-foreground not-italic">
          <p className="text-foreground">{clinicContact.building}</p>
          <p>{clinicContact.address}</p>
          <p>{clinicContact.locality}</p>
        </address>
        <Button asChild variant="link" className="mt-6 h-auto px-0 text-lg text-primary">
          <a href={clinicContact.whatsapp} target="_blank" rel="noreferrer"><WhatsAppIcon />{clinicContact.phone}</a>
        </Button>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild variant="outline" size="lg"><a href={clinicDirections.google} target="_blank" rel="noreferrer"><MapPin />Google Maps</a></Button>
          <Button asChild variant="outline" size="lg"><a href={clinicDirections.waze} target="_blank" rel="noreferrer"><Navigation />Waze</a></Button>
        </div>
      </div>
      <div className="h-96 overflow-hidden border border-border bg-card">
        {mapAvailable && browserKey !== undefined ? (
          <iframe title="Localização da clínica Dr. Bruno Esteves no Google Maps" className="h-full w-full border-0" loading="lazy" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" src={`https://www.google.com/maps/embed/v1/place?key=${browserKey}&q=${encodeURIComponent(clinicDirections.mapQuery)}&language=pt-BR&region=BR&channel=${trackingId ?? ""}`} />
        ) : (
          <a href={clinicDirections.google} target="_blank" rel="noreferrer" className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center text-primary"><MapPin size={40} /><span className="font-display text-2xl">{clinicContact.building}</span><span>Abrir no Google Maps</span></a>
        )}
      </div>
    </div>
  );
}