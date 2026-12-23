// Who owns a satellite, and which flag to show. The two-to-four letter codes are
// CelesTrak's (https://celestrak.org/satcat/sources.php). Each has the name to
// show and its flags, named as in space-desk/flags/. A company gets the flag of the country
// it is run from. The flag of Europe stands for what European countries share.
// No page here: the page, the builder and the tests share it.
const ONE = {
  ALG: "Algeria dz", ANG: "Angola ao", ARGN: "Argentina ar", ARM: "Armenia am", ASRA: "Austria at", AUS: "Australia au", AZER: "Azerbaijan az", BEL: "Belgium be", BELA: "Belarus by", BERM: "Bermuda bm", BGD: "Bangladesh bd",
  BHR: "Bahrain bh", BHUT: "Bhutan bt", BOL: "Bolivia bo", BRAZ: "Brazil br", BUL: "Bulgaria bg", BWA: "Botswana bw", CA: "Canada ca", CHLE: "Chile cl", CIS: "Russia ru", COL: "Colombia co", CRI: "Costa Rica cr", CZCH: "Czechia cz",
  DEN: "Denmark dk", DJI: "Djibouti dj", ECU: "Ecuador ec", EGYP: "Egypt eg", EST: "Estonia ee", ETH: "Ethiopia et", FIN: "Finland fi", FR: "France fr", GER: "Germany de", GHA: "Ghana gh", GREC: "Greece gr", GUAT: "Guatemala gt", HRV: "Croatia hr",
  HUN: "Hungary hu", IND: "India in", INDO: "Indonesia id", IRAN: "Iran ir", IRAQ: "Iraq iq", IRL: "Ireland ie", ISRA: "Israel il", ISRO: "India in", IT: "Italy it", JOR: "Jordan jo", JPN: "Japan jp", KAZ: "Kazakhstan kz", KEN: "Kenya ke", KWT: "Kuwait kw",
  LAOS: "Laos la", LKA: "Sri Lanka lk", LTU: "Lithuania lt", LUXE: "Luxembourg lu", MA: "Morocco ma", MALA: "Malaysia my", MCO: "Monaco mc", MDA: "Moldova md", MEX: "Mexico mx", MMR: "Myanmar mm", MNE: "Montenegro me", MNG: "Mongolia mn", MUS: "Mauritius mu",
  NETH: "Netherlands nl", NIG: "Nigeria ng", NKOR: "North Korea kp", NOR: "Norway no", NPL: "Nepal np", NZ: "New Zealand nz", PAKI: "Pakistan pk", PERU: "Peru pe", POL: "Poland pl", POR: "Portugal pt", PRC: "China cn", PRY: "Paraguay py", QAT: "Qatar qa",
  ROC: "Taiwan tw", ROM: "Romania ro", RP: "Philippines ph", RWA: "Rwanda rw", SAFR: "South Africa za", SAUD: "Saudi Arabia sa", SDN: "Sudan sd", SEN: "Senegal sn", SING: "Singapore sg", SKOR: "South Korea kr", SLB: "Solomon Islands sb", SPN: "Spain es", SVK: "Slovakia sk",
  SVN: "Slovenia si", SWED: "Sweden se", SWTZ: "Switzerland ch", THAI: "Thailand th", TUN: "Tunisia tn", TURK: "Türkiye tr", UAE: "United Arab Emirates ae", UK: "United Kingdom gb", UKR: "Ukraine ua", URY: "Uruguay uy", US: "United States us", VAT: "Vatican City va",
  VENZ: "Venezuela ve", VTNM: "Vietnam vn"
};
export const OWNERS = {
  ...Object.fromEntries(Object.entries(ONE).map(([code, text]) => [code, [text.slice(0, -3), text.slice(-2)]])),
  // Shared by a few countries.
  CHBZ: ["China and Brazil", "cn", "br"], CHTU: ["China and Türkiye", "cn", "tr"], FGER: ["France and Germany", "fr", "de"], FRIT: ["France and Italy", "fr", "it"], GRSA: ["Greece and Saudi Arabia", "gr", "sa"], PRES: ["China and the European Space Agency", "cn", "eu"],
  SGJP: ["Singapore and Japan", "sg", "jp"], STCT: ["Singapore and Taiwan", "sg", "tw"], TMMC: ["Turkmenistan and Monaco", "tm", "mc"], USBZ: ["United States and Brazil", "us", "br"], ISS: ["United States, Russia, Europe, Japan and Canada", "us", "ru", "eu", "jp", "ca"],
  // Shared by many.
  AB: ["Arabsat, owned by the Arab League's members", "arab"], ESA: ["European Space Agency", "eu"], ESRO: ["European Space Agency", "eu"], EUME: ["EUMETSAT, Europe's weather satellite agency", "eu"], EU: ["European Union", "eu"], NATO: ["NATO"],
  // Companies. Inmarsat is Viasat's since 2023, and Intelsat and O3b are SES's.
  ABS: ["Agility Beyond Space, United Arab Emirates", "ae"], AC: ["AsiaSat, Hong Kong", "hk"], EUTE: ["Eutelsat, France", "fr"], GLOB: ["Globalstar, United States", "us"], IM: ["Viasat, United States", "us"], IRID: ["Iridium, United States", "us"], ITSO: ["SES, Luxembourg", "lu"],
  NICO: ["Omnispace, United States", "us"], O3B: ["SES, Luxembourg", "lu"], ORB: ["ORBCOMM, United States", "us"], RASC: ["RascomStar-QAF, Mauritius", "mu"], SES: ["SES, Luxembourg", "lu"],
  TBD: ["Not known yet"], UNK: ["Not known yet"]
};
// Where the catalogue lags behind: Viasat bought KA-SAT in 2021, the EU owns
// Galileo, and Es'hailSat is Qatar's.
const RATHER = [[/KA-SAT/, "IM"], [/GALILEO/, "EU"], [/^ES'HAIL/, "QAT"]];

export function ownerOf(name, code) {
  const [called, ...flags] = OWNERS[RATHER.find(([is]) => is.test(name))?.[1] ?? code] ?? OWNERS.UNK;
  return { name: called, flags };
}
export const flagUrl = (flag) => `/space-desk/flags/${flag}.webp`;
export const FLAG_SIZE = [20, 15];
