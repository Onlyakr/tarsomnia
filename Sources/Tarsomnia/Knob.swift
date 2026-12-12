import SwiftUI

/// The switch. Its knob is one of the animal's own eyes, cut from the picture being shown.
struct Knob: View {
    static let track = CGSize(width: 128, height: 68)
    static let travel = 60.0

    let wakefulness: Double
    let picture: Image
    let isPressed: Bool

    private let diameter = 56.0
    /// Where the eye is in the 1254 px art.
    private let eye = (x: 801.0, y: 555.0, width: 270.0)

    var body: some View {
        let scale = diameter / eye.width
        ZStack {
            Fade(wakefulness: wakefulness) { palette in
                Capsule().fill(
                    palette.track.shadow(.inner(color: Color(hex: 0x2A0F2A).opacity(0.5), radius: 5, y: 4)))
            }
            picture
                .resizable()
                .interpolation(.high)
                .frame(width: 1254 * scale, height: 1254 * scale)
                .offset(x: (627 - eye.x) * scale, y: (627 - eye.y) * scale)
                .frame(width: diameter, height: diameter)
                .clipShape(Circle())
                .shadow(color: Color(hex: 0x2A0F2A).opacity(0.4), radius: 1, y: 1)
                .shadow(color: Color(hex: 0x2A0F2A).opacity(0.5), radius: isPressed ? 3 : 5, y: isPressed ? 3 : 5)
                .scaleEffect(isPressed ? 0.95 : 1)
                .offset(x: (wakefulness - 0.5) * Self.travel)
        }
        .frame(width: Self.track.width, height: Self.track.height)
        .clipShape(Capsule())
        .overlay {
            Capsule().strokeBorder(
                LinearGradient(colors: [.black.opacity(0.12), .white.opacity(0.3)], startPoint: .top, endPoint: .bottom),
                lineWidth: 1)
        }
    }
}
