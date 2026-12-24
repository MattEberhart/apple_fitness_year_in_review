import AVFoundation
import UIKit

/// Turns the cards into a vertical H.264 video, the one format that Stories, Reels, TikTok and Snapchat all accept.
enum SlideshowVideo {
    private static let size = CGSize(width: 1080, height: 1920)
    private static let framesPerSecond: Int32 = 30
    private static let holdFrames = 75
    private static let slideFrames = 12

    struct Failed: LocalizedError {
        var errorDescription: String? { "The slideshow video could not be created." }
    }

    static func write(_ pngs: [Data], to url: URL) async throws {
        let cards = pngs.compactMap { UIImage(data: $0)?.cgImage }
        guard !cards.isEmpty, cards.count == pngs.count else { throw Failed() }

        let writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
        writer.shouldOptimizeForNetworkUse = true
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264,
            AVVideoWidthKey: size.width,
            AVVideoHeightKey: size.height,
            AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 8_000_000],
            AVVideoColorPropertiesKey: [
                AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2,
                AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2,
                AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2,
            ],
        ])
        let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
            kCVPixelBufferWidthKey as String: size.width,
            kCVPixelBufferHeightKey as String: size.height,
        ])
        writer.add(input)
        guard writer.startWriting(), let pool = adaptor.pixelBufferPool else { throw writer.error ?? Failed() }
        writer.startSession(atSourceTime: .zero)

        var frame: Int64 = 0
        func append(_ buffer: CVPixelBuffer) async throws {
            while !input.isReadyForMoreMediaData {
                guard writer.status == .writing else { throw writer.error ?? Failed() }
                try await Task.sleep(for: .milliseconds(5))
            }
            guard adaptor.append(buffer, withPresentationTime: CMTime(value: frame, timescale: framesPerSecond)) else {
                throw writer.error ?? Failed()
            }
            frame += 1
        }

        for (index, card) in cards.enumerated() {
            let still = try draw([(card, 0)], from: pool)
            for _ in 0..<holdFrames { try await append(still) }
            guard index + 1 < cards.count else { break }
            for step in 1...slideFrames {
                let progress = Double(step) / Double(slideFrames + 1)
                let offset = size.width * progress * progress * (3 - 2 * progress)
                try await append(draw([(card, -offset), (cards[index + 1], size.width - offset)], from: pool))
            }
        }
        input.markAsFinished()
        writer.endSession(atSourceTime: CMTime(value: frame, timescale: framesPerSecond))
        await writer.finishWriting()
        guard writer.status == .completed else { throw writer.error ?? Failed() }
    }

    private static func draw(_ layers: [(CGImage, CGFloat)], from pool: CVPixelBufferPool) throws -> CVPixelBuffer {
        var created: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &created)
        guard let buffer = created else { throw Failed() }
        CVPixelBufferLockBaseAddress(buffer, [])
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        guard let context = CGContext(
            data: CVPixelBufferGetBaseAddress(buffer), width: Int(size.width), height: Int(size.height),
            bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
        else { throw Failed() }
        for (image, x) in layers { context.draw(image, in: CGRect(origin: CGPoint(x: x, y: 0), size: size)) }
        return buffer
    }
}
