// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "vision-helper",
    platforms: [
        .macOS(.v14)
    ],
    targets: [
        .executableTarget(
            name: "vision-helper",
            path: "Sources/vision-helper"
        )
    ]
)
