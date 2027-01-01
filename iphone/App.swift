import SwiftUI
import UniformTypeIdentifiers
import CoreMotion
import Combine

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
    @AppStorage("cameraEdge") private var selected = -1
    @State private var sceneEdge = Facing.top
    @State private var sensed: Facing?
    @State private var motion = CMMotionManager()
    private let clock = Timer.publish(every: 0.16, on: .main, in: .common).autoconnect()
    private let gold = Color(red: 1, green: 0.82, blue: 0.58)

    private var scene: UIWindowScene? {
        UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
            .first { $0.activationState == .foregroundActive }
    }

    private func readOrientation() {
        guard let scene else { return }
        switch scene.effectiveGeometry.interfaceOrientation {
        case .landscapeLeft: sceneEdge = .right
        case .landscapeRight: sceneEdge = .left
        case .portraitUpsideDown: sceneEdge = .bottom
        case .portrait: sceneEdge = .top
        default: break
        }
        if let g = motion.accelerometerData?.acceleration {
            if let side = Facing.gravity(x: g.x, y: g.y) { sensed = side }
        } else {
            switch UIDevice.current.orientation {
            case .portrait: sensed = .top
            case .portraitUpsideDown: sensed = .bottom
            case .landscapeLeft: sensed = .left
            case .landscapeRight: sensed = .right
            default: break
            }
        }
    }

    private func trackOrientation(_ active: Bool) {
        if active && selected == -1 && motion.isAccelerometerAvailable {
            motion.accelerometerUpdateInterval = 0.12
            motion.startAccelerometerUpdates()
        } else { motion.stopAccelerometerUpdates() }
        if active { readOrientation() }
    }

    private func selectOrientation(_ value: Int) {
        trackOrientation(true)
        let mask: UIInterfaceOrientationMask
        switch Facing(rawValue: value) {
        case .top: mask = .portrait
        case .bottom: mask = .portraitUpsideDown
        case .left: mask = .landscapeRight
        case .right: mask = .landscapeLeft
        case nil: mask = .all
        }
        // Keep the in-app transform if iOS declines this orientation.
        scene?.requestGeometryUpdate(.iOS(interfaceOrientations: mask)) { _ in }
    }

    var body: some View {
        GeometryReader { proxy in
            let target = Facing(rawValue: selected) ?? sensed ?? sceneEdge
            let turn = ConsoleTurn(from: sceneEdge, to: target)
            let size = turn.canvas(proxy.size)
            let band = division(proxy).map { turn.local($0, in: proxy.size) }
            ZStack {
                if !game.ready || game.paused {
                    Color(red: 0.025, green: 0.04, blue: 0.12).opacity(0.82).ignoresSafeArea()
                    menu(canFlex: PlayLayout.canFlex(size, division: band))
                } else {
                    play(size: size, band: band, turn: turn)
                }
            }
            .frame(width: size.width, height: size.height)
            .rotationEffect(.degrees(Double(turn.rawValue)))
            .position(x: proxy.size.width/2, y: proxy.size.height/2)
            .background {
                GeometryReader { full in
                    let plate = turn.canvas(full.size)
                    Faceplate().frame(width: plate.width, height: plate.height)
                        .rotationEffect(.degrees(Double(turn.rawValue)))
                        .position(x: full.size.width/2, y: full.size.height/2)
                }.ignoresSafeArea()
            }
        }
        .preferredColorScheme(.dark)
        .tint(gold)
        .onAppear {
            UIDevice.current.beginGeneratingDeviceOrientationNotifications()
            trackOrientation(true)
            game.restore()
        }
        .onDisappear {
            trackOrientation(false)
            UIDevice.current.endGeneratingDeviceOrientationNotifications()
        }
        .onReceive(clock) { _ in if phase == .active { readOrientation() } }
        .onChange(of: selected) { selectOrientation($0) }
        .onChange(of: phase) {
            trackOrientation($0 == .active)
            if $0 != .active { game.pause() }
        }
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

    private func menu(canFlex: Bool) -> some View {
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
                Text("Game orientation").font(.headline)
                Picker("Game orientation", selection: $selected) {
                    Text("Auto").tag(-1)
                    Text("Portrait").tag(Facing.top.rawValue)
                    Text("Flipped").tag(Facing.bottom.rawValue)
                    Text("Left").tag(Facing.left.rawValue)
                    Text("Right").tag(Facing.right.rawValue)
                }.pickerStyle(.segmented)
                Text("Left and Right put the camera on that side in landscape. Flipped turns portrait upside down. Notifications follow iOS.").font(.callout)
                if canFlex {
                    Toggle("Flex layout", isOn: $flex).tint(.blue)
                    Text("Keep the screen above the controls when the phone is flat.").font(.callout)
                }
                Divider()
                Text("A attacks · B jumps · L rolls or dashes · R hits hard").font(.headline)
                Text("Get close and tap LAUNCH. A hit takes you up. Hold A to attack in the air, then tap SLAM to finish downward.")
                Text("Land different attacks to build Style. At two gold bars, tap CURE to spend them and restore up to ¼ HP. Getting hit costs five Style points. DRIVE uses the same meter and blocks Cure until it ends.")
                Text("To continue a save, choose Load and your file with A. With a save present, hold A or Start on New Game to begin again.")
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

    private func play(size: CGSize, band: CGRect?, turn: ConsoleTurn) -> some View {
        ZStack(alignment: .topLeading) {
            let layout = PlayLayout(size: size, division: band, flex: flex)
            let screen = layout.screen, pad = layout.controls, bar = layout.toolbar
            Bezel(rect: layout.bezel)
            ZStack {
                Color.black
                if game.titleFade != 0, let art = game.backdrop {
                    Image(uiImage: art).resizable().interpolation(.high)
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
                .id(turn)
                .frame(width: pad.width, height: pad.height)
                .position(x: pad.midX, y: pad.midY)
            HStack(spacing: 8) {
                let canFold = PlayLayout.canFlex(size, division: band)
                if bar.width >= 480 { Speaker() }
                Spacer(minLength: 0)
                Button { game.pause() } label: {
                    Label("Pause", systemImage: "pause.fill")
                        .frame(minWidth: 78, minHeight: 44)
                }
                if bar.width >= 352 {
                    Spacer(minLength: 0)
                    HStack(spacing: 6) {
                        Image(systemName: "crown.fill").font(.system(size: 13))
                        Text("CARDS MAY CRY").tracking(1.2)
                    }
                    .foregroundStyle(LinearGradient(colors: [.white, gold, .orange], startPoint: .top, endPoint: .bottom))
                    .shadow(color: .black, radius: 1, y: 1)
                }
                if canFold {
                    Spacer(minLength: 0)
                    Button { flex.toggle() } label: {
                        Label(flex ? "Flat" : "Flex", systemImage: "rectangle.split.1x2")
                            .frame(minWidth: 78, minHeight: 44)
                    }
                }
                Spacer(minLength: 0)
                if bar.width >= 480 { Speaker() }
            }
            .font(.custom("AvenirNextCondensed-HeavyItalic", size: 17))
            .foregroundStyle(Color(red: 1, green: 0.95, blue: 0.81))
            .buttonStyle(.plain).lineLimit(1).minimumScaleFactor(0.8)
            .padding(.horizontal, 12)
            .frame(width: bar.width, height: bar.height)
            .background {
                if !layout.sidePads {
                    RoundedRectangle(cornerRadius: 10).fill(Color.indigo.opacity(0.85))
                        .overlay(Color.black.opacity(0.45)).clipShape(RoundedRectangle(cornerRadius: 10))
                }
            }
            .position(x: bar.midX, y: bar.midY)
        }
    }
}

// The printed shell extends behind the safe area. Only the display and
// controls are inset, so the thumb targets never move with the artwork.
struct Faceplate: View {
    private static let printArt = UIImage(contentsOfFile:
        Bundle.main.bundleURL.appending(path: "Faceplate.jpg").path)
    var body: some View {
        GeometryReader { proxy in
            let w = proxy.size.width, h = proxy.size.height
            let artHeight = w < h ? h*0.72 : max(h, w*0.54)
            Color(red: 0.025, green: 0.045, blue: 0.18)
            if let artwork = Self.printArt {
                Image(uiImage: artwork).resizable()
                    .frame(width: max(w, artHeight*1.12), height: artHeight)
                    .position(x: w/2, y: w < h ? h-artHeight/2 : h/2)
                    .overlay(LinearGradient(colors: [.clear, .indigo.opacity(0.07),
                                                       Color(red: 0.03, green: 0.04, blue: 0.18).opacity(0.52)],
                                            startPoint: .top, endPoint: .bottom))
            }
        }
        .ignoresSafeArea().allowsHitTesting(false).accessibilityHidden(true)
    }
}

struct Bezel: View {
    let rect: CGRect
    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 10, style: .continuous)
        shape.fill(LinearGradient(colors: [Color(white: 0.22), Color(red: 0.055, green: 0.06, blue: 0.13),
                                           Color(red: 0.10, green: 0.12, blue: 0.23)],
                                  startPoint: .top, endPoint: .bottom))
            .overlay(shape.strokeBorder(LinearGradient(colors: [.white.opacity(0.8), .indigo.opacity(0.6), .black, .white.opacity(0.35)],
                                                       startPoint: .top, endPoint: .bottom), lineWidth: 1.5))
            .shadow(color: .black.opacity(0.6), radius: 4, y: 3)
            .frame(width: rect.width, height: rect.height)
            .position(x: rect.midX, y: rect.midY)
            .allowsHitTesting(false)
    }
}

struct Speaker: View {
    var body: some View {
        HStack(spacing: 4) {
            ForEach(0..<5, id: \.self) { i in
                Capsule().fill(Color.black.opacity(0.8))
                    .frame(width: 3, height: CGFloat(18-abs(2-i)*3))
                    .shadow(color: .white.opacity(0.45), radius: 0.4, y: 1)
            }
        }.rotationEffect(.degrees(18)).accessibilityHidden(true)
    }
}
