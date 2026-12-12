// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "Tarsomnia",
    platforms: [.macOS(.v15)],
    targets: [
        .executableTarget(name: "Tarsomnia", swiftSettings: [.defaultIsolation(MainActor.self)]),
    ]
)
