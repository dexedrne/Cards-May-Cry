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
        let band = division ?? (flex && h >= 480 ? CGRect(x: 0, y: h/2-20, width: w, height: 40) : nil)
        if let band, band.width > band.height, band.minY >= 110, h-band.maxY >= 205 {
            display.size.height = band.minY
            pad.origin.y = band.maxY
            pad.size.height = h-band.maxY
        } else if let band, band.height > band.width, band.minX >= 220, w-band.maxX >= 260 {
            display.size.width = band.minX
            pad.origin.x = band.maxX
            pad.size.width = w-band.maxX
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
            toolbar = CGRect(x: display.minX, y: screen.maxY, width: display.width, height: 48)
        } else {
            toolbar = CGRect(x: pad.minX, y: pad.minY, width: pad.width, height: 48)
            pad.origin.y += 48
            pad.size.height = max(0,pad.height-48)
        }
        controls = pad
    }

    static func unit(_ size: CGSize, side: Bool) -> CGFloat {
        side ? min(54, size.width/17, size.height/6.7) : min(70, size.width/6.9, size.height/5.95)
    }
}

struct Stick {
    let offset: CGPoint
    let keys: UInt16

    init(x: CGFloat, y: CGFloat) {
        let distance = hypot(x, y)
        let scale = max(1, distance)
        offset = CGPoint(x: x / scale, y: y / scale)
        guard distance > 0.19 else { keys = 0; return }
        // Split the travel into eight 45-degree sectors.
        var mask: UInt16 = 0
        if abs(x) > abs(y)*0.414214 { mask |= x < 0 ? 64 : 128 }
        if abs(y) > abs(x)*0.414214 { mask |= y < 0 ? 16 : 32 }
        keys = mask
    }
}
