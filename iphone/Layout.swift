import Foundation
import CoreGraphics

enum TitleFloat {
    static let period = 264
    // The title occupies the rightmost 104 x 160 GBA pixels.
    static let tall = CGSize(width: 1060, height: 1484)
    static let classic = CGSize(width: 540, height: 768)
    static func sprite(height: CGFloat, step: Int, size: CGSize = classic) -> CGRect {
        let scale = height / 1600
        let drift = 24 * sin(2 * CGFloat.pi * CGFloat(step) / CGFloat(period))
        if size == tall {
            return CGRect(x: 20 * scale, y: (100 - drift) * scale, width: 1000 * scale, height: 1400 * scale)
        }
        return CGRect(x: 138 * scale, y: (78 - drift) * scale, width: 900 * scale, height: 1280 * scale)
    }
}

struct PlayLayout {
    let screen: CGRect
    let controls: CGRect
    let toolbar: CGRect
    let sidePads: Bool
    let split: Bool

    let expanded: Bool

    // Mirror the larger side inset so the glass and picture share a center.
    static func centeredWidth(safe: CGRect, canvas: CGRect) -> CGFloat {
        let inset = max(0, safe.minX - canvas.minX, canvas.maxX - safe.maxX)
        let width = canvas.width - 2 * inset
        return width > safe.height ? width : safe.width
    }

    init(size: CGSize, division: CGRect?, flex: Bool, gamepad: Bool = false, controlsWidth: CGFloat? = nil) {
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
        expanded = sidePads && gamepad
        if sidePads {
            // Only the buttons need clearance for the system bar.
            pad = bounds.insetBy(dx: (w - (controlsWidth ?? w)) / 2, dy: 0)
        } else if !split {
            display.size.height = max(0,min(w/1.5,h*0.51,h-238))
            pad.origin.y = display.maxY
            pad.size.height = h-pad.minY
        }
        let width = max(0, min(display.width, display.height*1.5))
        screen = CGRect(x: display.midX-width/2, y: display.midY-width/3, width: width, height: width/1.5)
        if expanded {
            toolbar = .zero
        } else if sidePads {
            let gap = pad.width - 6.6 * Self.unit(pad.size, side: true)
            let barWidth = min(310, gap)
            toolbar = CGRect(x: pad.midX - barWidth/2, y: h-48, width: barWidth, height: 48)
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

enum ConsoleTurn: Int, CaseIterable {
    case none = 0, clockwise = 90, half = 180, counterclockwise = 270

    // Both angles describe the clockwise rotation of content from portrait.
    static func correction(device: Self, window: Self) -> Self {
        Self(rawValue: (device.rawValue - window.rawValue + 360) % 360)!
    }

    func localSize(_ size: CGSize) -> CGSize {
        self == .clockwise || self == .counterclockwise
            ? CGSize(width: size.height, height: size.width) : size
    }

    init(size: CGSize, portrait: Bool, landscape: Bool) {
        self = (size.width > size.height ? landscape : portrait) ? .half : .none
    }

    func local(_ rect: CGRect, in size: CGSize) -> CGRect {
        switch self {
        case .none: return rect
        case .half:
            return CGRect(x: size.width-rect.maxX, y: size.height-rect.maxY, width: rect.width, height: rect.height)
        case .clockwise:
            return CGRect(x: rect.minY, y: size.width-rect.maxX, width: rect.height, height: rect.width)
        case .counterclockwise:
            return CGRect(x: size.height-rect.maxY, y: rect.minX, width: rect.height, height: rect.width)
        }
    }
}
