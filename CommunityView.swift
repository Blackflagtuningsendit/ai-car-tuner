import SwiftUI

struct CommunityView: View {
    @State private var posts: [BuildPost] = [
        BuildPost(user: "RamGuy", title: "6.4 Stinger build", details: "Turbo, long tubes, 650 whp. Full list in comments."),
        BuildPost(user: "HemiKing", title: "Daily 5.7", details: "Just did gears and exhaust. Night and day difference."),
        BuildPost(user: "BoostedBee", title: "Hellcat swap", details: "Finally finished the swap. Runs like a scalded dog.")
    ]
    @State private var showingNewPost = false
    
    var body: some View {
        NavigationStack {
            List(posts) { post in
                VStack(alignment: .leading, spacing: 6) {
                    Text(post.title)
                        .font(.headline)
                        .foregroundColor(.white)
                    Text(post.details)
                        .font(.subheadline)
                        .foregroundColor(.gray)
                    Text("@\(post.user)")
                        .font(.caption)
                        .foregroundColor(.red)
                }
                .padding(.vertical, 4)
            }
            .scrollContentBackground(.hidden)
            .background(Color.black)
            .navigationTitle("Community Builds")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                Button("Post Build") { showingNewPost = true }
            }
            .sheet(isPresented: $showingNewPost) {
                NewBuildPostView { newPost in
                    posts.insert(newPost, at: 0)
                }
            }
        }
    }
}

struct BuildPost: Identifiable {
    let id = UUID()
    let user: String
    let title: String
    let details: String
}

struct NewBuildPostView: View {
    @Environment(\.dismiss) var dismiss
    @State private var title = ""
    @State private var details = ""
    var onPost: (BuildPost) -> Void
    
    var body: some View {
        NavigationStack {
            Form {
                TextField("Build Title", text: $title)
                TextEditor(text: $details)
                    .frame(height: 150)
            }
            .navigationTitle("New Build")
            .toolbar {
                Button("Post") {
                    let post = BuildPost(user: "You", title: title, details: details)
                    onPost(post)
                    dismiss()
                }
                .disabled(title.isEmpty)
            }
        }
    }
}
