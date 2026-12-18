export interface GateInput {
  voltage: number;
  ignition: boolean;
  engineRun: boolean;
  confirmed: boolean;
}

export function gate(input: GateInput, need: "scan" | "clear" | "o2" | "routine"): string[] {
  const voltage = Number(input.voltage);
  if (!Number.isFinite(voltage) || voltage < 11.8) {
    const shown = Number.isFinite(voltage) ? voltage.toFixed(1) : "unreadable";
    throw new Error("voltage " + shown + "V — charge before " + need);
  }
  if (!input.ignition) throw new Error("ignition off");
  const warnings: string[] = [];
  if (need === "clear" && !input.engineRun) warnings.push("engine off — clear will not re-run monitors");
  if (need === "clear") warnings.push("clearing resets readiness and fails emissions until monitors rerun");
  if ((need === "clear" || need === "routine" || need === "o2") && !input.confirmed) {
    throw new Error(need + " stays gated until you confirm");
  }
  return warnings;
}
