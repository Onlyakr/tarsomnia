import SwiftUI

/// The vinyl display base. It hides where the art cuts the body off.
struct StandView: View {
    /// Where the stand starts in the window, and where the switch starts in the stand.
    static let top = 306.0
    static let switchTop = 33.0

    let wakefulness: Double

    private let shape = UnevenRoundedRectangle(topLeadingRadius: 38, topTrailingRadius: 38, style: .continuous)

    var body: some View {
        Fade(wakefulness: wakefulness) { palette in
            // The rounded top edge catches the light, then turns into the front face.
            shape.fill(palette.standRim)
            shape.fill(LinearGradient(colors: [palette.standTop, palette.standBottom], startPoint: .top, endPoint: .bottom))
                .padding(.top, 9)
                .blur(radius: 3.5)
                .padding(.horizontal, -4)
                .padding(.bottom, -12)
            shape.stroke(.white.opacity(0.5), lineWidth: 1.5)
                .padding(.horizontal, -1)
                .blur(radius: 0.5)
                .mask(alignment: .top) {
                    LinearGradient(colors: [.white, .clear], startPoint: .top, endPoint: .bottom).frame(height: 22)
                }
        }
        .clipShape(shape)
        .shadow(color: Color(hex: 0x2A0F2A).opacity(0.4), radius: 6, y: -2)
    }
}
