import SwiftUI

struct Pad: UIViewRepresentable {
    let game: Game
    let wide: Bool
    func makeUIView(context: Context) -> PadView {
        let view = PadView()
        view.wide = wide
        view.isMultipleTouchEnabled = true
        view.backgroundColor = .clear
        view.isOpaque = false
        view.send = { game.input.touch($0, move: $1) }
        return view
    }
    func updateUIView(_ view: PadView, context: Context) { if view.wide != wide { view.wide = wide; view.setNeedsLayout() } }
    static func dismantleUIView(_ view: PadView, coordinator: ()) { view.send(0, nil) }
}

final class PadView: UIView {
    var wide = false
    var send: (UInt16, UInt16?) -> Void = { _, _ in }
    private var touches = [UITouch: UInt16]()
    private var buttons: [(String, UInt16, CGRect)] = []
    private var steering: UITouch?
    private var offset = CGPoint.zero
    private let impact = UIImpactFeedbackGenerator(style: .rigid)
    private var centerPad = CGPoint.zero
    private var unit: CGFloat = 0
    private var previousSize = CGSize.zero
    private var previousWide = false

    override func layoutSubviews() {
        super.layoutSubviews()
        guard bounds.size != previousSize || wide != previousWide else { return }
        previousSize = bounds.size
        previousWide = wide
        steering = nil
        offset = .zero
        touches.removeAll()
        buttons.removeAll()
        refresh()
        let w = bounds.width, h = bounds.height
        unit = PlayLayout.unit(bounds.size, side: wide)
        let d = unit, side = 1.62*d, y = h - (wide ? 3.26 : 2.52)*d
        centerPad = CGPoint(x: side, y: y)
        func add(_ label: String, _ key: UInt16, _ x: CGFloat, _ y: CGFloat, _ width: CGFloat = 1, _ height: CGFloat = 1) {
            buttons.append((label,key,CGRect(x:x-width*d/2,y:y-height*d/2,width:width*d,height:height*d)))
        }
        add("A",256,w-0.89*d,y-0.45*d,1.46,1.46)
        add("B",1,w-2.32*d,y+0.46*d,1.34,1.34)
        add("L",1024,side,y-2.14*d,2.94,0.96)
        add("R",2048,w-side,y-2.88*d,2.96,0.96)
        add("LAUNCH",Input.rise,w-side-0.75*d,y-1.76*d,1.46,0.96)
        add("SLAM",Input.dive,w-side+0.75*d,y-1.76*d,1.46,0.96)
        add("CURE",3104,w-side-0.75*d,y+1.69*d,1.46,0.96)
        add("DRIVE",3072,w-side+0.75*d,y+1.69*d,1.46,0.96)
        add("SELECT",4,wide ? side : side-0.72*d,h-0.52*d,wide ? 2.4 : 1.45,0.92)
        add("START",8,wide ? w-side : side+0.8*d,h-0.52*d,wide ? 2.4 : 1.45,0.92)
        setNeedsDisplay()
    }

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        !wide || point.x < unit*3.25 || point.x > bounds.width-unit*3.25
    }
    private func refresh() {
        let state = Input.combine(touches.values)
        send(state.keys, state.move)
        setNeedsDisplay()
    }
    override func touchesBegan(_ set: Set<UITouch>, with event: UIEvent?) { touchesMoved(set, with: event) }
    override func touchesMoved(_ set: Set<UITouch>, with event: UIEvent?) {
        var strike: CGFloat = 0
        for t in set {
            let point = t.location(in: self)
            let dx = point.x - centerPad.x, dy = point.y - centerPad.y
            if steering == nil && t.phase == .began && unit > 0 && hypot(dx, dy) <= 1.52*unit {
                steering = t
                strike = max(strike, 0.3)
            }
            if t === steering {
                let stick = Stick(x: dx/unit, y: dy/unit)
                offset = stick.offset
                touches[t] = stick.keys
                continue
            }
            let next = buttons.first { $0.2.contains(point) }?.1 ?? 0
            if next != 0 && touches[t] != next {
                strike = max(strike, next == 256 || next & 2048 != 0 ? 0.9 : 0.6)
            }
            touches[t] = next
        }
        if strike > 0 {
            impact.impactOccurred(intensity: strike)
            impact.prepare()
        }
        refresh()
    }
    override func touchesEnded(_ set: Set<UITouch>, with event: UIEvent?) {
        for t in set {
            if t === steering { steering = nil; offset = .zero }
            touches.removeValue(forKey: t)
        }
        refresh()
    }
    override func touchesCancelled(_ set: Set<UITouch>, with event: UIEvent?) { touchesEnded(set, with: event) }
    private func accent(_ key: UInt16) -> UIColor {
        switch key {
        case 256: return UIColor(red: 1, green: 0.25, blue: 0.16, alpha: 1)
        case 1, 3072: return UIColor(red: 1, green: 0.75, blue: 0.16, alpha: 1)
        case 3104: return UIColor(red: 0.23, green: 1, blue: 0.6, alpha: 1)
        case Input.rise, Input.dive: return UIColor(red: 0.22, green: 0.86, blue: 1, alpha: 1)
        case 4, 8: return .lightGray
        default: return UIColor(red: 0.29, green: 0.57, blue: 1, alpha: 1)
        }
    }

    override func draw(_ rect: CGRect) {
        guard let context = UIGraphicsGetCurrentContext() else { return }
        let gold = accent(1)
        let blue = accent(Input.rise)
        let track = UIBezierPath(arcCenter: centerPad, radius: unit*1.48, startAngle: 0, endAngle: 2 * .pi, clockwise: true)
        UIColor(red: 0.03, green: 0.08, blue: 0.17, alpha: 1).setFill()
        track.fill()
        (steering == nil ? blue.withAlphaComponent(0.58) : gold).setStroke()
        track.lineWidth = 2
        track.stroke()
        for n in 0..<8 {
            let angle = CGFloat(n) * .pi/4
            let notch = UIBezierPath(arcCenter: centerPad, radius: unit*1.32, startAngle: angle-0.065,
                                     endAngle: angle+0.065, clockwise: true)
            notch.lineWidth = 3
            notch.stroke()
        }
        let knob = CGPoint(x: centerPad.x + offset.x*unit*0.85, y: centerPad.y + offset.y*unit*0.85)
        let thumb = UIBezierPath(arcCenter: knob, radius: unit*0.61, startAngle: 0, endAngle: 2 * .pi, clockwise: true)
        context.saveGState()
        context.setShadow(offset: CGSize(width: 0, height: 3), blur: 7, color: UIColor.black.cgColor)
        accent(1024).setFill()
        thumb.fill()
        (steering == nil ? blue : gold).setStroke()
        thumb.lineWidth = 3
        thumb.stroke()
        context.restoreGState()
        let icon = UIImage(systemName: "crown.fill")?.withTintColor(gold, renderingMode: .alwaysOriginal)
        icon?.draw(in: CGRect(x: knob.x-unit*0.34, y: knob.y-unit*0.26, width: unit*0.68, height: unit*0.52))
        for (label, key, box) in buttons {
            let down = touches.values.contains(key)
            let color = accent(key)
            let face = key == 256 || key == 1
            let inset: CGFloat = down ? 4 : 2
            let cap = box.insetBy(dx: inset, dy: inset + 1).offsetBy(dx: 0, dy: down ? 2 : -1)
            let radius = face ? cap.width/2 : min(11, cap.height/4)
            let path = UIBezierPath(roundedRect: cap, cornerRadius: radius)
            context.saveGState()
            context.setShadow(offset: CGSize(width: 0, height: down ? 0 : 3),
                              blur: down ? 10 : 1, color: color.withAlphaComponent(0.65).cgColor)
            UIColor.black.setFill()
            path.fill()
            context.restoreGState()
            let top = down ? UIColor.white : color.withAlphaComponent(face ? 0.9 : 0.46)
            let bottom = down ? color : UIColor(red: 0.02, green: 0.04, blue: 0.12, alpha: 1)
            context.saveGState()
            path.addClip()
            if let gradient = CGGradient(colorsSpace: nil, colors: [top.cgColor, bottom.cgColor] as CFArray, locations: nil) {
                context.drawLinearGradient(gradient, start: CGPoint(x: cap.midX, y: cap.minY),
                                            end: CGPoint(x: cap.midX, y: cap.maxY), options: [])
            }
            context.restoreGState()
            (down ? UIColor.white : color).setStroke()
            path.lineWidth = face ? 2.5 : 1.5
            path.stroke()
            if face {
                UIColor.white.withAlphaComponent(0.5).setStroke()
                UIBezierPath(ovalIn: cap.insetBy(dx: 4, dy: 4)).stroke()
            }
            let size = max(10, unit * (face ? 0.55 : label.count == 6 ? 0.187 : label.count > 1 ? 0.22 : 0.41))
            let attrs: [NSAttributedString.Key: Any] = [
                .font: UIFont.systemFont(ofSize: size, weight: .heavy),
                .foregroundColor: down ? UIColor.black : UIColor.white
            ]
            let hint: String?
            switch key {
            case Input.rise: hint = "Hit up"
            case Input.dive: hint = "Air ↓"
            case 3104: hint = "B · +¼ HP"
            case 3072: hint = "B · Boost"
            case 256: hint = "Attack"
            case 1: hint = "Jump"
            case 1024: hint = "Roll / Dash"
            case 2048: hint = "Heavy"
            default: hint = nil
            }
            let text = label.size(withAttributes: attrs)
            let small = max(9, min(13, unit * 0.20))
            let show = hint != nil && cap.height >= text.height + small + 3
            label.draw(at: CGPoint(x: cap.midX-text.width/2, y: cap.midY-text.height/2-(show ? small*0.6 : 0)), withAttributes: attrs)
            if let hint, show {
                var detail = attrs
                detail[.font] = UIFont.systemFont(ofSize: small, weight: .semibold)
                let width = hint.size(withAttributes: detail).width
                hint.draw(at: CGPoint(x: cap.midX-width/2, y: cap.midY+text.height/2-small*0.6), withAttributes: detail)
            }
        }
    }
}
