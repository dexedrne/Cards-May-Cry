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
        view.send = { game.input.touch($0) }
        return view
    }
    func updateUIView(_ view: PadView, context: Context) { if view.wide != wide { view.wide = wide; view.setNeedsLayout() } }
    static func dismantleUIView(_ view: PadView, coordinator: ()) { view.send(0) }
}

final class PadView: UIView {
    var wide = false
    var send: (UInt16) -> Void = { _ in }
    private var touches = [UITouch: UInt16]()
    private var buttons: [(String, UInt16, CGRect)] = []
    private var active: UInt16 = 0
    private var centerPad = CGPoint.zero
    private var unit: CGFloat = 0
    private var previousSize = CGSize.zero
    private var previousWide = false

    override func layoutSubviews() {
        super.layoutSubviews()
        guard bounds.size != previousSize || wide != previousWide else { return }
        previousSize = bounds.size
        previousWide = wide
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
        add("▲",16,side,y-d)
        add("▼",32,side,y+d)
        add("◀",64,side-d,y)
        add("▶",128,side+d,y)
        add("A",256,w-0.89*d,y-0.45*d,1.46,1.46)
        add("B",1,w-2.32*d,y+0.46*d,1.34,1.34)
        add("L",1024,side,y-2.14*d,2.94,0.96)
        add("R",2048,w-side,y-2.88*d,2.96,0.96)
        add("RISE",Input.rise,w-side-0.75*d,y-1.76*d,1.46,0.96)
        add("DIVE",Input.dive,w-side+0.75*d,y-1.76*d,1.46,0.96)
        add("MEND",3104,w-side-0.75*d,y+1.69*d,1.46,0.96)
        add("DRIVE",3072,w-side+0.75*d,y+1.69*d,1.46,0.96)
        add("SELECT",4,wide ? side : side-0.72*d,h-0.52*d,wide ? 2.4 : 1.45,0.92)
        add("START",8,wide ? w-side : side+0.8*d,h-0.52*d,wide ? 2.4 : 1.45,0.92)
        setNeedsDisplay()
    }

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        !wide || point.x < unit*3.25 || point.x > bounds.width-unit*3.25
    }
    private func key(at p: CGPoint) -> UInt16 {
        let x = (p.x-centerPad.x)/unit, y = (p.y-centerPad.y)/unit
        if abs(x) < 1.62 && abs(y) < 1.57 {
            var mask: UInt16 = 0
            if abs(x) > max(0.21, abs(y)*0.48) { mask |= x < 0 ? 64 : 128 }
            if abs(y) > max(0.21, abs(x)*0.48) { mask |= y < 0 ? 16 : 32 }
            return mask
        }
        return buttons.first { $0.2.contains(p) }?.1 ?? 0
    }
    private func refresh() {
        active = Input.combine(touches.values)
        send(active)
        setNeedsDisplay()
    }
    override func touchesBegan(_ set: Set<UITouch>, with event: UIEvent?) { touchesMoved(set, with: event) }
    override func touchesMoved(_ set: Set<UITouch>, with event: UIEvent?) {
        for t in set { touches[t] = key(at: t.location(in: self)) }
        refresh()
    }
    override func touchesEnded(_ set: Set<UITouch>, with event: UIEvent?) {
        for t in set { touches.removeValue(forKey: t) }
        refresh()
    }
    override func touchesCancelled(_ set: Set<UITouch>, with event: UIEvent?) { touchesEnded(set, with: event) }
    override func draw(_ rect: CGRect) {
        for (label, key, box) in buttons {
            let down = (active & key) == key && !(key == 3072 && (active & 32) != 0)
            let color = key == Input.rise || key == Input.dive ? UIColor.systemIndigo : key == 3104 ? UIColor.systemTeal : key == 3072 ? UIColor.systemOrange : key == 256 ? UIColor.systemPink : UIColor(white: 0.32, alpha: 1)
            let path = UIBezierPath(roundedRect: box.insetBy(dx: 2,dy: 2), cornerRadius: box.width == box.height && (key == 1 || key == 256) ? box.width/2 : 12)
            (down ? UIColor.white : color.withAlphaComponent(0.68)).setFill()
            path.fill()
            color.setStroke()
            path.stroke()
            let attrs: [NSAttributedString.Key: Any] = [.font: UIFont.boldSystemFont(ofSize: max(10, unit*(label.count > 1 ? 0.22 : 0.42))),
                                                      .foregroundColor: down ? UIColor.black : UIColor.white]
            let size = label.size(withAttributes: attrs)
            label.draw(at: CGPoint(x:box.midX-size.width/2,y:box.midY-size.height/2), withAttributes: attrs)
        }
    }
}
