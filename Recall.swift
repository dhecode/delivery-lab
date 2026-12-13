import SwiftUI
import PhotosUI
import Vision
import SwiftData

@Model
final class Snippet {
    var text: String
    var created: Date

    init(text: String) {
        self.text = text
        self.created = .now
    }
}

@main
struct RecallApp: App {
    var body: some Scene {
        WindowGroup { LibraryView() }
            .modelContainer(for: Snippet.self)
    }
}

enum Scanner {
    static func read(_ data: Data) async throws -> String {
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        try VNImageRequestHandler(data: data, options: [:]).perform([request])
        return (request.results ?? []).compactMap {
            $0.topCandidates(1).first?.string
        }.joined(separator: "\n")
    }
}

struct LibraryView: View {
    @Environment(\.modelContext) private var context
    @Query(sort: \Snippet.created, order: .reverse) private var notes: [Snippet]
    @State private var selection: PhotosPickerItem?
    @State private var search = ""
    @State private var message = ""
    @State private var scanning = false

    private var matches: [Snippet] {
        notes.filter { search.isEmpty || $0.text.localizedCaseInsensitiveContains(search) }
    }

    var body: some View {
        NavigationStack {
            List {
                if scanning { ProgressView("Reading text…") }
                if !message.isEmpty { Text(message).foregroundStyle(.secondary) }
                if matches.isEmpty {
                    ContentUnavailableView(search.isEmpty ? "Choose a screenshot" : "No matches",
                       systemImage: "text.viewfinder",
                       description: Text("Only extracted text is stored in this app."))
                }
                ForEach(matches) { note in
                    VStack(alignment: .leading, spacing: 8) {
                        Text(note.created, style: .date).font(.caption).foregroundStyle(.secondary)
                        Text(note.text).textSelection(.enabled)
                        ShareLink(item: note.text)
                    }
                }.onDelete { offsets in
                    let visible = matches
                    for index in offsets { context.delete(visible[index]) }
                    do { try context.save() } catch {
                        context.rollback()
                        message = "Could not delete. Please retry."
                    }
                }
            }
            .navigationTitle("Recall")
            .searchable(text: $search, prompt: "Search extracted text")
            .toolbar {
                PhotosPicker(selection: $selection, matching: .images) {
                    Label("Scan", systemImage: "plus")
                }.disabled(scanning)
            }
            .task(id: selection) {
                guard let item = selection else { return }
                scanning = true
                message = ""
                defer { scanning = false; selection = nil }
                do {
                    guard let data = try await item.loadTransferable(type: Data.self) else {
                        message = "Image unavailable."
                        return
                    }
                    let text = try await Scanner.read(data)
                    guard !text.isEmpty else { message = "No readable text found."; return }
                    guard !notes.contains(where: { $0.text == text }) else {
                        message = "This text is already saved."
                        return
                    }
                    context.insert(Snippet(text: text))
                    try context.save()
                } catch {
                    context.rollback()
                    message = "Could not scan or save this image."
                }
            }
        }
    }
}
