import { Link, useLocation } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { clinicBar, clinicProfiles, profileFrom } from "@/lib/clinic-screens";
import type { ClinicProfile, ClinicScreen } from "@/lib/clinic-screens";

const profileKey = "pax-clinic-profile";

function BarLink({ screen, step }: { screen: ClinicScreen; step: number | null }): ReactNode {
  return (
    <Link to={screen.path} className="pax-key pax-bar-item" title={screen.hint}>
      {step === null ? null : <span className="pax-bar-step" aria-hidden>{step}</span>}
      <span>{screen.label}</span>
    </Link>
  );
}

/**
 * Single sliding bar that joins every clinical screen: a profile switch and the working steps in order, with the chosen screen shown below.
 * @returns Sticky navigation for the clinical area.
 */
export function ClinicBar(): ReactNode {
  const { pathname } = useLocation();
  const track = useRef<HTMLDivElement>(null);
  const [profile, setProfile] = useState<ClinicProfile>("dentista");

  useEffect(() => { setProfile(profileFrom(sessionStorage.getItem(profileKey))); }, []);
  useEffect(() => {
    const active = track.current?.querySelector('[data-status="active"]');
    if (active !== null && active !== undefined) { active.scrollIntoView({ block: "nearest", inline: "center" }); }
  }, [pathname, profile]);

  function choose(next: ClinicProfile): void {
    sessionStorage.setItem(profileKey, next);
    setProfile(next);
  }
  function slide(direction: number): void {
    track.current?.scrollBy({ left: direction * 320, behavior: "smooth" });
  }
  const bar = clinicBar(profile);

  return (
    <nav className="pax-console pax-bar" aria-label="Telas do caso" data-testid="clinic-bar" data-profile={profile}>
      <div className="pax-bar-profiles" role="group" aria-label="Perfil">
        {clinicProfiles.map((item) => (
          <button key={item.id} type="button" className="pax-key pax-mini" aria-pressed={profile === item.id} onClick={() => { choose(item.id); }}>{item.label}</button>
        ))}
      </div>
      <button type="button" className="pax-key pax-mini pax-bar-arrow" aria-label="Deslizar para a esquerda" onClick={() => { slide(-1); }}><ChevronLeft size={16} aria-hidden /></button>
      <div ref={track} className="pax-bar-track">
        {bar.steps.map((screen, index) => <BarLink key={screen.path} screen={screen} step={index + 1} />)}
        <span className="pax-bar-more" aria-hidden>Mais</span>
        {bar.more.map((screen) => <BarLink key={screen.path} screen={screen} step={null} />)}
      </div>
      <button type="button" className="pax-key pax-mini pax-bar-arrow" aria-label="Deslizar para a direita" onClick={() => { slide(1); }}><ChevronRight size={16} aria-hidden /></button>
    </nav>
  );
}
