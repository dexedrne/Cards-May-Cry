import Foundation
import CoreGraphics

struct PlayLayout {
    let screen: CGRect
    let controls: CGRect
    let toolbar: CGRect
    let sidePads: Bool
    let split: Bool

    init(size: CGSize, division: CGRect?, flex: Bool) {
        let w = size.width, h = size.height
        let bounds = CGRect(origin: .zero, size: size)
        var display = bounds, pad = bounds
        let band = w >= h ? nil : division ?? (flex && Self.canFlex(size, division: division) ? CGRect(x: 0, y: h/2-20, width: w, height: 40) : nil)
        if let band, band.width > band.height, band.minY >= 110, h-band.maxY >= 205 {
            display.size.height = band.minY
            pad.origin.y = band.maxY
            pad.size.height = h-band.maxY
        }
        split = display != bounds
        sidePads = !split && w > h
        if sidePads {
            let rail = 3.3 * Self.unit(size, side: true)
            display = bounds.insetBy(dx: rail, dy: 0)
            display.size.height = max(0,h-48)
        } else if !split {
            display.size.height = max(0,min(w/1.5,h*0.51,h-238))
            pad.origin.y = display.maxY
            pad.size.height = h-pad.minY
        }
        let width = max(0, min(display.width, display.height*1.5))
        screen = CGRect(x: display.midX-width/2, y: display.midY-width/3, width: width, height: width/1.5)
        if sidePads {
            toolbar = CGRect(x: screen.minX, y: screen.maxY, width: screen.width, height: 48)
        } else {
            toolbar = CGRect(x: pad.minX, y: pad.minY, width: pad.width, height: 48)
            pad.origin.y += 48
            pad.size.height = max(0,pad.height-48)
        }
        controls = pad
    }

    static func canFlex(_ size: CGSize, division: CGRect?) -> Bool {
        size.height > size.width && size.height >= 480 && division == nil
    }

    static func unit(_ size: CGSize, side: Bool) -> CGFloat {
        side ? min(54, size.width/17, size.height/6.7) : min(70, size.width/6.9, size.height/5.95)
    }
}

enum Steering: String {
    case auto, dpad, stick

    func arrows(moving: Bool) -> Bool {
        self == .dpad || (self == .auto && !moving)
    }

    // Stick to the current axis near a corner so one tap moves one menu row.
    static func arrow(x: CGFloat, y: CGFloat, previous: UInt16) -> UInt16 {
        guard max(abs(x), abs(y)) > (previous == 0 ? 0.25 : 0.18) else { return 0 }
        let bias: CGFloat = previous & 192 != 0 ? 0.78 : previous & 48 != 0 ? 1.28 : 1
        if abs(x) > abs(y) * bias { return x < 0 ? 64 : 128 }
        return y < 0 ? 16 : 32
    }
}

struct Stick {
    static let travel: CGFloat = 0.62
    let offset: CGPoint
    let keys: UInt16

    init(x: CGFloat, y: CGFloat, previous: UInt16 = 0) {
        let distance = hypot(x, y)
        let scale = max(Stick.travel, distance)
        offset = CGPoint(x: x / scale, y: y / scale)
        guard distance > (previous == 0 ? 0.17 : 0.13) else { keys = 0; return }
        // Give the last direction a few degrees of slack at sector edges.
        var mask: UInt16 = 0
        if abs(x) > abs(y)*(previous & 192 != 0 ? 0.35 : 0.46) { mask |= x < 0 ? 64 : 128 }
        if abs(y) > abs(x)*(previous & 48 != 0 ? 0.35 : 0.46) { mask |= y < 0 ? 16 : 32 }
        keys = mask
    }
}

extension PlayLayout {
    // The toolbar lives on the other half of the hinge in Flex mode.
    var bezel: CGRect {
        let panel = sidePads ? screen.union(toolbar) : screen
        return panel.insetBy(dx: -6, dy: -6)
    }
}

// All directions name the edge containing the camera in the upright game.
enum Facing: Int, CaseIterable {
    case top = 0, right = 90, bottom = 180, left = 270

    static func gravity(x: Double, y: Double) -> Facing? {
        // Keep the last stable side near a diagonal or when laid flat.
        if abs(x) > 0.55 && abs(x) > abs(y) + 0.16 { return x < 0 ? .left : .right }
        if abs(y) > 0.55 && abs(y) > abs(x) + 0.16 { return y < 0 ? .top : .bottom }
        return nil
    }
}

enum ConsoleTurn: Int {
    case none = 0, left = -90, right = 90, half = 180

    init(from scene: Facing, to target: Facing) {
        // The view's top points toward the camera in the current scene.
        switch (scene.rawValue - target.rawValue + 360) % 360 {
        case 90: self = .right
        case 180: self = .half
        case 270: self = .left
        default: self = .none
        }
    }

    func canvas(_ size: CGSize) -> CGSize {
        self == .left || self == .right ? CGSize(width: size.height, height: size.width) : size
    }

    func local(_ rect: CGRect, in size: CGSize) -> CGRect {
        switch self {
        case .none: return rect
        case .half: return CGRect(x: size.width-rect.maxX, y: size.height-rect.maxY, width: rect.width, height: rect.height)
        case .left: return CGRect(x: size.height-rect.maxY, y: rect.minX, width: rect.height, height: rect.width)
        case .right: return CGRect(x: rect.minY, y: size.width-rect.maxX, width: rect.height, height: rect.width)
        }
    }
}
