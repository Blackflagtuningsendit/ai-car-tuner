/* Brand shopping lists from the original tuner Dream Build mock, expanded by category. */
DATA.partLists = {
  turbokit: [
    { name: "Precision 6266 Gen2", maker: "Precision Turbo", price: 1950, search: "precision 6266" },
    { name: "BorgWarner S366 SX-E", maker: "BorgWarner", price: 1650, search: "borgwarner s366" },
    { name: "Garrett GTX3582R", maker: "Garrett", price: 2100, search: "garrett gtx3582" },
    { name: "Forced Performance Black", maker: "Forced Performance", price: 2400, search: "forced performance black turbo" }
  ],
  blower: [
    { name: "Whipple Stage 2 kit", maker: "Whipple", price: 7200, search: "whipple supercharger kit" },
    { name: "ProCharger P-1SC-1", maker: "ProCharger", price: 6800, search: "procharger p-1sc" },
    { name: "Edelbrock E-Force", maker: "Edelbrock", price: 6500, search: "edelbrock e-force" },
    { name: "Magnuson Heartbeat", maker: "Magnuson", price: 6900, search: "magnuson heartbeat" }
  ],
  "boost-up": [
    { name: "Larger compressor / turbo", maker: "Garrett", price: 1400, search: "turbo upgrade" },
    { name: "Pulley kit", maker: "VMP", price: 450, search: "supercharger pulley kit" },
    { name: "External wastegate", maker: "TiAL", price: 380, search: "tial wastegate" }
  ],
  intercooler: [
    { name: "Front-mount intercooler", maker: "Mishimoto", price: 750, search: "mishimoto intercooler" },
    { name: "Air-to-water cooler", maker: "CSF", price: 1200, search: "csf intercooler" },
    { name: "Heat exchanger", maker: "AMS", price: 900, search: "ams heat exchanger" }
  ],
  headers: [
    { name: "Long-tube headers", maker: "American Racing Headers", price: 900, search: "long tube headers" },
    { name: "Long-tube headers", maker: "Kooks", price: 1100, search: "kooks long tube headers" },
    { name: "Shorty headers", maker: "Hooker", price: 520, search: "hooker shorty headers" },
    { name: "Equal-length headers", maker: "Tomei", price: 1400, search: "tomei equal length headers" }
  ],
  catback: [
    { name: "3\" stainless cat-back", maker: "MagnaFlow", price: 950, search: "magnaflow cat back" },
    { name: "ATAK cat-back", maker: "Borla", price: 1400, search: "borla atak" },
    { name: "Cat-back exhaust", maker: "Corsa", price: 1200, search: "corsa cat back" },
    { name: "Cat-back exhaust", maker: "AWE", price: 1300, search: "awe cat back" }
  ],
  downpipe: [
    { name: "High-flow catted downpipe", maker: "IE", price: 550, search: "catted downpipe" },
    { name: "Catted downpipe", maker: "COBB", price: 650, search: "cobb catted downpipe" },
    { name: "Catted downpipe", maker: "ARM Motorsports", price: 480, search: "arm catted downpipe" }
  ],
  cai: [
    { name: "Cold air intake", maker: "K&N", price: 320, search: "k&n cold air intake" },
    { name: "Cold air intake", maker: "aFe", price: 380, search: "afe cold air intake" },
    { name: "Cold air intake", maker: "Injen", price: 340, search: "injen cold air intake" },
    { name: "Cold air intake", maker: "AEM", price: 300, search: "aem cold air intake" }
  ],
  manifold: [
    { name: "Intake manifold", maker: "Fast", price: 900, search: "fast intake manifold" },
    { name: "Performer RPM Air-Gap", maker: "Edelbrock", price: 420, search: "edelbrock air gap" },
    { name: "Sniper sheet-metal", maker: "Holley", price: 1100, search: "holley sniper intake" }
  ],
  heads: [
    { name: "Ported stock heads", maker: "Local machine shop", price: 1400, search: "ported cylinder heads" },
    { name: "Trick Flow 220", maker: "Trick Flow", price: 2200, search: "trick flow 220" },
    { name: "Performer RPM heads", maker: "Edelbrock", price: 1800, search: "edelbrock performer rpm heads" },
    { name: "AFR 235", maker: "Airflow Research", price: 2600, search: "afr 235 heads" }
  ],
  cam: [
    { name: "Crane street cam", maker: "Crane Cams", price: 520, search: "crane cams street" },
    { name: "Comp Cams HRT Stage 2", maker: "Comp Cams", price: 480, search: "comp cams hrt" },
    { name: "Lunati Voodoo", maker: "Lunati", price: 450, search: "lunati voodoo cam" },
    { name: "Texas Speed cam", maker: "Texas Speed", price: 420, search: "texas speed cam" }
  ],
  springs: [
    { name: "Beehive valve springs", maker: "Comp Cams", price: 280, search: "comp cams beehive springs" },
    { name: "Dual valve springs", maker: "PAC", price: 320, search: "pac valve springs" },
    { name: "Valve spring kit", maker: "Manley", price: 350, search: "manley valve springs" }
  ],
  "fuel-system": [
    { name: "Walbro 450 LPH pump", maker: "Walbro", price: 160, search: "walbro 450" },
    { name: "DW300c pump", maker: "DeatschWerks", price: 190, search: "dw300c" },
    { name: "Fuel rails and lines", maker: "Aeromotive", price: 420, search: "aeromotive fuel rails" },
    { name: "Return-style regulator", maker: "Radium", price: 280, search: "radium fuel pressure regulator" }
  ],
  flexfuel: [
    { name: "ID1050x injectors (set)", maker: "Injector Dynamics", price: 980, search: "injector dynamics 1050x" },
    { name: "ID1300x injectors (set)", maker: "Injector Dynamics", price: 1400, search: "injector dynamics 1300x" },
    { name: "Flex-fuel sensor kit", maker: "Zeitronix", price: 220, search: "flex fuel sensor kit" },
    { name: "Ethanol content sensor", maker: "GM", price: 90, search: "gm flex fuel sensor" }
  ],
  meth: [
    { name: "Methanol injection kit", maker: "AEM", price: 650, search: "aem methanol injection" },
    { name: "Water/meth kit", maker: "Snow Performance", price: 700, search: "snow performance meth" },
    { name: "DevilsOwn Stage 2", maker: "DevilsOwn", price: 580, search: "devilsown methanol" }
  ],
  forged: [
    { name: "Forged pistons", maker: "Manley", price: 850, search: "manley forged pistons" },
    { name: "H-beam rods", maker: "Manley", price: 720, search: "manley h-beam rods" },
    { name: "Forged crankshaft", maker: "Callies", price: 1800, search: "callies crank" },
    { name: "Forged rotating assembly", maker: "Wiseco", price: 2200, search: "wiseco rotating assembly" }
  ],
  tires: [
    { name: "Eagle F1 SuperSport", maker: "Goodyear", price: 320, search: "goodyear eagle f1" },
    { name: "Pilot Sport 4S", maker: "Michelin", price: 340, search: "michelin pilot sport 4s" },
    { name: "NT555RII drag radial", maker: "Nitto", price: 310, search: "nitto nt555rii" },
    { name: "ET Street R", maker: "Mickey Thompson", price: 280, search: "mickey thompson et street" }
  ],
  brakes: [
    { name: "Track pad kit", maker: "Hawk", price: 220, search: "hawk track pads" },
    { name: "DOT 4 fluid + lines", maker: "Motul", price: 180, search: "motul rbf brake fluid" },
    { name: "Big brake kit", maker: "Brembo", price: 2800, search: "brembo big brake kit" },
    { name: "Slotted rotors", maker: "StopTech", price: 450, search: "stoptech slotted rotors" }
  ],
  tune: [
    { name: "MPVI3 interface", maker: "HP Tuners", price: 699, search: "hp tuners mpvi3", url: "https://www.hptuners.com/" },
    { name: "VCM Suite credits", maker: "HP Tuners", price: 150, search: "hp tuners credits", url: "https://www.hptuners.com/" },
    { name: "Accessport", maker: "COBB", price: 650, search: "cobb accessport", url: "https://www.cobbtuning.com/" },
    { name: "FlashScan", maker: "EFI Live", price: 800, search: "efi live flashscan" }
  ],
  "tune-diesel": [
    { name: "AutoAgent 3", maker: "EZ Lynk", price: 700, search: "ez lynk autoagent" },
    { name: "Emissions-intact calibration", maker: "Black Flag Tuning", price: 800, search: "ez lynk emissions intact tune" }
  ],
  catch: [
    { name: "Catch can", maker: "Mishimoto", price: 140, search: "mishimoto catch can" },
    { name: "Catch can", maker: "Radium", price: 220, search: "radium catch can" }
  ],
  plugs: [
    { name: "One-step colder plugs", maker: "NGK", price: 90, search: "ngk colder spark plugs" },
    { name: "Iridium plugs", maker: "Denso", price: 80, search: "denso iridium plugs" }
  ],
  "oil-cooler": [
    { name: "Engine oil cooler", maker: "Mishimoto", price: 450, search: "mishimoto oil cooler" },
    { name: "Setrab oil cooler", maker: "Setrab", price: 380, search: "setrab oil cooler" }
  ],
  "trans-cooler": [
    { name: "Transmission cooler", maker: "Derale", price: 180, search: "derale transmission cooler" },
    { name: "Auxiliary cooler", maker: "Mishimoto", price: 250, search: "mishimoto transmission cooler" }
  ],
  gears: [
    { name: "Ring and pinion", maker: "Motive Gear", price: 350, search: "motive gear ring and pinion" },
    { name: "Ring and pinion", maker: "Yukon", price: 420, search: "yukon ring and pinion" }
  ],
  "lift-pump": [
    { name: "Lift pump", maker: "FASS", price: 650, search: "fass lift pump" },
    { name: "Lift pump", maker: "AirDog", price: 600, search: "airdog lift pump" }
  ],
  "diesel-intake": [
    { name: "Intake horn", maker: "Banks", price: 280, search: "banks diesel intake" },
    { name: "Intake elbow", maker: "BD Diesel", price: 320, search: "bd diesel intake" }
  ],
  "diesel-exhaust": [
    { name: "Cat-back, DPF intact", maker: "MBRP", price: 650, search: "mbrp diesel cat back" },
    { name: "Cat-back exhaust", maker: "MagnaFlow", price: 700, search: "magnaflow diesel exhaust" }
  ]
};

function partSearchKeyword(item, vehicle) {
  const engine = vehicle && DATA.engines[vehicle.engine] ? DATA.engines[vehicle.engine].name : "";
  const base = item.search || item.name;
  return [base, engine, vehicle && vehicle.name ? vehicle.name.replace(/^\d{4}\s+/, "") : ""].filter(Boolean).join(" ");
}

function partUrl(item, vehicle) {
  if (item.url) return item.url;
  return "https://www.summitracing.com/search?keyword=" + encodeURIComponent(partSearchKeyword(item, vehicle));
}

function renderPartList(modId, vehicle) {
  const list = DATA.partLists[modId];
  if (!list || !list.length) {
    const m = modById(modId);
    if (!m) return "";
    return `<a class="part-link" href="https://www.summitracing.com/search?keyword=${encodeURIComponent(m.search || m.name)}" target="_blank" rel="noopener">Search parts</a>`;
  }
  return `<div class="part-list">${list.map((item) =>
    `<a class="part-row" href="${esc(partUrl(item, vehicle))}" target="_blank" rel="noopener">
      <span><b>${esc(item.name)}</b><small>${esc(item.maker)}</small></span>
      <span class="price">${money(item.price)}</span>
    </a>`
  ).join("")}</div>`;
}
