import SwiftUI

struct Pad: UIViewRepresentable {
    let game: Game
    let wide: Bool
    let arrows: Bool
    func makeUIView(context: Context) -> PadView {
        let view = PadView()
        view.wide = wide
        view.isMultipleTouchEnabled = true
        view.backgroundColor = .clear
        view.isOpaque = false
        view.layer.shadowColor = UIColor.black.cgColor
        view.layer.shadowRadius = 2
        view.layer.shadowOffset = CGSize(width: 0, height: 3)
        view.layer.shadowOpacity = 0.65
        view.send = { game.input.touch($0, move: $1) }
        return view
    }
    func updateUIView(_ view: PadView, context: Context) {
        if view.wide != wide { view.wide = wide; view.setNeedsLayout() }
        if view.arrows != arrows { view.arrows = arrows }
    }
    static func dismantleUIView(_ view: PadView, coordinator: ()) { view.send(0, nil) }
}

final class PadView: UIView {
    var wide = false
    var send: (UInt16, UInt16?) -> Void = { _, _ in }
    var arrows = false {
        didSet {
            // Don't carry a held direction into a new menu or out of one.
            if let steering { touches.removeValue(forKey: steering) }
            steering = nil
            offset = .zero
            direction = 0
            refresh()
        }
    }
    private var direction: UInt16 = 0
    private var touches = [UITouch: UInt16]()
    private var buttons: [(String, UInt16, CGRect)] = []
    private var steering: UITouch?
    private var offset = CGPoint.zero
    private var origin = CGPoint.zero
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
        direction = 0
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
            guard t.phase == .began || touches[t] != nil else { continue }
            let point = t.location(in: self)
            let dx = point.x - centerPad.x, dy = point.y - centerPad.y
            if steering == nil && t.phase == .began && unit > 0 && hypot(dx, dy) <= 1.52*unit {
                steering = t
                origin = hypot(dx, dy) < 0.5*unit ? point : centerPad
                strike = max(strike, 0.3)
            }
            if t === steering {
                guard unit > 0 else { continue }
                if arrows {
                    let key = Steering.arrow(x: dx/unit, y: dy/unit, previous: direction)
                    if key != 0 && key != direction { strike = max(strike, 0.55) }
                    direction = key
                } else {
                    let stick = Stick(x: (point.x-origin.x)/unit, y: (point.y-origin.y)/unit, previous: direction)
                    // Follow an overextended thumb so reversing never requires dragging back across the screen.
                    origin = CGPoint(x: point.x-stick.offset.x*unit, y: point.y-stick.offset.y*unit)
                    offset = stick.offset
                    direction = stick.keys
                }
                touches[t] = direction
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
            if t === steering { steering = nil; direction = 0; offset = .zero }
            touches.removeValue(forKey: t)
        }
        refresh()
    }
    override func touchesCancelled(_ set: Set<UITouch>, with event: UIEvent?) { touchesEnded(set, with: event) }

    private let cream = UIColor(red: 1, green: 0.95, blue: 0.81, alpha: 1)
    private let honey = UIColor(red: 1, green: 0.73, blue: 0.17, alpha: 1)
    private let red = UIColor(red: 0.82, green: 0.16, blue: 0.16, alpha: 1)
    private let ink = UIColor(red: 0.06, green: 0.06, blue: 0.10, alpha: 1)
    private let slate = UIColor(red: 0.20, green: 0.22, blue: 0.32, alpha: 1)

    // Two overlapping sweeps leave a split tip at the end of the stroke.
    private func brush(_ c: CGContext, _ box: CGRect, _ color: UIColor) {
        c.saveGState()
        c.translateBy(x: box.minX, y: box.minY)
        c.scaleBy(x: box.width, y: box.height)
        c.move(to: CGPoint(x: 0.10, y: 0.14))
        c.addQuadCurve(to: CGPoint(x: 1, y: 0), control: CGPoint(x: 0.47, y: 0.04))
        c.addLine(to: CGPoint(x: 0.93, y: 0.31))
        c.addLine(to: CGPoint(x: 0.99, y: 0.24))
        c.addLine(to: CGPoint(x: 0.90, y: 0.86))
        c.addQuadCurve(to: CGPoint(x: 0, y: 1), control: CGPoint(x: 0.44, y: 0.88))
        c.addLine(to: CGPoint(x: 0.09, y: 0.65))
        c.addLine(to: CGPoint(x: 0.02, y: 0.72))
        c.closePath()
        c.move(to: CGPoint(x: 0.22, y: 0.99))
        c.addLine(to: CGPoint(x: 0.94, y: 0.89))
        c.addLine(to: CGPoint(x: 0.45, y: 0.91))
        c.setFillColor(color.cgColor)
        c.fillPath()
        c.restoreGState()
    }

    private func ring(_ c: CGContext, _ box: CGRect, _ color: UIColor) {
        c.saveGState()
        c.translateBy(x: box.midX, y: box.midY)
        c.scaleBy(x: box.width/2, y: box.height/2)
        c.setFillColor(color.cgColor)
        for _ in 0..<2 {
            c.move(to: CGPoint(x: -0.94, y: 0.36))
            c.addCurve(to: CGPoint(x: 0.99, y: -0.06), control1: CGPoint(x: -1.41, y: -1.28),
                       control2: CGPoint(x: 0.68, y: -1.53))
            c.addCurve(to: CGPoint(x: -0.94, y: 0.36), control1: CGPoint(x: 0.60, y: -1.26),
                       control2: CGPoint(x: -1.04, y: -1.02))
            c.fillPath()
            c.rotate(by: .pi)
        }
        c.restoreGState()
    }

    private func movement(_ c: CGContext) {
        c.saveGState()
        c.translateBy(x: centerPad.x, y: centerPad.y)
        c.scaleBy(x: unit, y: unit)
        let track = CGRect(x: -1.46, y: -1.46, width: 2.92, height: 2.92)
        c.setFillColor(ink.cgColor)
        c.fillEllipse(in: track)
        ring(c, track, steering == nil ? slate : honey)
        for key: UInt16 in [16,128,32,64] {
            let lit = direction & key != 0
            if arrows {
                brush(c, CGRect(x: -0.46, y: lit ? -1.34 : -1.41, width: 0.92, height: 1.02), lit ? honey : slate)
            }
            let y: CGFloat = arrows ? -1.06 : -1.30
            let d: CGFloat = arrows ? 0.22 : 0.11
            c.move(to: CGPoint(x: -d, y: y+d))
            c.addLine(to: CGPoint(x: 0, y: y))
            c.addLine(to: CGPoint(x: d, y: y+d))
            c.addLine(to: CGPoint(x: 0, y: y+d*0.65))
            c.setFillColor((lit ? (arrows ? ink : honey) : cream).cgColor)
            c.fillPath()
            c.rotate(by: .pi/2)
        }
        if !arrows {
            c.translateBy(x: offset.x*0.84, y: offset.y*0.84)
            let grip = CGRect(x: -0.57, y: -0.57, width: 1.14, height: 1.14)
            c.setFillColor((steering == nil ? cream : honey).cgColor)
            c.fillEllipse(in: grip)
            ring(c, grip.insetBy(dx: -0.09, dy: -0.09), red)
        }
        c.setFillColor((arrows ? honey : ink).cgColor)
        c.addLines(between: [CGPoint(x: -0.22, y: 0.19), CGPoint(x: -0.32, y: -0.14),
                             CGPoint(x: -0.13, y: -0.03), CGPoint(x: 0, y: -0.24),
                             CGPoint(x: 0.13, y: -0.03), CGPoint(x: 0.32, y: -0.14),
                             CGPoint(x: 0.22, y: 0.19)])
        c.fillPath()
        c.restoreGState()
    }

    override func draw(_ rect: CGRect) {
        guard unit > 0, let c = UIGraphicsGetCurrentContext() else { return }
        movement(c)
        for (label, key, box) in buttons {
            let down = touches.values.contains(key)
            let face = key == 256 || key == 1
            let accent = key == 256 ? red : honey
            let lift = down ? 0 : unit*0.07
            let cap = box.insetBy(dx: 1, dy: 3).offsetBy(dx: 0, dy: 2-lift)
            let top = down ? honey : key == 256 ? red : slate
            if face {
                c.setFillColor(top.cgColor)
                c.fillEllipse(in: cap.insetBy(dx: 3, dy: 3))
                ring(c, cap, down ? red : key == 256 ? cream : accent)
            } else {
                brush(c, cap.offsetBy(dx: 0, dy: lift), accent)
                brush(c, cap, top)
            }

            let hint: String?
            switch key {
            case Input.rise: hint = "Hit up"
            case Input.dive: hint = "In air"
            case 3104: hint = "B · +¼ HP"
            case 3072: hint = "B · Boost"
            case 256: hint = "Attack"
            case 1: hint = "Jump"
            case 1024: hint = "Roll / Dash"
            case 2048: hint = "Heavy"
            default: hint = nil
            }
            c.saveGState()
            c.translateBy(x: cap.midX, y: cap.midY)
            c.rotate(by: -0.06)
            let color = down ? ink : cream
            let size = unit * (face ? 0.65 : label.count == 1 ? 0.43 : label.count > 5 ? 0.29 : 0.33)
            let font = UIFont(name: "AvenirNextCondensed-HeavyItalic", size: size) ?? .boldSystemFont(ofSize: size)
            let small = UIFont.systemFont(ofSize: max(9, unit*0.20), weight: .bold)
            let show = hint != nil && cap.height > font.lineHeight + small.lineHeight
            func line(_ s: String, _ font: UIFont, _ y: CGFloat) {
                let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: color]
                let text = s.size(withAttributes: attrs)
                c.saveGState()
                c.scaleBy(x: min(1, cap.width*0.79/text.width), y: 1)
                s.draw(at: CGPoint(x: -text.width/2, y: y-text.height/2), withAttributes: attrs)
                c.restoreGState()
            }
            line(label, font, show ? -small.lineHeight/2 : 0)
            if let hint, show { line(hint, small, font.lineHeight*0.33) }
            c.restoreGState()
        }
    }
}
