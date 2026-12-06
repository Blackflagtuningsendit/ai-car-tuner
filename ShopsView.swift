import SwiftUI

struct ShopsView: View {
    let shops = [
        Shop(name: "Black Flag Tuning", location: "Connecticut", specialty: "Hemi / Ram builds", isPreferred: true),
        Shop(name: "Precision Power", location: "Florida", specialty: "Turbo kits & dyno", isPreferred: true),
        Shop(name: "Local Speed Shop", location: "Texas", specialty: "General performance", isPreferred: false),
        Shop(name: "East Coast Dyno", location: "New Jersey", specialty: "Tuning & custom", isPreferred: true)
    ]
    
    var body: some View {
        NavigationStack {
            List(shops) { shop in
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text(shop.name)
                            .font(.headline)
                            .foregroundColor(.white)
                        if shop.isPreferred {
                            Text("PREFERRED")
                                .font(.caption2.bold())
                                .padding(4)
                                .background(Color.red)
                                .foregroundColor(.white)
                                .cornerRadius(4)
                        }
                    }
                    Text(shop.specialty)
                        .font(.subheadline)
                        .foregroundColor(.gray)
                    Text(shop.location)
                        .font(.caption)
                        .foregroundColor(.orange)
                }
                .padding(.vertical, 4)
            }
            .scrollContentBackground(.hidden)
            .background(Color.black)
            .navigationTitle("Preferred Shops")
            .navigationBarTitleDisplayMode(.inline)
        }
    }
}

struct Shop: Identifiable {
    let id = UUID()
    let name: String
    let location: String
    let specialty: String
    let isPreferred: Bool
}
