# muscle-scan

Read-only SAE J1979 scan for a genuine STN2120 adapter.

Target hardware is a vLinker FS or OBDLink EX on USB, or an OBDLink MX+ on Bluetooth. Those boards use an STN2120, which does native ISO-TP, 29-bit GMLAN, and J1850. The probe looks at `ATI` and `STI`. An STN answer runs full mode. An ELM327 answer runs degraded mode: the app frames ISO-TP itself, and 29-bit and J1850 stay off. The UI says which mode it is in. An HC-05 "mini ELM327" (the clones that answer `ELM327 v1.5`) is rejected at probe.

Module names come from Mode 09. The scanner does not send a diagnostic session, a security request, or a download.

```
npm install
npm test
npm run dev -- scan --sim stn
npm run dev -- serve
```

`serve` listens on `0.0.0.0` and `$PORT` (default 8766) and opens `ui/index.html`.
