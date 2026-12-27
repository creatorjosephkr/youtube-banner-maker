import AppKit
import CoreImage
import CoreImage.CIFilterBuiltins
import Foundation
import Vision

// ArtMaru macOS 14+ Apple Vision foreground instance mask helper.
// Commands:
//   vision-helper analyze <input.png> <out_dir> [roi_x,roi_y,roi_w,roi_h]
//   vision-helper extract <input.png> <instances_csv> <threshold> <edgeShift> <feather> <trim:0|1> <out.png> [brush_json_path] [roi_x,roi_y,roi_w,roi_h]

struct BrushStroke: Decodable {
    let isErase: Bool
    let radiusNormalized: CGFloat
    let points: [[CGFloat]]
}

struct AnalyzeOutput: Encodable {
    let width: Int
    let height: Int
    let maskWidth: Int
    let maskHeight: Int
    let instanceIDs: [Int]
    let instanceBounds: [String: [CGFloat]]
    let maskPath: String
    let overlayPath: String
    let thumbnails: [String: String]
}

private let ciContext = CIContext(options: [.useSoftwareRenderer: false])

func loadCGImage(from path: String) -> CGImage? {
    let url = URL(fileURLWithPath: path)
    guard let img = NSImage(contentsOf: url) else { return nil }
    if let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) {
        return cg
    }
    let w = max(1, Int(ceil(img.size.width)))
    let h = max(1, Int(ceil(img.size.height)))
    guard let ctx = CGContext(
        data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else { return nil }
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(cgContext: ctx, flipped: false)
    img.draw(in: CGRect(origin: .zero, size: img.size))
    NSGraphicsContext.restoreGraphicsState()
    return ctx.makeImage()
}

func savePNG(_ cgImage: CGImage, to path: String) -> Bool {
    let rep = NSBitmapImageRep(cgImage: cgImage)
    guard let data = rep.representation(using: .png, properties: [:]) else { return false }
    do {
        try data.write(to: URL(fileURLWithPath: path), options: .atomic)
        return true
    } catch {
        return false
    }
}

func parseROI(_ str: String?) -> CGRect? {
    guard let str = str, !str.isEmpty else { return nil }
    let parts = str.split(separator: ",").compactMap { Double($0.trimmingCharacters(in: .whitespaces)) }
    guard parts.count == 4 else { return nil }
    let rect = CGRect(x: parts[0], y: parts[1], width: parts[2], height: parts[3])
        .intersection(CGRect(x: 0, y: 0, width: 1, height: 1))
    guard rect.width >= 0.02, rect.height >= 0.02 else { return nil }
    return rect
}

func prepareROI(_ fullCG: CGImage, roi: CGRect?) -> (cg: CGImage, pixelRect: CGRect, effectiveROI: CGRect?) {
    let fullW = CGFloat(fullCG.width)
    let fullH = CGFloat(fullCG.height)
    guard let roi = roi else {
        return (fullCG, CGRect(x: 0, y: 0, width: fullW, height: fullH), nil)
    }
    let pxX = floor(roi.minX * fullW)
    let pxY = floor(roi.minY * fullH)
    let pxW = max(8, min(fullW - pxX, ceil(roi.width * fullW)))
    let pxH = max(8, min(fullH - pxY, ceil(roi.height * fullH)))
    let cropRect = CGRect(x: pxX, y: pxY, width: pxW, height: pxH)
    if let cropped = fullCG.cropping(to: cropRect) {
        let eff = CGRect(
            x: cropRect.minX / max(1, fullW),
            y: cropRect.minY / max(1, fullH),
            width: cropRect.width / max(1, fullW),
            height: cropRect.height / max(1, fullH)
        )
        return (cropped, cropRect, eff)
    }
    return (fullCG, CGRect(x: 0, y: 0, width: fullW, height: fullH), nil)
}

func renderBrushMask(strokes: [BrushStroke], size: CGSize) -> CGImage? {
    let w = max(1, Int(size.width))
    let h = max(1, Int(size.height))
    guard let ctx = CGContext(
        data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else { return nil }
    ctx.clear(CGRect(x: 0, y: 0, width: w, height: h))
    ctx.setLineCap(.round)
    ctx.setLineJoin(.round)
    ctx.setShouldAntialias(true)

    for stroke in strokes where !stroke.points.isEmpty {
        let radiusPx = max(1.5, stroke.radiusNormalized * CGFloat(w))
        let color: CGColor = stroke.isErase
            ? CGColor(red: 0, green: 0, blue: 0, alpha: 1)
            : CGColor(red: 1, green: 1, blue: 1, alpha: 1)
        func toPx(_ p: [CGFloat]) -> CGPoint {
            CGPoint(x: p[0] * CGFloat(w), y: (1.0 - p[1]) * CGFloat(h))
        }
        if stroke.points.count == 1 {
            let c = toPx(stroke.points[0])
            ctx.setFillColor(color)
            ctx.fillEllipse(in: CGRect(x: c.x - radiusPx, y: c.y - radiusPx, width: radiusPx * 2, height: radiusPx * 2))
        } else {
            ctx.setStrokeColor(color)
            ctx.setLineWidth(radiusPx * 2)
            ctx.beginPath()
            ctx.move(to: toPx(stroke.points[0]))
            for pt in stroke.points.dropFirst() where pt.count >= 2 {
                ctx.addLine(to: toPx(pt))
            }
            ctx.strokePath()
        }
    }
    return ctx.makeImage()
}

func runAnalyze(inputPath: String, outDir: String, roiArg: String?) throws {
    guard let fullCG = loadCGImage(from: inputPath) else {
        throw NSError(domain: "ArtMaruVision", code: 1, userInfo: [NSLocalizedDescriptionKey: "이미지를 읽을 수 없습니다."])
    }
    let fm = FileManager.default
    try fm.createDirectory(atPath: outDir, withIntermediateDirectories: true)

    let prep = prepareROI(fullCG, roi: parseROI(roiArg))
    let handler = VNImageRequestHandler(cgImage: prep.cg, orientation: .up, options: [:])
    let request = VNGenerateForegroundInstanceMaskRequest()
    try handler.perform([request])

    guard let obs = request.results?.first, !obs.allInstances.isEmpty else {
        throw NSError(domain: "ArtMaruVision", code: 2, userInfo: [NSLocalizedDescriptionKey: "이미지에서 분리할 개체를 찾지 못했습니다."])
    }

    let instanceIDs = Array(obs.allInstances).sorted()
    let maskBuffer = obs.instanceMask
    CVPixelBufferLockBaseAddress(maskBuffer, .readOnly)
    defer { CVPixelBufferUnlockBaseAddress(maskBuffer, .readOnly) }

    let maskW = CVPixelBufferGetWidth(maskBuffer)
    let maskH = CVPixelBufferGetHeight(maskBuffer)
    let bpr = CVPixelBufferGetBytesPerRow(maskBuffer)
    guard let base = CVPixelBufferGetBaseAddress(maskBuffer) else {
        throw NSError(domain: "ArtMaruVision", code: 3, userInfo: [NSLocalizedDescriptionKey: "마스크 데이터를 읽지 못했습니다."])
    }

    let raw = base.assumingMemoryBound(to: UInt8.self)
    var maskData = [UInt8](repeating: 0, count: maskW * maskH)
    var minX: [Int: Int] = [:], minY: [Int: Int] = [:], maxX: [Int: Int] = [:], maxY: [Int: Int] = [:]

    for y in 0..<maskH {
        for x in 0..<maskW {
            let v = raw[y * bpr + x]
            maskData[y * maskW + x] = v
            if v > 0 {
                let id = Int(v)
                minX[id] = min(minX[id] ?? x, x)
                maxX[id] = max(maxX[id] ?? x, x)
                minY[id] = min(minY[id] ?? y, y)
                maxY[id] = max(maxY[id] ?? y, y)
            }
        }
    }

    let roiNorm = prep.effectiveROI ?? CGRect(x: 0, y: 0, width: 1, height: 1)
    var boundsMap: [String: [CGFloat]] = [:]
    for id in instanceIDs {
        if let x0 = minX[id], let x1 = maxX[id], let y0 = minY[id], let y1 = maxY[id] {
            let lx = CGFloat(x0) / CGFloat(maskW)
            let ly = CGFloat(y0) / CGFloat(maskH)
            let lw = CGFloat(x1 - x0 + 1) / CGFloat(maskW)
            let lh = CGFloat(y1 - y0 + 1) / CGFloat(maskH)
            boundsMap[String(id)] = [
                roiNorm.minX + lx * roiNorm.width,
                roiNorm.minY + ly * roiNorm.height,
                lw * roiNorm.width,
                lh * roiNorm.height
            ]
        }
    }

    // Write raw mask bytes (maskW * maskH uint8)
    let maskPath = (outDir as NSString).appendingPathComponent("mask.bin")
    try Data(maskData).write(to: URL(fileURLWithPath: maskPath), options: .atomic)

    // Write preview overlay showing instance edges
    var rgba = [UInt8](repeating: 0, count: maskW * maskH * 4)
    for y in 0..<maskH {
        for x in 0..<maskW {
            let idx = y * maskW + x
            let id = Int(maskData[idx])
            let out = idx * 4
            var isEdge = false
            if id > 0 {
                let l = x > 0 ? Int(maskData[idx - 1]) : 0
                let r = x + 1 < maskW ? Int(maskData[idx + 1]) : 0
                let u = y > 0 ? Int(maskData[idx - maskW]) : 0
                let d = y + 1 < maskH ? Int(maskData[idx + maskW]) : 0
                isEdge = (l != id || r != id || u != id || d != id)
            }
            if id > 0 && isEdge {
                rgba[out] = 45; rgba[out + 1] = 175; rgba[out + 2] = 255; rgba[out + 3] = 250
            } else if id > 0 {
                rgba[out] = 10; rgba[out + 1] = 42; rgba[out + 2] = 68; rgba[out + 3] = 48
            } else {
                rgba[out] = 0; rgba[out + 1] = 0; rgba[out + 2] = 0; rgba[out + 3] = 135
            }
        }
    }
    let overlayPath = (outDir as NSString).appendingPathComponent("overlay.png")
    if let provider = CGDataProvider(data: Data(rgba) as CFData),
       let overlayCG = CGImage(
           width: maskW, height: maskH, bitsPerComponent: 8, bitsPerPixel: 32,
           bytesPerRow: maskW * 4, space: CGColorSpaceCreateDeviceRGB(),
           bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue),
           provider: provider, decode: nil, shouldInterpolate: true, intent: .defaultIntent
       ) {
        _ = savePNG(overlayCG, to: overlayPath)
    }

    // Generate small cutout thumbnails per instance
    var thumbs: [String: String] = [:]
    let fullW = CGFloat(fullCG.width)
    let fullH = CGFloat(fullCG.height)
    let fullExtent = CGRect(x: 0, y: 0, width: fullW, height: fullH)
    let origCI = CIImage(cgImage: fullCG)

    for id in instanceIDs {
        guard let scaledBuf = try? obs.generateScaledMaskForImage(forInstances: IndexSet([id]), from: handler) else { continue }
        var maskCI = CIImage(cvPixelBuffer: scaledBuf)
        if prep.effectiveROI != nil {
            let rp = prep.pixelRect
            let sx = rp.width / max(1, maskCI.extent.width)
            let sy = rp.height / max(1, maskCI.extent.height)
            maskCI = maskCI
                .transformed(by: CGAffineTransform(scaleX: sx, y: sy))
                .transformed(by: CGAffineTransform(translationX: rp.minX, y: fullH - rp.maxY))
                .composited(over: CIImage(color: .black).cropped(to: fullExtent))
        }
        let blend = CIFilter.blendWithMask()
        blend.inputImage = origCI
        blend.maskImage = maskCI.cropped(to: fullExtent)
        blend.backgroundImage = CIImage.empty()
        guard var outCI = blend.outputImage?.cropped(to: fullExtent) else { continue }
        if let b = boundsMap[String(id)] {
            let pxX = max(0, floor(b[0] * fullW) - 4)
            let pxW = min(fullW - pxX, ceil(b[2] * fullW) + 8)
            let topY = max(0, floor(b[1] * fullH) - 4)
            let pxH = min(fullH - topY, ceil(b[3] * fullH) + 8)
            let ciY = fullH - topY - pxH
            outCI = outCI.cropped(to: CGRect(x: pxX, y: ciY, width: pxW, height: pxH).intersection(fullExtent))
        }
        let longest = max(outCI.extent.width, outCI.extent.height)
        if longest > 120 {
            let s = 120 / longest
            outCI = outCI.transformed(by: CGAffineTransform(scaleX: s, y: s))
        }
        if let thumbCG = ciContext.createCGImage(outCI, from: outCI.extent.integral) {
            let thumbPath = (outDir as NSString).appendingPathComponent("thumb_\(id).png")
            if savePNG(thumbCG, to: thumbPath) {
                thumbs[String(id)] = thumbPath
            }
        }
    }

    let result = AnalyzeOutput(
        width: fullCG.width,
        height: fullCG.height,
        maskWidth: maskW,
        maskHeight: maskH,
        instanceIDs: instanceIDs,
        instanceBounds: boundsMap,
        maskPath: maskPath,
        overlayPath: overlayPath,
        thumbnails: thumbs
    )
    let jsonData = try JSONEncoder().encode(result)
    print(String(data: jsonData, encoding: .utf8) ?? "{}")
}

func runExtract(args: [String]) throws {
    let inputPath = args[2]
    let instancesCSV = args[3]
    let threshold = Double(args[4]) ?? 0.5
    let edgeShift = Double(args[5]) ?? 0.0
    let feather = Double(args[6]) ?? 0.0
    let trim = (args[7] == "1")
    let outPath = args[8]
    let brushPath = args.count > 9 && !args[9].isEmpty ? args[9] : nil
    let roiArg = args.count > 10 && !args[10].isEmpty ? args[10] : nil

    guard let fullCG = loadCGImage(from: inputPath) else {
        throw NSError(domain: "ArtMaruVision", code: 1, userInfo: [NSLocalizedDescriptionKey: "이미지를 읽을 수 없습니다."])
    }

    var strokes: [BrushStroke] = []
    if let bp = brushPath, let data = try? Data(contentsOf: URL(fileURLWithPath: bp)) {
        strokes = (try? JSONDecoder().decode([BrushStroke].self, from: data)) ?? []
    }

    let selectedIDs = instancesCSV.split(separator: ",").compactMap { Int($0.trimmingCharacters(in: .whitespaces)) }
    let fullW = CGFloat(fullCG.width)
    let fullH = CGFloat(fullCG.height)
    let fullExtent = CGRect(x: 0, y: 0, width: fullW, height: fullH)

    var maskCI: CIImage
    var boundsNorm = CGRect.null
    if !selectedIDs.isEmpty {
        let prep = prepareROI(fullCG, roi: parseROI(roiArg))
        let handler = VNImageRequestHandler(cgImage: prep.cg, orientation: .up, options: [:])
        let request = VNGenerateForegroundInstanceMaskRequest()
        try handler.perform([request])
        guard let obs = request.results?.first else {
            throw NSError(domain: "ArtMaruVision", code: 2, userInfo: [NSLocalizedDescriptionKey: "분리할 개체를 찾지 못했습니다."])
        }
        let validIDs = selectedIDs.filter { obs.allInstances.contains($0) }
        guard !validIDs.isEmpty else {
            throw NSError(domain: "ArtMaruVision", code: 2, userInfo: [NSLocalizedDescriptionKey: "선택된 개체를 찾을 수 없습니다."])
        }
        let maskBuf = try obs.generateScaledMaskForImage(forInstances: IndexSet(validIDs), from: handler)
        var rawMask = CIImage(cvPixelBuffer: maskBuf)
        if prep.effectiveROI != nil {
            let rp = prep.pixelRect
            let sx = rp.width / max(1, rawMask.extent.width)
            let sy = rp.height / max(1, rawMask.extent.height)
            rawMask = rawMask
                .transformed(by: CGAffineTransform(scaleX: sx, y: sy))
                .transformed(by: CGAffineTransform(translationX: rp.minX, y: fullH - rp.maxY))
                .composited(over: CIImage(color: .black).cropped(to: fullExtent))
        }
        maskCI = rawMask.cropped(to: fullExtent)

        // Compute instance bounds for trimming
        let lowBuf = obs.instanceMask
        CVPixelBufferLockBaseAddress(lowBuf, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(lowBuf, .readOnly) }
        let mw = CVPixelBufferGetWidth(lowBuf), mh = CVPixelBufferGetHeight(lowBuf)
        let bpr = CVPixelBufferGetBytesPerRow(lowBuf)
        if let base = CVPixelBufferGetBaseAddress(lowBuf) {
            let ptr = base.assumingMemoryBound(to: UInt8.self)
            let idSet = Set(validIDs)
            var x0 = mw, y0 = mh, x1 = -1, y1 = -1
            for y in 0..<mh {
                for x in 0..<mw {
                    if idSet.contains(Int(ptr[y * bpr + x])) {
                        if x < x0 { x0 = x }; if x > x1 { x1 = x }
                        if y < y0 { y0 = y }; if y > y1 { y1 = y }
                    }
                }
            }
            if x1 >= x0 && y1 >= y0 {
                let roiNorm = prep.effectiveROI ?? CGRect(x: 0, y: 0, width: 1, height: 1)
                boundsNorm = CGRect(
                    x: roiNorm.minX + (CGFloat(x0) / CGFloat(mw)) * roiNorm.width,
                    y: roiNorm.minY + (CGFloat(y0) / CGFloat(mh)) * roiNorm.height,
                    width: (CGFloat(x1 - x0 + 1) / CGFloat(mw)) * roiNorm.width,
                    height: (CGFloat(y1 - y0 + 1) / CGFloat(mh)) * roiNorm.height
                )
            }
        }
    } else {
        maskCI = CIImage(color: .black).cropped(to: fullExtent)
    }

    if edgeShift < -0.05 {
        let f = CIFilter.morphologyMinimum()
        f.inputImage = maskCI.clampedToExtent()
        f.radius = Float(abs(edgeShift))
        if let o = f.outputImage { maskCI = o.cropped(to: fullExtent) }
    } else if edgeShift > 0.05 {
        let f = CIFilter.morphologyMaximum()
        f.inputImage = maskCI.clampedToExtent()
        f.radius = Float(edgeShift)
        if let o = f.outputImage { maskCI = o.cropped(to: fullExtent) }
    }

    if abs(threshold - 0.5) >= 0.005 {
        let slope: CGFloat = 5.5
        let bias = 0.5 - CGFloat(threshold) * slope
        let m = CIFilter.colorMatrix()
        m.inputImage = maskCI
        m.rVector = CIVector(x: slope, y: 0, z: 0, w: 0)
        m.gVector = CIVector(x: 0, y: slope, z: 0, w: 0)
        m.bVector = CIVector(x: 0, y: 0, z: slope, w: 0)
        m.aVector = CIVector(x: 0, y: 0, z: 0, w: 1)
        m.biasVector = CIVector(x: bias, y: bias, z: bias, w: 0)
        if let mo = m.outputImage {
            let c = CIFilter.colorClamp()
            c.inputImage = mo
            c.minComponents = CIVector(x: 0, y: 0, z: 0, w: 0)
            c.maxComponents = CIVector(x: 1, y: 1, z: 1, w: 1)
            if let co = c.outputImage { maskCI = co.cropped(to: fullExtent) }
        }
    }

    if feather > 0.05 {
        let b = CIFilter.gaussianBlur()
        b.inputImage = maskCI.clampedToExtent()
        b.radius = Float(feather)
        if let bo = b.outputImage { maskCI = bo.cropped(to: fullExtent) }
    }

    if !strokes.isEmpty, let brushCG = renderBrushMask(strokes: strokes, size: fullExtent.size) {
        maskCI = CIImage(cgImage: brushCG).composited(over: maskCI).cropped(to: fullExtent)
    }

    let blend = CIFilter.blendWithMask()
    blend.inputImage = CIImage(cgImage: fullCG)
    blend.maskImage = maskCI
    blend.backgroundImage = CIImage.empty()
    guard var outCI = blend.outputImage?.cropped(to: fullExtent) else {
        throw NSError(domain: "ArtMaruVision", code: 4, userInfo: [NSLocalizedDescriptionKey: "개체 추출에 실패했습니다."])
    }

    var renderExtent = fullExtent
    if trim {
        for s in strokes where !s.isErase {
            let rx = s.radiusNormalized
            let ry = s.radiusNormalized * (fullW / max(1, fullH))
            for p in s.points where p.count >= 2 {
                let r = CGRect(x: p[0] - rx, y: p[1] - ry, width: rx * 2, height: ry * 2)
                boundsNorm = boundsNorm.isNull ? r : boundsNorm.union(r)
            }
        }
        if !boundsNorm.isNull && !boundsNorm.isEmpty {
            let pad = CGFloat(max(0, edgeShift) + feather * 2.0 + 3.0)
            let pxX = max(0, floor(boundsNorm.minX * fullW) - pad)
            let pxW = min(fullW - pxX, ceil(boundsNorm.width * fullW) + pad * 2)
            let topY = max(0, floor(boundsNorm.minY * fullH) - pad)
            let pxH = min(fullH - topY, ceil(boundsNorm.height * fullH) + pad * 2)
            if pxW >= 2 && pxH >= 2 {
                let ciY = fullH - topY - pxH
                renderExtent = CGRect(x: pxX, y: ciY, width: pxW, height: pxH).intersection(fullExtent)
            }
        }
    }

    outCI = outCI.cropped(to: renderExtent)
    guard let outCG = ciContext.createCGImage(outCI, from: renderExtent),
          savePNG(outCG, to: outPath) else {
        throw NSError(domain: "ArtMaruVision", code: 5, userInfo: [NSLocalizedDescriptionKey: "결과 저장 실패"])
    }

    let cropNorm: [CGFloat] = [
        renderExtent.minX / max(1, fullW),
        (fullH - renderExtent.maxY) / max(1, fullH),
        renderExtent.width / max(1, fullW),
        renderExtent.height / max(1, fullH)
    ]
    let resp: [String: Any] = ["outPath": outPath, "cropRect": cropNorm, "width": outCG.width, "height": outCG.height]
    let data = try JSONSerialization.data(withJSONObject: resp)
    print(String(data: data, encoding: .utf8) ?? "{}")
}

let args = CommandLine.arguments
guard args.count >= 2 else {
    fputs("Usage: vision-helper <analyze|extract> ...\n", stderr)
    exit(1)
}

do {
    switch args[1] {
    case "analyze":
        guard args.count >= 4 else { exit(1) }
        try runAnalyze(inputPath: args[2], outDir: args[3], roiArg: args.count > 4 ? args[4] : nil)
    case "extract":
        guard args.count >= 9 else { exit(1) }
        try runExtract(args: args)
    default:
        fputs("Unknown command: \(args[1])\n", stderr)
        exit(1)
    }
} catch {
    fputs("\(error.localizedDescription)\n", stderr)
    exit(2)
}
