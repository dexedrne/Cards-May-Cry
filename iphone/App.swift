import SwiftUI
import UniformTypeIdentifiers

@main
struct CardsMayCry: App {
    var body: some Scene { WindowGroup { Console() } }
}

struct Console: View {
    @StateObject private var game = Game()
    @Environment(\.scenePhase) private var phase
    @State private var importing = false
    @State private var reset = false
    private let gold = Color(red: 1, green: 0.82, blue: 0.58)

    var body: some View {
        ZStack {
            LinearGradient(colors: [Color(red: 0.31, green: 0.06, blue: 0.16), Color(red: 0.06, green: 0.05, blue: 0.11)],
                           startPoint: .topTrailing, endPoint: .bottomLeading).ignoresSafeArea()
            if !game.ready || game.paused { menu } else { play }
        }
        .preferredColorScheme(.dark)
        .tint(gold)
        .onAppear { game.restore() }
        .onChange(of: phase) { if $0 != .active { game.pause() } }
        .fileImporter(isPresented: $importing, allowedContentTypes: [.data]) { result in
            do { game.open(try result.get()) }
            catch { game.message = error.localizedDescription }
        }
        .alert("Cards May Cry", isPresented: Binding(get: { game.message != nil }, set: { if !$0 { game.message = nil } })) {
            Button("OK") { game.message = nil }
        } message: { Text(game.message ?? "") }
        .confirmationDialog("Return to the title? Progress since your last in-game save will be lost.", isPresented: $reset, titleVisibility: .visible) {
            Button("Restart game", role: .destructive) { cmc_reset(); game.resume() }
        }
    }

    private var menu: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 17) {
                Text("ACTION   /   07").font(.headline.monospaced()).foregroundColor(gold)
                (Text("Cards ") + Text("May Cry").foregroundColor(.pink))
                    .font(.system(size: 44, weight: .black, design: .serif)).italic().minimumScaleFactor(0.65).lineLimit(1)
                if game.ready {
                    Button("Resume") { game.resume() }.buttonStyle(.borderedProminent).foregroundColor(.black).controlSize(.large)
                    Button("Restart game") { reset = true }
                } else {
                    Text("Choose your clean US copy of Chain of Memories (.gba) in Files. The patch runs here and your original stays untouched.")
                    Button { importing = true } label: {
                        Label("Open game", systemImage: "folder.fill")
                    }.buttonStyle(.borderedProminent).foregroundColor(.black).controlSize(.large)
                }
                Divider()
                Text("A   Chain      B   Jump\nL   Roll/Dash  R   Heavy").font(.headline.monospaced())
                Text("After the card tutorial, try ↑ + R then A. Tap B as the air hit connects, attack again and finish with ↓ + R. Tap L to air dash. Air steps and aerial hits during Drive restore your dash. At B rank, tap DRIVE to power up or MEND to spend two bars on HP.")
                DisclosureGroup("Controller moves") {
                    Text("Move with the D-pad or left stick. Bottom attacks, right jumps, left strikes heavy and top rolls. Left trigger rises, right trigger dives. Press both shoulders for Drive. Hold down first to heal. Menu and Options send Start and Select.").padding(.top, 6)
                }
                Text("Use in-game save points. Back up CardsMayCry.srm in Files before deleting the app.").foregroundColor(gold)
                Link("mGBA core · MPL 2.0 · source", destination: URL(string: "https://github.com/mgba-emu/mgba/tree/d93e4449b8b2ed334e70bd1eb629d3a4484851cb")!)
            }.frame(maxWidth: 480, alignment: .leading).padding(28).frame(maxWidth: .infinity)
        }
    }

    private var play: some View {
        GeometryReader { proxy in
            let w = proxy.size.width, h = proxy.size.height
            let wide = w > h
            let width = wide ? min(w - 6.64*min(57,h/5.92), (h-46)*1.5) : min(w, (h-44)*0.73)
            let top = wide ? (h - width/1.5 - 44)/2 : 0
            ZStack(alignment: .top) {
                VStack(spacing: 0) {
                    ZStack {
                        Color.black
                        if let image = game.frame {
                            Image(decorative: image, scale: 1).resizable().interpolation(.none)
                        }
                    }.frame(width: width, height: width/1.5)
                    Button { game.pause() } label: {
                        Label("Pause", systemImage: "pause.fill").font(.headline).frame(minWidth: 110, minHeight: 44)
                    }
                }.padding(.top, top)
                Pad(game: game, wide: wide).padding(.top, wide ? 0 : width/1.5+44)
            }.frame(width: w, height: h)
        }
    }
}
