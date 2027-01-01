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
    @State private var changing = false
    @AppStorage("forceFlex") private var flex = false
    @AppStorage("steering") private var steering = Steering.auto
    private let gold = Color(red: 1, green: 0.82, blue: 0.58)

    var body: some View {
        ZStack {
            LinearGradient(colors: [.black, Color(red: 0.025, green: 0.055, blue: 0.13), .black],
                           startPoint: .top, endPoint: .bottom).ignoresSafeArea()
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
        .confirmationDialog("Switch fighters and restart? Progress since your last save point will be lost.", isPresented: $changing, titleVisibility: .visible) {
            Button(game.roxas ? "Play as Sora" : "Play as Roxas") { game.changeFighter() }
        }
        .confirmationDialog("Return to the title? Progress since your last in-game save will be lost.", isPresented: $reset, titleVisibility: .visible) {
            Button("Restart game", role: .destructive) { cmc_reset(); game.resume() }
        }
    }

    private var menu: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 17) {
                Image("Logo").resizable().scaledToFit().frame(width: 256, height: 256).frame(height: 158).clipped()
                    .accessibilityLabel("Cards May Cry")
                if game.ready {
                    Button("Resume") { game.resume() }.buttonStyle(.borderedProminent).foregroundColor(.black).controlSize(.large)
                    HStack(spacing: 24) {
                        Button(game.roxas ? "Switch to Sora" : "Switch to Roxas") { changing = true }
                        Button("Restart game") { reset = true }
                    }
                } else {
                    Text("Choose your clean US copy of Chain of Memories (.gba) in Files. The patch runs here and your original stays untouched.")
                    Button { importing = true } label: {
                        Label("Open game", systemImage: "folder.fill")
                    }.buttonStyle(.borderedProminent).foregroundColor(.black).controlSize(.large)
                }
                Picker("Movement", selection: $steering) {
                    Text("Auto").tag(Steering.auto)
                    Text("D-pad").tag(Steering.dpad)
                    Text("Stick").tag(Steering.stick)
                }.pickerStyle(.segmented)
                Text("Auto uses arrows for menus and the stick for exploring and fighting.").font(.callout)
                Toggle("Flex layout", isOn: $flex).tint(.blue)
                Text("Open flat in landscape for side controls. Fold to separate the screen and controls, or turn on Flex to split a flat display.").font(.callout)
                Divider()
                Text("A attacks · B jumps · L rolls or dashes · R hits hard").font(.headline)
                Text("Get close and tap LAUNCH. A hit takes you up. Hold A to attack in the air, then tap SLAM to finish downward.")
                Text("At B rank the meter turns gold. CURE spends two bars to restore ¼ HP. DRIVE spends your Style for faster attacks and refills your dash on air hits.")
                Text("Tap B when an air hit connects to bounce. Tap L to dash again. On the ground, roll with L and tap R during the roll to counter.")
                DisclosureGroup("Controller moves") {
                    Text("Move with the D-pad or left stick. Bottom attacks, right jumps, left strikes heavy and top rolls. Left trigger rises, right trigger dives. Press both shoulders for Drive. Hold down first to heal. Menu and Options send Start and Select.").padding(.top, 6)
                }
                Text("Use in-game save points. Back up CardsMayCry.srm in Files before deleting the app.").foregroundColor(gold)
                Link("mGBA core · MPL 2.0 · source", destination: URL(string: "https://github.com/mgba-emu/mgba/tree/d93e4449b8b2ed334e70bd1eb629d3a4484851cb")!)
            }.frame(maxWidth: 480, alignment: .leading).padding(28).frame(maxWidth: .infinity)
        }
    }

    private func division(_ proxy: GeometryProxy) -> CGRect? {
        #if compiler(>=6.4)
        if #available(iOS 27.1, *) {
            return proxy.reservedRegions(kind: .division).first?.frame
        }
        #endif
        return nil
    }

    private var play: some View {
        GeometryReader { proxy in
            let layout = PlayLayout(size: proxy.size, division: division(proxy), flex: flex)
            let screen = layout.screen, pad = layout.controls, bar = layout.toolbar
            ZStack {
                Color.black
                if game.titleFade != 0, let art = game.backdrop {
                    Image(uiImage: art).resizable()
                        .overlay(Color.white.opacity(Double(game.titleFade >> 8)/255))
                        .opacity(Double(game.titleFade & 255)/255)
                        .frame(width: screen.width*104/240, height: screen.height)
                        .frame(width: screen.width, alignment: .trailing)
                }
                if let image = game.frame {
                    Image(decorative: image, scale: 1).resizable().interpolation(.none)
                }
            }
            .frame(width: screen.width, height: screen.height)
            .position(x: screen.midX, y: screen.midY)
            Pad(game: game, wide: layout.sidePads, arrows: steering.arrows(moving: cmc_movement()))
                .frame(width: pad.width, height: pad.height)
                .position(x: pad.midX, y: pad.midY)
            HStack(spacing: 12) {
                Button { game.pause() } label: {
                    Label("Pause", systemImage: "pause.fill").frame(minWidth: 72, minHeight: 44)
                }
                if proxy.size.height >= 480 && division(proxy) == nil {
                    Button { flex.toggle() } label: {
                        Label(flex ? "Flat" : "Flex", systemImage: "rectangle.split.1x2")
                            .frame(minWidth: 72, minHeight: 44)
                    }
                }
            }
            .font(.custom("AvenirNextCondensed-HeavyItalic", size: 17))
            .tint(gold)
            .buttonStyle(.plain)
            .frame(width: bar.width, height: bar.height)
            .position(x: bar.midX, y: bar.midY)
        }
    }
}
