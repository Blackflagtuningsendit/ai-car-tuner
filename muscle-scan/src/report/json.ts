export interface PublicCode {
  code: string;
  status: "stored" | "pending" | "permanent";
  severity: string;
  description: string;
  src: string;
  freeze: { rpm: number | null; load: number | null; coolantF: number | null } | null;
}

export interface PublicModule {
  name: string;
  address: string;
  id: string | null;
  codes: PublicCode[];
}

export interface PublicReport {
  readOnly: true;
  adapter: string;
  protocol: string;
  vin: string;
  modules: PublicModule[];
}

export function redactVin(vin: string): string {
  if (!vin || vin.length < 8) return "redacted";
  return vin.slice(0, 3) + "**********" + vin.slice(-4);
}

export function publicReport(input: {
  adapter: string;
  protocol: string;
  vin: string;
  modules: PublicModule[];
}): PublicReport {
  return {
    readOnly: true,
    adapter: input.adapter,
    protocol: input.protocol,
    vin: redactVin(input.vin),
    modules: input.modules
  };
}
