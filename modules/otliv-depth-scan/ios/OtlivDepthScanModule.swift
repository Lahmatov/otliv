import ARKit
import ExpoModulesCore
import QuickLook
import UIKit

struct DepthScanOptions: Record {
  @Field var title: String?
  @Field var hint: String?
  @Field var doneLabel: String?
  @Field var cancelLabel: String?
}

final class DepthScanUnsupportedException: Exception {
  override var reason: String {
    "This device does not support LiDAR scene reconstruction"
  }
}

final class DepthScanInProgressException: Exception {
  override var reason: String {
    "A depth scan is already in progress"
  }
}

final class MissingViewControllerException: Exception {
  override var reason: String {
    "Could not find a view controller to present the scanner from"
  }
}

final class DepthScanFailedException: GenericException<String> {
  override var reason: String {
    "Depth scan failed: \(param)"
  }
}

public class OtlivDepthScanModule: Module {
  private var scanPromise: Promise?
  private var previewDataSource: QuickLookPreviewSource?

  public func definition() -> ModuleDefinition {
    Name("OtlivDepthScan")

    Function("isSupported") { () -> Bool in
      return ARWorldTrackingConfiguration.isSupported
        && ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)
    }

    AsyncFunction("scan") { (options: DepthScanOptions, promise: Promise) in
      MainActor.assumeIsolated {
        self.startScan(options: options, promise: promise)
      }
    }
    .runOnQueue(.main)

    AsyncFunction("preview") { (uri: URL, promise: Promise) in
      MainActor.assumeIsolated {
        self.presentPreview(url: uri, promise: promise)
      }
    }
    .runOnQueue(.main)
  }

  @MainActor
  private func startScan(options: DepthScanOptions, promise: Promise) {
    guard ARWorldTrackingConfiguration.isSupported,
          ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh) else {
      promise.reject(DepthScanUnsupportedException())
      return
    }
    guard scanPromise == nil else {
      promise.reject(DepthScanInProgressException())
      return
    }
    guard let presenter = appContext?.utilities?.currentViewController() else {
      promise.reject(MissingViewControllerException())
      return
    }

    scanPromise = promise
    let texts = DepthScannerTexts(
      title: options.title ?? "3D scan",
      hint: options.hint ?? "Move slowly around the object, keeping it in the centre.",
      done: options.doneLabel ?? "Done",
      cancel: options.cancelLabel ?? "Cancel"
    )
    let scanner = DepthScannerViewController(texts: texts, outputDirectory: Self.outputDirectory())
    scanner.onFinish = { [weak self] outcome in
      guard let self else { return }
      let pending = self.scanPromise
      self.scanPromise = nil
      switch outcome {
      case .cancelled:
        pending?.resolve(nil)
      case .failed(let message):
        pending?.reject(DepthScanFailedException(message))
      case .success(let result):
        pending?.resolve(result.toDictionary())
      }
    }
    scanner.modalPresentationStyle = .fullScreen
    presenter.present(scanner, animated: true)
  }

  @MainActor
  private func presentPreview(url: URL, promise: Promise) {
    guard url.isFileURL, FileManager.default.fileExists(atPath: url.path) else {
      promise.resolve(false)
      return
    }
    let item = url as NSURL
    guard QLPreviewController.canPreview(item) else {
      promise.resolve(false)
      return
    }
    guard let presenter = appContext?.utilities?.currentViewController() else {
      promise.resolve(false)
      return
    }
    // QLPreviewController holds its data source and delegate weakly, so keep a strong reference.
    let source = QuickLookPreviewSource(url: url) { [weak self] in
      self?.previewDataSource = nil
      promise.resolve(true)
    }
    previewDataSource = source
    let controller = QLPreviewController()
    controller.dataSource = source
    controller.delegate = source
    presenter.present(controller, animated: true)
  }

  private static func outputDirectory() -> URL {
    let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first
      ?? FileManager.default.temporaryDirectory
    let dir = base.appendingPathComponent("OtlivDepthScan", isDirectory: true)
    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
    return dir
  }
}

@MainActor
final class QuickLookPreviewSource: NSObject, QLPreviewControllerDataSource, QLPreviewControllerDelegate {
  private let url: URL
  private let onDismiss: () -> Void

  init(url: URL, onDismiss: @escaping () -> Void) {
    self.url = url
    self.onDismiss = onDismiss
  }

  func numberOfPreviewItems(in controller: QLPreviewController) -> Int {
    return 1
  }

  func previewController(_ controller: QLPreviewController, previewItemAt index: Int) -> QLPreviewItem {
    return url as NSURL
  }

  func previewControllerDidDismiss(_ controller: QLPreviewController) {
    onDismiss()
  }
}
