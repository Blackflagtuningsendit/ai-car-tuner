import SwiftUI

struct SportCompactView: View {
    private let marketTools: [(name: String, url: String)] = [
        ("COBB", "https://www.cobbtuning.com/"),
        ("EcuTek", "https://www.ecutek.com/"),
        ("Hondata", "https://www.hondata.com/"),
        ("KTuner", "https://www.ktuner.com/"),
        ("UpRev", "https://www.uprev.com/"),
        ("Unitronic", "https://www.getunitronic.com/"),
        ("MHD", "https://www.mhdtuning.com/"),
        ("Bootmod3", "https://www.bootmod3.com/")
    ]

    private let lines: [(title: String, detail: String)] = [
        (
            "OBD line",
            "Subaru EJ, Evo VIII/IX, Honda K20/K24, and Nissan VQ. They unlock and read it in their tool and archive two copies. The library is only recovery. We write the tune for that tool. Black Flag Tuning does not perform that unlock."
        ),
        (
            "Bench line",
            "FA20 and FA24, Evo X, 2016+ Honda, EA888, Focus and Fiesta ST, Mazdaspeed, Cobalt SS, and SRT-4. They unlock it themselves. We do not open the module. MQB needs their tool's online SFD token before the job starts. We do not fetch it. A used VW ECU with component protection is a dealer job."
        )
    ]

    private let families: [(family: String, mcu: String, entry: String, lock: String, read: String, line: String)] = [
        ("Subaru EJ (02–14 WRX/STI, Legacy GT, FXT)", "Denso 16/32-bit", "K-line, then CAN 08+", "seed/key, known", "OBD full read on most, BDM on locked", "OBD line"),
        ("Subaru FA20DIT/FA24 (15+ WRX, 13+ 86/BRZ)", "Denso/Hitachi", "bench boot pin", "locked bootloader", "bench only", "Bench line"),
        ("Mitsubishi 4G63 (Evo VIII/IX)", "Mitsubishi", "K-line", "seed/key", "OBD full read", "OBD line"),
        ("Mitsubishi 4B11T (Evo X)", "M32R", "boot pin, CAN", "locked", "bench only", "Bench line"),
        ("Honda K20/K24 (02–15 Si, RSX, S2K)", "Keihin", "K-line", "seed/key, trivial", "OBD full read", "OBD line"),
        ("Honda L15B7/K20C (16+ Si, CTR, Accord 2.0T)", "Keihin", "bench boot", "locked", "bench only", "Bench line"),
        ("VW/Audi EA113/EA888 (GTI, GLI, R, A3, TT)", "Bosch ME7.5/ME9/MED17", "bench boot mode", "boot + SFD on MQB", "bench only", "Bench line"),
        ("Ford Focus ST/RS, Fiesta ST", "Bosch MED17/MG1", "boot pin", "locked", "bench only", "Bench line"),
        ("Mazdaspeed 3/6 (MZR 2.3T)", "Bosch/Denso", "bench", "locked", "bench only", "Bench line"),
        ("Nissan VQ35/VQ37 (350Z/370Z, G35/37)", "Hitachi", "CAN", "seed/key", "OBD read", "OBD line"),
        ("Cobalt SS LNF, SRT-4", "Bosch E69/NGC", "boot", "locked", "bench only", "Bench line")
    ]

    private let relearns: [(family: String, items: String)] = [
        ("Subaru", "Idle relearn, TGV/AVCS check, knock learn reset."),
        ("Honda", "Idle learn, CKP pattern learn, immobilizer verify. Verification only. We do not register a key."),
        ("VW/Audi", "Throttle adaptation, DSG basic settings, component-protection verify. The DSG is its own job."),
        ("Nissan", "Idle air volume learn, NATS verify. We do not program NATS.")
    ]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Text("Sport compacts")
                        .font(.largeTitle.bold())
                        .foregroundColor(.white)
                    Text("Sport compact tuning is a separate service from American truck tuning. If the customer already owns the tool, we write the calibration for that tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. The unlock notes are for research only, and using them is at the customer's own risk. This app does not flash.")
                        .foregroundColor(.gray)
                    if let notes = URL(string: "https://blackflagtuning.com/UNLOCKING.md") {
                        Link("Research notes", destination: notes)
                    }
                    Text("v1 is the open orphans: Subaru EJ, Evo VIII/IX, Honda K20/K24, and Nissan VQ. Read is the default. No harness. v2 is everything locked from about 2013 on, and it stays a bench quote on the tool they already own. This app has no bench rig. It does not ship a seed, a checksum, or a boot-pin sequence, so locked families stay out of v1.")
                        .foregroundColor(.white)

                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 108), alignment: .leading)], alignment: .leading, spacing: 8) {
                        ForEach(marketTools, id: \.name) { tool in
                            if let url = URL(string: tool.url) {
                                Link(tool.name, destination: url)
                                    .font(.subheadline)
                            }
                        }
                    }

                    ForEach(lines, id: \.title) { line in
                        VStack(alignment: .leading, spacing: 8) {
                            Text(line.title)
                                .font(.headline)
                                .foregroundColor(.red)
                            Text(line.detail)
                                .foregroundColor(.white)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.06))
                        .cornerRadius(12)
                    }

                    Text("Family matrix")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                    Text("COBB and EcuTek hold Subaru, Mazda, and Nissan. Hondata and KTuner hold Honda. MHD and Bootmod3 hold the German turbo cars. We do not out-feature them. We write in the tool they already own, and we take the families those tools price out.")
                        .foregroundColor(.gray)

                    ForEach(families, id: \.family) { row in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(row.line)
                                .font(.caption.bold())
                                .foregroundColor(.red)
                            Text(row.family)
                                .font(.headline)
                                .foregroundColor(.white)
                            Text(row.read)
                                .font(.subheadline)
                                .foregroundColor(.white)
                            Text("\(row.mcu) · \(row.entry)")
                                .font(.caption)
                                .foregroundColor(.gray)
                            Text(row.lock)
                                .font(.caption)
                                .foregroundColor(.gray)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.06))
                        .cornerRadius(12)
                    }

                    Text("What inverts")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                    Text("Read is the default, not a fallback. Every job that can read, reads first and archives two copies. The library is recovery. It matters when a bench-only family gives a partial read or none. Seed, key, checksum, CVN, and the flash counter stay in their tool. Several of these algorithms are public. We still do not ship them here, and we do not keep a server key. If the tool has no handler for a region we changed, the write does not happen. An MQB car needs the tool's online SFD token before anyone starts. We do not cache that token, and we do not turn component protection off. The DSG or TCU is its own job. The harness, the boot pin, and the bus timing stay in the licensed tool. This app does not drive them.")
                        .foregroundColor(.white)

                    Text("After the write")
                        .font(.title2.bold())
                        .foregroundColor(.white)
                    Text("A reflash trips these. They get done in their tool, or at the dealer, at their own risk.")
                        .foregroundColor(.gray)
                    ForEach(relearns, id: \.family) { row in
                        VStack(alignment: .leading, spacing: 4) {
                            Text(row.family)
                                .font(.headline)
                                .foregroundColor(.white)
                            Text(row.items)
                                .foregroundColor(.white)
                        }
                        .padding()
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(Color.white.opacity(0.06))
                        .cornerRadius(12)
                    }

                    Text("We write the calibration for the customer's tool. The customer unlocks the controller in their own tool. Black Flag Tuning does not perform unlocks. These unlock notes are for research only. Disclaimer: The customer performs the unlock at their own risk. An incorrect unlock or an incorrect file can damage a controller or an engine. Honda, Nissan, and VW immobilizers stay a locksmith or dealer job.")
                        .font(.caption)
                        .foregroundColor(.gray)
                }
                .padding()
            }
            .background(Color.black.ignoresSafeArea())
            .navigationTitle("Compacts")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}
