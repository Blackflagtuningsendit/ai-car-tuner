# Unlocking

These notes are for research only and do not describe a service we perform. See [unlock-yourself.html](unlock-yourself.html) for the customer unlock steps (tune steps are not included). You unlock your own controller; Black Flag Tuning does not perform unlocks. Disclaimer: Black Flag Tuning is not responsible for any damage or issues resulting from the unlock, including a dead module, a no-start, a failed inspection, a warranty denial, or engine damage.

Black Flag Tuning writes the calibration for the tool you already own. You unlock the controller yourself, in your own tool; Black Flag Tuning does not perform unlocks. If you use any information below, it is for research and you proceed at your own risk. An incorrect unlock or an incorrect file can damage a controller or an engine.

The browser desk does not flash. This shop does not open a module, run a security unlock, compute a key, patch a checksum, or drive a harness. Nothing below is a procedure from us. The family tables are labels. The steps, if you take them, live in your own tool.

## What we do

If you have the tool, we write the calibration for that tool. Street file or Send It, made for the editor that controller actually takes. We send the file. You write it in your software.

If you do not have the tool, we do not write the tune, and we do not unlock the box for you.

## How an unlock actually sits

You already own the tool. You follow that vendor's own process: credits, a map license, or a bench service they sell. That transaction is yours.

HP Tuners and EFI Live cover most American trucks. SCT, EZ Lynk, and DiabloSport cover parts of the same market. HP Tuners holds patents there and enforces them. COBB and EcuTek hold Subaru, Mazda, and Nissan. Hondata and KTuner hold Honda. MHD and Bootmod3 hold the German turbo cars. Their patents are narrower than HP Tuners and still real. We do not clone those tools. We write a file for the one you have, including on the families they price out.

If the tool will not take a file until a security unlock or a bench service is finished, you do that step. We do not quote it, pull the module, or run it.

You keep a stock file before anything changes. Then you tell us the vehicle and the tool. We write the tune for that tool. You write it back. Keys, immobilizers, SKIM, PATS, NATS, and VW component protection stay a locksmith or dealer job.

## Tool matrix

Each name links to that vendor's own site. This information is for research, and you use these tools at your own risk. Black Flag Tuning does not operate them.

| Job | Tool |
|---|---|
| Learn the stack, VAG | [VW_Flash](https://github.com/bri3d/VW_Flash) (free) |
| General bench, broad coverage | [PCMFlash](https://en.pcmflash.ru/), [BitBox](https://bitsoftware.com/bitbox) |
| Truck coverage | [Autotuner](https://www.autotuner.com/), [Flex](https://www.magicmotorsport.com/en/), [CMD](https://www.flashtec.ch/) |
| Checksum correction | [WinOLS](https://www.evc.de/en/product/ols/) (definitions), or whatever your tool already integrates |
| Map editing after unlock | [WinOLS](https://www.evc.de/en/product/ols/), [ECM Titanium](https://www.alientech-tools.com/en/ecm-titanium/), [TunerPro](https://www.tunerpro.net/) |
| Raw bus work | [python-can](https://github.com/hardbyte/python-can), [can-utils](https://github.com/linux-can/can-utils), [SavvyCAN](https://www.savvycan.com/) |

## American trucks

Research. The hard market: the most locked, the most litigated, and the least bench-readable. GM Gen V, Ford MG1, Dodge GPEC2 and GPEC3, Cummins CM2350 and CM2450, Duramax L5P and L5D, and Power Stroke 6.7 are password-protected bootloaders with anti-tuning flags.

One fact dominates the rest. Virtual read is mandatory on most of these families. You often cannot pull a full image off the controller. You identify the calibration, match a stock file, and write in your tool. The stock library is the real product. Only the oldest GM and Ford families give a real read, and the Ford read is partial. Everything else is identify, then fetch.

| Family | MCU | Entry | Lock | Read |
|---|---|---|---|---|
| GM E38/E67 (LS2/LS3/LS7) | MPC563/564 | BDM Nexus | seed/key + segment password | bench, works |
| GM E92/E90 (Gen V LT) | NXP MPC57xx | boot pin | password, tamper bit | virtual only |
| Ford Spanish Oak | ST/MPC | FEPS 18V | password | bench, partial |
| Ford Copperhead (5.0) | TC1766 | FEPS 18V + GPT | password | bench, partial |
| Ford MG1CS (2018+) | TC3xx | GPT | server unlock | virtual only |
| Dodge NGC4/GPEC2/GPEC2A | MPC5xxx | boot pin | SKIM + password | virtual only |
| Dodge GPEC3 (2021+) | — | boot pin | server unlock | virtual only |
| Cummins CM2350/CM2450 | TC17xx | bench harness | tuning protection + Cummins server | virtual only |
| Duramax L5P/L5D | TC17xx | bench | Bosch password | virtual only |
| Powerstroke 6.7 | TC17xx | bench | Bosch password | virtual only |

What the tool has to drive, and what we will not:

- Ford FEPS. Spanish Oak and Copperhead need the tool's programming voltage on the FEPS line, in that tool's order. The order is not printed here. The wrong order fails the session or drops it mid-transfer.
- GM E38/E67. Nexus debug on the MPC5xx is the one American path that can yield a genuine original, including the shadow region, without a library. The adapter and the read belong to the tool.
- GPT boot. Ford Copperhead, MG1, Cummins, and the Bosch diesels use a pin, a power order, and a bootloader handshake. The sequence is different per family and belongs in the tool's pack, not in a shop note.
- Dodge boot pin. Same shape, different pin. Still the tool's sequence.
- A voltage gate belongs on all of it. We do not build that state machine.

Identification worth storing, because that is how a library grows: the VIN, the calibration ID, the OS part number, and the GM end-model or Ford strategy read. Three honest sources for a stock file: an OEM file you obtained legitimately, a file the owner supplies that waits on a hash check and a review, and a crowd submission that needs a verification vote. An unverified file never gets written. Where the tool can take a partial read, that partial is the check.

Seed and key, as a classification only. Not a calculation. We do not ship an algorithm, and we do not collect seeds to stand in for a vendor server.

- GM E38/E67. Short seed. Discussed for years. Still the tool's routine.
- GM E92/E90. Longer seed, mixed with a secret. Server unlock, or the tool.
- Ford. The flash seed is not PATS. PATS is the immobilizer relearn.
- Dodge GPEC. Seed and key, plus SKIM. A flash can set an immobilizer fault. Preserve the SKIM state or plan the relearn. The relearn is not our job.
- Cummins, Duramax, Power Stroke. Server round-trip. No local algorithm in this shop.

Checksums, the CVN a dealer reads, and the anti-tuning flag are the whole problem on these families, and they stay inside the tool.

- Regions and secrets are versioned apart from the flash sequence.
- A secret-mixed checksum cannot be recomputed without the secret. The tool carries the original's values forward and only touches regions it has a handler for.
- The CVN is recomputed after that, in the tool, and written to the CVN block by the tool.
- GM Gen V and Ford MG1 do not treat the anti-tuning flag the same way. The tool's family policy decides. We do not clear or set it.
- If a region you changed has no handler, do not write.

The transmission controller is handled separately. GM T43, T87, and T93, Ford 6R and 10R, Dodge 8HP, and the Allison behind a Cummins each have their own seed and their own risk of permanent controller damage. Never combine the engine and the transmission in one job. SKIM and PATS are adjacent to the flash. Warn every time. Record that the immobilizer was not touched.

After a write, the truck will want a relearn. You do it in your tool, or at the dealer, at your own risk.

- GM: crank relearn, throttle body relearn, transmission adaptive reset
- Ford: KAM reset, misfire monitor neutral profile correction
- Dodge: adaptive memory clear. A SKIM relearn stays a locksmith or dealer job
- Cummins, Duramax, Power Stroke: fuel-system prime, DPF regen request, injector trim verify

## Sport compacts

Research. Sport compact tuning is a separate service from American truck tuning. These controllers are comparatively open, bench-readable, and community-documented. Read is the default, not a fallback. The library is recovery, not the way you source an original. The hard part moves from "where do I get a stock file" to driving a bench harness safely, and that harness is the tool's, not ours.

COBB and EcuTek hold Subaru, Mazda, and Nissan. Hondata and KTuner hold Honda. MHD and Bootmod3 hold the German turbo cars. You will not beat them on their own platforms. The opening is breadth, harness quality in the tool you bought, and the families they ignore.

| Family | MCU | Entry | Lock | Read |
|---|---|---|---|---|
| Subaru EJ (02–14 WRX/STI, Legacy GT, FXT) | Denso 16/32-bit | K-line, then CAN 08+ | seed/key, known | OBD full read on most, BDM on locked |
| Subaru FA20DIT/FA24 (15+ WRX, 13+ 86/BRZ) | Denso/Hitachi | bench boot pin | locked bootloader | bench only |
| Mitsubishi 4G63 (Evo VIII/IX) | Mitsubishi | K-line | seed/key | OBD full read |
| Mitsubishi 4B11T (Evo X) | M32R | boot pin, CAN | locked | bench only |
| Honda K20/K24 (02–15 Si, RSX, S2K) | Keihin | K-line | seed/key, trivial | OBD full read |
| Honda L15B7/K20C (16+ Si, CTR, Accord 2.0T) | Keihin | bench boot | locked | bench only |
| VW/Audi EA113/EA888 (GTI, GLI, R, A3, TT) | Bosch ME7.5/ME9/MED17 | bench boot mode | boot + SFD on MQB | bench only |
| Ford Focus ST/RS, Fiesta ST | Bosch MED17/MG1 | boot pin | locked | bench only |
| Mazdaspeed 3/6 (MZR 2.3T) | Bosch/Denso | bench | locked | bench only |
| Nissan VQ35/VQ37 (350Z/370Z, G35/37) | Hitachi | CAN | seed/key | OBD read |
| Cobalt SS LNF, SRT-4 | Bosch E69/NGC | boot | locked | bench only |

Two sub-markets. The OBD-readable ones are old Subaru EJ, Evo VIII and IX, Honda K-series, and Nissan VQ. That is the first line. It needs no harness from us. The bench-only locked cars, mostly 2013 and newer, are the second line. They need the tool's harness. This shop's choice is the first line for a file we write, and the second line only after you have already unlocked it yourself.

What inverts from the American notes:

- Every job that can read, reads first and archives two copies. The library matters when a bench-only family gives a partial read or none.
- On the open families the seed and key are the tool's local routine. A server unlock is the exception, mostly newer Bosch. We still do not ship the algorithm.
- Checksums on these families are widely documented, and a few have public reference code. They still belong in the tool, versioned apart from the sequence. We do not implement them here.
- Bosch MED17 and some Denso units count each write. The tool preserves the counter or increments it on purpose. A rollback restores it. We do not touch the counter.
- Newer VW and Audi modules refuse coding until an online SFD unlock. That has to be known before you start, not halfway through an erase. The token is the tool vendor's. We do not request it or cache it. If it is not in hand, the job waits.

What the tool is driving:

- K-line on the early cars is slow, half-duplex, and timing-sensitive. A large read takes minutes. The tool has to show progress and be able to resume. Do not assume CAN timing.
- A locked car uses a boot pin and a bootloader transfer that is not a normal diagnostic session. Denso, Mitsubishi M32R, Bosch, and Keihin each frame it differently. The timing lives in the tool. Pinouts are not printed here.
- MQB SFD is a pre-job gate. If the token expires, stop before erase.

Immobilizers and the modules next door:

- Honda. The immobilizer is usually separate from the ECU. A swap needs key registration or the car will not start. Warn on every swap. We do not register keys.
- Nissan NATS. Same shape, and a 370Z also involves the body module. We do not program it.
- VW MQB. Component protection ties modules to the VIN. A used ECU that needs the dealer online session is the loudest support problem in that world. We do not turn component protection off.
- DSG and any other transmission controller. Transmission tuning is a separate job from engine tuning and carries its own risk of permanent controller damage. Never combine it with the engine job.

After a write, you do the relearn in your tool or at the dealer, at your own risk.

- Subaru: idle relearn, TGV and AVCS check, knock learn reset
- Honda: idle learn, crank pattern learn, immobilizer verify
- VW and Audi: throttle adaptation, DSG basic settings, component-protection verify
- Nissan: idle air volume learn, NATS verify

## Legal

In the US, right-to-repair and Magnuson-Moss mean unlocking your own ECU is clean. The gray area is redistributing vendor definitions, and warranty denial. In the EU, the 2019 motor vehicle block exemption covers access to repair info. Nobody is getting prosecuted for flashing their own car or truck.

That does not make a bad file safe. Research or not, the unlock and the write are at your own risk. We write the calibration for the customer's tool. Black Flag Tuning does not perform the unlock.
