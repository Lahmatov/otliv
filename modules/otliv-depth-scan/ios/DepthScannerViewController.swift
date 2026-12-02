import ARKit
import RealityKit
import UIKit

struct DepthScannerTexts {
  let title: String
  let hint: String
  let done: String
  let cancel: String
}

enum DepthScanOutcome {
  case cancelled
  case failed(String)
  case success(DepthScanResultPayload)
}

/// Keeps ARSessionDelegate (a nonisolated protocol) out of the main-actor view controller.
final class DepthSessionObserver: NSObject, ARSessionDelegate {
  var onFailure: ((String) -> Void)?

  func session(_ session: ARSession, didFailWithError error: Error) {
    let message = error.localizedDescription
    DispatchQueue.main.async { [weak self] in
      self?.onFailure?(message)
    }
  }
}

/// Full-screen LiDAR scanner: shows the camera with the live reconstructed mesh, a centre reticle,
/// a hint and Done / Cancel. On Done it exports the mesh around the centre point.
final class DepthScannerViewController: UIViewController {
  var onFinish: ((DepthScanOutcome) -> Void)?

  private let texts: DepthScannerTexts
  private let outputDirectory: URL
  private let sessionObserver = DepthSessionObserver()
  private var arView: ARView!
  private let titleLabel = UILabel()
  private let hintLabel = UILabel()
  private let reticle = UIView()
  private let doneButton = UIButton(type: .system)
  private let cancelButton = UIButton(type: .system)
  private let spinner = UIActivityIndicatorView(style: .large)
  private var finished = false
  private var processing = false

  init(texts: DepthScannerTexts, outputDirectory: URL) {
    self.texts = texts
    self.outputDirectory = outputDirectory
    super.init(nibName: nil, bundle: nil)
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) is not supported")
  }

  override var supportedInterfaceOrientations: UIInterfaceOrientationMask {
    return .portrait
  }

  override var prefersStatusBarHidden: Bool {
    return true
  }

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .black

    arView = ARView(frame: view.bounds, cameraMode: .ar, automaticallyConfigureSession: false)
    arView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    // Live wireframe of the reconstructed mesh, so the user sees what is being captured.
    arView.debugOptions.insert(.showSceneUnderstanding)
    view.addSubview(arView)

    sessionObserver.onFailure = { [weak self] message in
      self?.finish(.failed(message))
    }
    arView.session.delegate = sessionObserver

    buildOverlay()
  }

  override func viewWillAppear(_ animated: Bool) {
    super.viewWillAppear(animated)
    UIApplication.shared.isIdleTimerDisabled = true
    let configuration = ARWorldTrackingConfiguration()
    if ARWorldTrackingConfiguration.supportsSceneReconstruction(.meshWithClassification) {
      configuration.sceneReconstruction = .meshWithClassification
    } else {
      configuration.sceneReconstruction = .mesh
    }
    configuration.environmentTexturing = .none
    arView.session.run(configuration, options: [.resetTracking, .removeExistingAnchors])
  }

  override func viewWillDisappear(_ animated: Bool) {
    super.viewWillDisappear(animated)
    UIApplication.shared.isIdleTimerDisabled = false
    arView.session.pause()
  }

  // MARK: - UI

  private func buildOverlay() {
    titleLabel.text = texts.title
    titleLabel.font = .preferredFont(forTextStyle: .headline)
    titleLabel.adjustsFontForContentSizeCategory = true
    titleLabel.textColor = .white
    titleLabel.textAlignment = .center
    titleLabel.numberOfLines = 0

    hintLabel.text = texts.hint
    hintLabel.font = .preferredFont(forTextStyle: .subheadline)
    hintLabel.adjustsFontForContentSizeCategory = true
    hintLabel.textColor = .white
    hintLabel.textAlignment = .center
    hintLabel.numberOfLines = 0

    let header = UIStackView(arrangedSubviews: [titleLabel, hintLabel])
    header.axis = .vertical
    header.spacing = 4
    header.isLayoutMarginsRelativeArrangement = true
    header.directionalLayoutMargins = NSDirectionalEdgeInsets(top: 12, leading: 16, bottom: 12, trailing: 16)
    header.backgroundColor = UIColor.black.withAlphaComponent(0.45)
    header.layer.cornerRadius = 16
    header.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(header)

    reticle.layer.borderColor = UIColor.white.cgColor
    reticle.layer.borderWidth = 3
    reticle.layer.cornerRadius = 22
    reticle.isUserInteractionEnabled = false
    reticle.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(reticle)

    var cancelConfig = UIButton.Configuration.gray()
    cancelConfig.title = texts.cancel
    cancelConfig.cornerStyle = .capsule
    cancelConfig.buttonSize = .large
    cancelButton.configuration = cancelConfig
    cancelButton.addTarget(self, action: #selector(cancelTapped), for: .touchUpInside)

    var doneConfig = UIButton.Configuration.filled()
    doneConfig.title = texts.done
    doneConfig.cornerStyle = .capsule
    doneConfig.buttonSize = .large
    doneButton.configuration = doneConfig
    doneButton.addTarget(self, action: #selector(doneTapped), for: .touchUpInside)

    let buttons = UIStackView(arrangedSubviews: [cancelButton, doneButton])
    buttons.axis = .horizontal
    buttons.spacing = 16
    buttons.distribution = .fillEqually
    buttons.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(buttons)

    spinner.color = .white
    spinner.hidesWhenStopped = true
    spinner.translatesAutoresizingMaskIntoConstraints = false
    view.addSubview(spinner)

    let guide = view.safeAreaLayoutGuide
    NSLayoutConstraint.activate([
      header.topAnchor.constraint(equalTo: guide.topAnchor, constant: 12),
      header.leadingAnchor.constraint(equalTo: guide.leadingAnchor, constant: 16),
      header.trailingAnchor.constraint(equalTo: guide.trailingAnchor, constant: -16),

      reticle.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      reticle.centerYAnchor.constraint(equalTo: view.centerYAnchor),
      reticle.widthAnchor.constraint(equalToConstant: 44),
      reticle.heightAnchor.constraint(equalToConstant: 44),

      spinner.centerXAnchor.constraint(equalTo: view.centerXAnchor),
      spinner.centerYAnchor.constraint(equalTo: view.centerYAnchor),

      buttons.leadingAnchor.constraint(equalTo: guide.leadingAnchor, constant: 16),
      buttons.trailingAnchor.constraint(equalTo: guide.trailingAnchor, constant: -16),
      buttons.bottomAnchor.constraint(equalTo: guide.bottomAnchor, constant: -16),
      buttons.heightAnchor.constraint(greaterThanOrEqualToConstant: 50),
    ])
  }

  private func setBusy(_ busy: Bool) {
    processing = busy
    doneButton.isEnabled = !busy
    reticle.isHidden = busy
    if busy {
      spinner.startAnimating()
    } else {
      spinner.stopAnimating()
    }
  }

  private func nudgeHint() {
    UIView.animate(withDuration: 0.15, animations: {
      self.hintLabel.transform = CGAffineTransform(scaleX: 1.08, y: 1.08)
    }, completion: { _ in
      UIView.animate(withDuration: 0.15) {
        self.hintLabel.transform = .identity
      }
    })
    UINotificationFeedbackGenerator().notificationOccurred(.warning)
  }

  // MARK: - Actions

  @objc private func cancelTapped() {
    finish(.cancelled)
  }

  @objc private func doneTapped() {
    guard !processing, let frame = arView.session.currentFrame else {
      nudgeHint()
      return
    }
    let meshAnchors = frame.anchors.compactMap { $0 as? ARMeshAnchor }
    guard !meshAnchors.isEmpty else {
      // Nothing reconstructed yet — keep scanning.
      nudgeHint()
      return
    }

    let centre = CGPoint(x: arView.bounds.midX, y: arView.bounds.midY)
    var target: SIMD3<Float>?
    if let hit = arView.raycast(from: centre, allowing: .estimatedPlane, alignment: .any).first {
      let t = hit.worldTransform.columns.3
      target = SIMD3<Float>(t.x, t.y, t.z)
    }
    let cameraTransform = frame.camera.transform
    let capturedImage = frame.capturedImage
    let orientation = Self.imageOrientation(for: view.window?.windowScene?.interfaceOrientation ?? .portrait)
    let directory = outputDirectory

    setBusy(true)
    arView.session.pause()

    DispatchQueue.global(qos: .userInitiated).async {
      let outcome: DepthScanOutcome
      do {
        let payload = try DepthMeshExporter.export(
          meshAnchors: meshAnchors,
          target: target,
          cameraTransform: cameraTransform,
          capturedImage: capturedImage,
          imageOrientation: orientation,
          outputDirectory: directory
        )
        outcome = .success(payload)
      } catch {
        outcome = .failed(error.localizedDescription)
      }
      DispatchQueue.main.async { [weak self] in
        self?.finish(outcome)
      }
    }
  }

  private func finish(_ outcome: DepthScanOutcome) {
    guard !finished else { return }
    finished = true
    arView?.session.pause()
    let callback = onFinish
    onFinish = nil
    if presentingViewController != nil {
      dismiss(animated: true) {
        callback?(outcome)
      }
    } else {
      callback?(outcome)
    }
  }

  /// The ARKit camera image is always in sensor (landscape-right) orientation.
  private static func imageOrientation(for interfaceOrientation: UIInterfaceOrientation) -> CGImagePropertyOrientation {
    switch interfaceOrientation {
    case .portraitUpsideDown:
      return .left
    case .landscapeLeft:
      return .down
    case .landscapeRight:
      return .up
    default:
      return .right
    }
  }
}
