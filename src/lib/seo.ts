import { clinicContact, clinicSocial } from "@/lib/clinic-contact";

export const publicOrigin = "https://drbrunoesteves.com.br";

export function canonicalURL(path: string): string {
  return new URL(path, `${publicOrigin}/`).href;
}

// Dentist is already a subtype of LocalBusiness. Keep unverified claims out.
export const dentistStructuredData = {
  "@context": "https://schema.org",
  "@type": "Dentist",
  "@id": `${publicOrigin}/#dentist`,
  name: "Dr. Bruno Esteves",
  url: `${publicOrigin}/`,
  telephone: "+55-11-96461-9998",
  address: {
    "@type": "PostalAddress",
    streetAddress: clinicContact.address,
    addressLocality: "Mogi das Cruzes",
    addressRegion: "SP",
    postalCode: "08773-490",
    addressCountry: "BR",
  },
  sameAs: [clinicSocial.instagram, clinicSocial.telegram, clinicContact.whatsapp],
};