import CoreImage
import ExpoModulesCore
import Vision

struct CutoutOptions: Record {
  @Field var outlinePx: Double = 12
}

final class CutoutUnsupportedException: Exception {
  override var reason: String {
    "Subject cut-out requires iOS 17 or later"
  }
}

final class CutoutImageLoadException: GenericException<String> {
  override var reason: String {
    "Could not read the image at \(param)"
  }
}

final class CutoutFailedException: GenericException<String> {
  override var reason: String {
    "Subject cut-out failed: \(param)"
  }
}

public class OtlivVisionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("OtlivVision")

    Function("isCutoutSupported") { () -> Bool in
      if #available(iOS 17.0, *) {
        return true
      }
      return false
    }

    // Runs on the module's background queue (AsyncFunction default), not the JS or main thread.
    AsyncFunction("cutoutSubject") { (imageUri: URL, options: CutoutOptions) -> String? in
      guard #available(iOS 17.0, *) else {
        throw CutoutUnsupportedException()
      }
      let outputUrl = try StickerCutout.makeSticker(
        from: imageUri,
        outlinePx: CGFloat(max(0, min(64, options.outlinePx))),
        outputDirectory: Self.outputDirectory()
      )
      return outputUrl?.absoluteString
    }
  }

  private static func outputDirectory() -> URL {
    let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
      ?? FileManager.default.temporaryDirectory
    let dir = base.appendingPathComponent("OtlivVision", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }
}

@available(iOS 17.0, *)
enum StickerCutout {
  /// Long side of the analysed image (keeps Vision fast and memory low).
  static let maxInputSide: CGFloat = 2048
  /// Long side of the final sticker, outline included.
  static let maxOutputSide: CGFloat = 1024

  /// Returns the PNG file URL, or nil when Vision found no foreground subject.
  static func makeSticker(from url: URL, outlinePx: CGFloat, outputDirectory: URL) throws -> URL? {
    guard url.isFileURL,
          var input = CIImage(contentsOf: url, options: [.applyOrientationProperty: true]) else {
      throw CutoutImageLoadException(url.absoluteString)
    }
    let context = CIContext(options: nil)

    // 1. Upright, downscaled CGImage for Vision.
    input = normalized(scaledToFit: maxInputSide, input)
    guard let cgInput = context.createCGImage(input, from: input.extent) else {
      throw CutoutImageLoadException(url.absoluteString)
    }

    // 2. Foreground instance mask -> subject with transparent background, cropped to its extent.
    let handler = VNImageRequestHandler(cgImage: cgInput, orientation: .up, options: [:])
    let request = VNGenerateForegroundInstanceMaskRequest()
    do {
      try handler.perform([request])
    } catch {
      throw CutoutFailedException(error.localizedDescription)
    }
    guard let observation = request.results?.first, !observation.allInstances.isEmpty else {
      return nil
    }
    let maskedBuffer: CVPixelBuffer
    do {
      maskedBuffer = try observation.generateMaskedImage(
        ofInstances: observation.allInstances,
        from: handler,
        croppedToInstancesExtent: true
      )
    } catch {
      throw CutoutFailedException(error.localizedDescription)
    }

    // 3. Fit the subject so subject + outline stays within maxOutputSide.
    let pad = ceil(outlinePx) + 2
    var subject = normalized(scaledToFit: maxOutputSide - 2 * pad, CIImage(cvPixelBuffer: maskedBuffer))
    subject = subject.transformed(by: CGAffineTransform(translationX: pad, y: pad))
    let canvas = CGRect(
      x: 0,
      y: 0,
      width: ceil(subject.extent.width + 2 * pad),
      height: ceil(subject.extent.height + 2 * pad)
    )

    // 4. White outline: subject alpha -> white silhouette -> dilate by outlinePx -> subject on top.
    var output = subject
    if outlinePx > 0 {
      let clear = CIImage(color: .clear).cropped(to: canvas)
      let paddedSubject = subject.composited(over: clear)
      let silhouette = paddedSubject.applyingFilter("CIColorMatrix", parameters: [
        "inputRVector": CIVector(x: 0, y: 0, z: 0, w: 0),
        "inputGVector": CIVector(x: 0, y: 0, z: 0, w: 0),
        "inputBVector": CIVector(x: 0, y: 0, z: 0, w: 0),
        "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 1),
        "inputBiasVector": CIVector(x: 1, y: 1, z: 1, w: 0),
      ])
      let outline = silhouette
        .applyingFilter("CIMorphologyMaximum", parameters: [kCIInputRadiusKey: outlinePx])
        .cropped(to: canvas)
      output = subject.composited(over: outline)
    }
    output = output.cropped(to: canvas)

    // 5. Write PNG.
    guard let colorSpace = CGColorSpace(name: CGColorSpace.sRGB),
          let png = context.pngRepresentation(of: output, format: .RGBA8, colorSpace: colorSpace, options: [:]) else {
      throw CutoutFailedException("PNG encoding failed")
    }
    let fileUrl = outputDirectory.appendingPathComponent("sticker-\(UUID().uuidString).png")
    do {
      try png.write(to: fileUrl, options: .atomic)
    } catch {
      throw CutoutFailedException(error.localizedDescription)
    }
    return fileUrl
  }

  /// Scales the image down to fit `maxSide` (never up) and moves its extent to the origin.
  private static func normalized(scaledToFit maxSide: CGFloat, _ image: CIImage) -> CIImage {
    var result = image
    let longest = max(result.extent.width, result.extent.height)
    if longest > maxSide, maxSide > 0 {
      let scale = maxSide / longest
      result = result.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    }
    return result.transformed(by: CGAffineTransform(
      translationX: -result.extent.origin.x,
      y: -result.extent.origin.y
    ))
  }
}
