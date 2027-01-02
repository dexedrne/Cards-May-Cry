import SwiftUI
import GameController
import UniformTypeIdentifiers

@main
struct CardsMayCry: App {
    var body: some Scene { WindowGroup { Console() } }
}

struct Console: View {
    @StateObject private var game = Game()
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var phase
    @State private var importing = false
    @State private var reset = false
    @State private var changing = false
    @AppStorage("expandWithController") private var expandWithController = true
    @AppStorage("skipScenes") private var skipScenes = false
    @AppStorage("forceFlex") private var flex = false
    @AppStorage("steering") private var steering = Steering.auto
    @AppStorage("followDevice") private var followDevice = true
    @State private var correction = ConsoleTurn.none
    @State private var rotationCheck: Task<Void, Never>?
    @AppStorage("flipPortrait") private var flipPortrait = false
    @AppStorage("flipLandscape") private var flipLandscape = false
    private let gold = Color(red: 1, green: 0.82, blue: 0.58)

    var body: some View {
        GeometryReader { proxy in
            let turn = followDevice ? correction : ConsoleTurn(size: proxy.size, portrait: flipPortrait, landscape: flipLandscape)
            let size = turn.localSize(proxy.size)
            let band = division(proxy).map { turn.local($0, in: proxy.size) }
            let rotation = Angle.degrees(Double(turn.rawValue))
            ZStack {
                if !game.ready || game.paused {
                    Color(red: 0.025, green: 0.04, blue: 0.12).opacity(0.82).ignoresSafeArea()
                    menu(wide: size.width > size.height, canFlex: PlayLayout.canFlex(size, division: band))
                        .frame(width: size.width, height: size.height)
                        .rotationEffect(rotation)
                } else if size.width > size.height && proxy.size.width > proxy.size.height {
                    GeometryReader { canvas in
                        let width = PlayLayout.centeredWidth(safe: proxy.frame(in: .global),
                                                            canvas: canvas.frame(in: .global))
                        play(size: canvas.size, band: nil, turn: turn, controlsWidth: width)
                            .frame(width: canvas.size.width, height: canvas.size.height)
                            .rotationEffect(rotation)
                            .position(x: canvas.size.width / 2, y: size.height / 2)
                    }
                    .ignoresSafeArea(.container, edges: .horizontal)
                } else {
                    play(size: size, band: band, turn: turn)
                        .frame(width: size.width, height: size.height)
                        .rotationEffect(rotation)
                }
            }
            .frame(width: proxy.size.width, height: proxy.size.height)
            .onChange(of: proxy.size) { _ in checkRotation() }
            .background {
                GeometryReader { full in
                    let plate = turn.localSize(full.size)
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
            checkRotation()
            cmc_skip_scenes(skipScenes)
            game.restore()
        }
        .onDisappear {
            rotationCheck?.cancel()
            UIDevice.current.endGeneratingDeviceOrientationNotifications()
        }
        .onReceive(NotificationCenter.default.publisher(for: UIDevice.orientationDidChangeNotification)) { _ in
            checkRotation()
        }
        .onChange(of: followDevice) { _ in checkRotation() }
        .onChange(of: skipScenes) { cmc_skip_scenes($0) }
        .onChange(of: phase) {
            if $0 == .active { checkRotation() }
            else { rotationCheck?.cancel(); game.pause() }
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

    private func menu(wide: Bool, canFlex: Bool) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 17) {
                Image("Logo").resizable().scaledToFit().frame(width: 256, height: 256).frame(height: 158).clipped()
                    .accessibilityLabel("Cards May Cry")
                if game.ready {
                    Button("Resume") { game.resume() }.buttonStyle(.borderedProminent).foregroundColor(.black).controlSize(.large)
                    let battle = cmc_battle()
                    if battle.cure != CureField { BattleSummary(battle: battle) }
                    Toggle("Skip story cutscenes", isOn: $skipScenes).tint(.blue)
                    Text("Skips scripted scenes, speeds through movies and keeps combat lessons. Hold Start for a single story scene.").font(.callout)
                    ControllerCheck()
                    Toggle("Expand landscape with controller", isOn: $expandWithController).tint(.blue)
                    Text("In full-screen landscape, tap the picture to pause.").font(.callout)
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
                Toggle("Follow device rotation", isOn: $followDevice).tint(.blue)
                if !followDevice {
                    Toggle(wide ? "Flip landscape 180°" : "Flip portrait 180°",
                           isOn: wide ? $flipLandscape : $flipPortrait).tint(.blue)
                }
                if canFlex {
                    Toggle("Flex layout", isOn: $flex).tint(.blue)
                    Text("Keep the screen above the controls when the phone is flat.").font(.callout)
                }
                Divider()
                Text("A attacks · B jumps · L rolls or dashes · R hits hard").font(.headline)
                Text("Get close and tap LAUNCH. A hit takes you up. Hold A to attack in the air, then tap SLAM to finish downward.")
                Text("Style is your combo rank. Mix up hits for 3 points. Taking damage costs 5. Every 4 points raises your rank from D to C, B, A, S, SS and SSS.")
                Text("At B (8 points), spend 8 on Cure or all your points on Drive. Drive boosts attacks and blocks Cure. Each +25 CP at level up adds 0.2 seconds to Drive, up to 3 extra seconds.")
                Text("To continue a save, choose Load and your file with A. With a save present, hold A or Start on New Game to begin again.")
                Text("Tap B when an air hit connects to bounce. Tap L to dash again. On the ground, tap L to roll. Tap L again while it’s blue to turn back and counter. A hit restores up to 1/16 HP without spending Style. To aim instead, press R partway through the roll.")
                DisclosureGroup("Controller moves") {
                    Text("Move with the D-pad or left stick. Bottom attacks, right jumps, left strikes heavy and top rolls. Tap the top button again during the roll to counter. LT and LB both send L. RT and RB both send R. Use Up + R to launch or Down + R in the air to slam. In battle, flick the right stick up to launch or down to slam. Click the left stick for Cure or the right stick for Drive. Both cost Style at B rank or higher. You can also press both shoulders for Drive or hold Down first for Cure. Menu and Options send Start and Select.").padding(.top, 6)
                }
                Text("Use in-game save points. Back up CardsMayCry.srm in Files before deleting the app.").foregroundColor(gold)
                Link("mGBA core · MPL 2.0 · source", destination: URL(string: "https://github.com/mgba-emu/mgba/tree/d93e4449b8b2ed334e70bd1eb629d3a4484851cb")!)
            }.frame(maxWidth: 480, alignment: .leading).padding(28).frame(maxWidth: .infinity)
        }
    }

    // Let UIKit finish its own turn first. Ignore flat and unknown readings.
    private func checkRotation() {
        rotationCheck?.cancel()
        guard followDevice else { correction = .none; return }
        rotationCheck = Task { @MainActor in
            do { try await Task.sleep(nanoseconds: 400_000_000) } catch { return }
            guard let scene = UIApplication.shared.connectedScenes
                .compactMap({ $0 as? UIWindowScene }).first(where: { $0.activationState == .foregroundActive })
            else { return }
            let device: ConsoleTurn
            switch UIDevice.current.orientation {
            case .portrait: device = .none
            case .portraitUpsideDown: device = .half
            case .landscapeLeft: device = .clockwise
            case .landscapeRight: device = .counterclockwise
            default: return
            }
            let orientation: UIInterfaceOrientation
            if #available(iOS 26, *) { orientation = scene.effectiveGeometry.interfaceOrientation }
            else { orientation = scene.interfaceOrientation }
            let window: ConsoleTurn
            switch orientation {
            case .portrait: window = .none
            case .portraitUpsideDown: window = .half
            case .landscapeRight: window = .clockwise
            case .landscapeLeft: window = .counterclockwise
            default: return
            }
            correction = .correction(device: device, window: window)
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

    private func play(size: CGSize, band: CGRect?, turn: ConsoleTurn, controlsWidth: CGFloat? = nil) -> some View {
        ZStack(alignment: .topLeading) {
            let layout = PlayLayout(size: size, division: band, flex: flex,
                                    gamepad: expandWithController && game.controllerActive, controlsWidth: controlsWidth)
            let screen = layout.screen, pad = layout.controls, bar = layout.toolbar
            if !layout.sidePads { Bezel(rect: layout.bezel) }
            ZStack {
                Color.black
                if game.titleFade != 0, let art = game.backdrop {
                    let width = screen.width * 104 / 240
                    ZStack(alignment: .topLeading) {
                        if let sprite = game.titleSprite {
                            let box = TitleFloat.sprite(height: screen.height, step: reduceMotion ? 0 : game.titleStep, size: sprite.size)
                            Image(uiImage: art).resizable().interpolation(.high)
                                .scaledToFill().frame(width: width, height: screen.height, alignment: .trailing)
                            Image(uiImage: sprite).resizable().interpolation(sprite.size == TitleFloat.tall ? .high : .none)
                                .frame(width: box.width, height: box.height)
                                .offset(x: box.minX, y: box.minY)
                        } else {
                            Image(uiImage: art).resizable().interpolation(.high)
                        }
                    }
                    .frame(width: width, height: screen.height).clipped()
                    .overlay(Color.white.opacity(Double(game.titleFade >> 8)/255))
                    .opacity(Double(game.titleFade & 255)/255)
                    .frame(width: screen.width, alignment: .trailing)
                }
                if let image = game.frame {
                    Image(decorative: image, scale: 1).resizable().interpolation(.none)
                }
            }
            .frame(width: screen.width, height: screen.height)
            .overlay {
                if layout.expanded {
                    Button { game.pause() } label: {
                        Color.clear.contentShape(Rectangle())
                    }.buttonStyle(.plain).accessibilityLabel("Pause")
                }
            }
            .position(x: screen.midX, y: screen.midY)
            let battle = cmc_battle()
            if layout.expanded && battle.cure != CureField {
                BattleMeter(battle: battle, compact: true)
                    .foregroundStyle(.white)
                    .padding(.horizontal, 10).padding(.vertical, 4)
                    .background(.black.opacity(0.68), in: Capsule())
                    .position(x: screen.midX, y: screen.minY + 16)
                    .allowsHitTesting(false)
            }
            if !layout.expanded {
                Pad(game: game, wide: layout.sidePads, arrows: steering.arrows(moving: cmc_movement()), battle: battle)
                    .id(turn)
                    .opacity(layout.sidePads ? 0.55 : 1)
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
                    if battle.cure != CureField {
                        Spacer(minLength: 0)
                        BattleMeter(battle: battle, compact: bar.width < (canFold ? 430 : 340))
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
                    if layout.sidePads {
                        Capsule().fill(Color.black.opacity(0.48))
                            .frame(width: battle.cure == CureField ? 92 : bar.width, height: 30)
                    } else {
                        RoundedRectangle(cornerRadius: 10).fill(Color.indigo.opacity(0.85))
                            .overlay(Color.black.opacity(0.45)).clipShape(RoundedRectangle(cornerRadius: 10))
                    }
                }
                .position(x: bar.midX, y: bar.midY)
            }
        }
    }
}

private struct ControllerCheck: View {
    var body: some View {
        TimelineView(.periodic(from: .now, by: 1.0/30)) { _ in
            let device = Game.controller
            let pad = device?.extendedGamepad
            VStack(alignment: .leading, spacing: 5) {
                Label(device?.vendorName ?? (pad == nil ? "No controller detected" : "Controller connected"),
                      systemImage: "gamecontroller.fill")
                    .font(.headline).foregroundStyle(pad == nil ? Color.secondary : .mint)
                if let pad {
                    Text(Input.controllerLabel(Game.read(pad))).font(.callout.bold())
                        .lineLimit(1).minimumScaleFactor(0.72)
                }
            }
            .padding(12).frame(maxWidth: .infinity, alignment: .leading)
            .background(.black.opacity(0.35), in: RoundedRectangle(cornerRadius: 12))
        }
    }
}

private struct BattleSummary: View {
    let battle: CMCBattle

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            BattleMeter(battle: battle, compact: true)
            if battle.drive > 0 {
                Text("Drive active. Cure returns when the timer ends.")
            } else {
                if battle.points < 8 {
                    Text("\(8 - battle.points) more Style points to reach B. Switch attacks on hit for +3.")
                } else {
                    Text("\(battle.points) Style points. Cure costs 8. Drive spends all of them.")
                }
                Text("Cure · " + (battle.cureAmount == 0 ? "Full HP" : "+\(battle.cureAmount) HP") + " · LS or Down + L + R")
                Text("Drive · \(battle.driveDuration)\(battle.points < 8 ? " at B" : "") · RS or L + R")
            }
            Text("\(battle.cp) CP · " + String(format: "+%.1fs Drive", Double(battle.bonusFrames)/60))
                .foregroundStyle(.yellow)
        }
        .font(.callout).padding(12).frame(maxWidth: .infinity, alignment: .leading)
        .background(.black.opacity(0.35), in: RoundedRectangle(cornerRadius: 12))
    }
}

struct BattleMeter: View {
    let battle: CMCBattle
    let compact: Bool

    var body: some View {
        let driving = battle.drive > 0
        let tint: Color = driving ? .orange : battle.driveReady ? .yellow : .cyan
        HStack(spacing: compact ? 5 : 9) {
            Image(systemName: "heart.fill")
                .foregroundStyle(battle.hp * 4 <= battle.maxHP ? Color.red : .mint)
            Text("\(battle.hp)/\(battle.maxHP)").monospacedDigit()
            if !compact {
                HStack(spacing: 3) {
                    ForEach(0..<6) { i in
                        let units = driving ? Double(battle.drive)/90 : Double(battle.points)/4
                        Capsule().fill(.white.opacity(0.19))
                            .overlay(alignment: .leading) {
                                Capsule().fill(tint).frame(width: 14 * max(0, min(1, units - Double(i))))
                            }
                            .frame(width: 14, height: 8)
                    }
                }
            }
            Text(battle.canReverse ? "COUNTER" : battle.roll == RollHit ? "COUNTER HIT" :
                 driving ? "DRIVE " + battle.driveTime : "STYLE " + battle.rank + (battle.driveReady ? " · READY" : " · " + battle.charge))
                .foregroundStyle(tint).monospacedDigit()
        }
        .font(.system(size: compact ? 12 : 14, weight: .heavy, design: .rounded))
        .shadow(color: .black, radius: 1, y: 1)
        .accessibilityElement(children: .combine)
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
