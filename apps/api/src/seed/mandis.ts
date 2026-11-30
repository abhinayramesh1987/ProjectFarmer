const header =
  "market,district,state,latitude,longitude,crop,unit,min,modal,max,quotedOn";

/** Maharashtra onion and tomato quotes. Nashik APMC also has an older, lower onion quote. */
export function maharashtraMandiCsv(quotedOn: string, previousOn: string): string {
  const rows = [
    `Nashik APMC,Nashik,Maharashtra,20.0100,73.7900,onion,kg,22,28,34,${previousOn}`,
    `Nashik APMC,Nashik,Maharashtra,20.0100,73.7900,onion,kg,30,36,42,${quotedOn}`,
    `Pimpalgaon,Nashik,Maharashtra,20.2670,73.7900,onion,kg,28,33,40,${quotedOn}`,
    `Lasalgaon,Nashik,Maharashtra,20.0000,74.2490,onion,kg,34,40,48,${quotedOn}`,
    `Pune Market Yard,Pune,Maharashtra,18.5204,73.8567,onion,kg,24,30,36,${quotedOn}`,
    `Vashi,Mumbai,Maharashtra,19.0760,72.8777,onion,kg,22,28,34,${quotedOn}`,
    `Solapur,Solapur,Maharashtra,17.6599,75.9064,onion,kg,20,26,32,${quotedOn}`,
    `Nashik APMC,Nashik,Maharashtra,20.0100,73.7900,tomato,kg,18,24,30,${quotedOn}`,
    `Pimpalgaon,Nashik,Maharashtra,20.2670,73.7900,tomato,kg,16,22,28,${quotedOn}`,
    `Lasalgaon,Nashik,Maharashtra,20.0000,74.2490,tomato,kg,20,26,32,${quotedOn}`,
    `Pune Market Yard,Pune,Maharashtra,18.5204,73.8567,tomato,kg,14,20,26,${quotedOn}`,
  ];
  return [header, ...rows].join("\n");
}
