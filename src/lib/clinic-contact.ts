export const clinicContact = {
  phone: "(11) 96461-9998",
  whatsapp: "https://wa.me/5511964619998",
  address: "Rua Prefeito Carlos Lopes, 703 — Sala 1412",
  locality: "Vila Mogilar, Mogi das Cruzes — SP · CEP 08773-490",
  building: "Helbor Dual Patteo Mogilar",
};

const destination = "Rua Prefeito Carlos Lopes, 703, Vila Mogilar, Mogi das Cruzes, SP, 08773-490";
export const clinicDirections = {
  google: `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`,
  waze: `https://www.waze.com/ul?q=${encodeURIComponent(destination)}&navigate=yes`,
  mapQuery: destination,
};
export const clinicSocial = {
  telegram: "https://t.me/+5511964619998",
  instagram: "https://www.instagram.com/dr.esteves/",
  instagramHandle: "@dr.esteves",
};
