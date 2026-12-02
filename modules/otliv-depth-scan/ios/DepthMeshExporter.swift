import ARKit
import CoreImage
import Foundation
import Metal
import ModelIO
import simd

struct DepthScanResultPayload {
  let modelUrl: URL
  let format: String
  let previewUrl: URL?
  let sizeCm: SIMD3<Float>?

  func toDictionary() -> [String: Any] {
    var dict: [String: Any] = [
      "modelUri": modelUrl.absoluteString,
      "format": format,
      "previewUri": previewUrl?.absoluteString ?? NSNull(),
      "sizeCm": NSNull(),
    ]
    if let size = sizeCm {
      dict["sizeCm"] = [
        "x": Double((size.x * 10).rounded() / 10),
        "y": Double((size.y * 10).rounded() / 10),
        "z": Double((size.z * 10).rounded() / 10),
      ]
    }
    return dict
  }
}

struct DepthExportError: LocalizedError {
  let message: String
  var errorDescription: String? { message }
}

/// Turns ARKit scene-reconstruction mesh anchors into a small mesh of the object at the centre of
/// the screen and writes it to disk (USDZ via ModelIO, PLY as a fallback).
enum DepthMeshExporter {
  /// Keep triangles whose vertices are all within this distance (metres) of the object point.
  static let radius: Float = 0.35
  /// Below this many triangles the classification / support-plane filters are skipped.
  static let minTriangles = 30

  static func export(
    meshAnchors: [ARMeshAnchor],
    target: SIMD3<Float>?,
    cameraTransform: simd_float4x4,
    capturedImage: CVPixelBuffer,
    imageOrientation: CGImagePropertyOrientation,
    outputDirectory: URL
  ) throws -> DepthScanResultPayload {
    let meshes = meshAnchors.map { AnchorMesh(anchor: $0) }
    guard let centre = target ?? nearestPointOnCameraRay(meshes: meshes, cameraTransform: cameraTransform) else {
      throw DepthExportError(message: "No surface found at the centre of the screen")
    }

    // 1. Triangles near the object point, preferably without floor / table / walls.
    var selection = selectTriangles(meshes: meshes, centre: centre, skipSurfaces: true)
    if selection.indices.count / 3 < minTriangles {
      selection = selectTriangles(meshes: meshes, centre: centre, skipSurfaces: false)
    }
    // 2. Drop the flat support surface (sand, table) when classification was not available.
    let withoutSupport = removeSupportPlane(selection)
    if withoutSupport.indices.count / 3 >= minTriangles {
      selection = withoutSupport
    }
    guard selection.indices.count / 3 >= 4 else {
      throw DepthExportError(message: "Not enough geometry captured — move around the object a little longer")
    }

    // 3. Bounding box (world space: Y is up) and recentre so the model stands on the origin.
    var minP = SIMD3<Float>(repeating: .greatestFiniteMagnitude)
    var maxP = SIMD3<Float>(repeating: -.greatestFiniteMagnitude)
    for p in selection.positions {
      minP = simd_min(minP, p)
      maxP = simd_max(maxP, p)
    }
    let size = (maxP - minP) * 100
    let origin = SIMD3<Float>((minP.x + maxP.x) / 2, minP.y, (minP.z + maxP.z) / 2)
    let positions = selection.positions.map { $0 - origin }

    // 4. Write the model.
    let stamp = "\(Int(Date().timeIntervalSince1970))-\(UUID().uuidString.prefix(8))"
    let usdzUrl = outputDirectory.appendingPathComponent("scan-\(stamp).usdz")
    var modelUrl = usdzUrl
    var format = "usdz"
    do {
      try writeUSDZ(positions: positions, indices: selection.indices, to: usdzUrl)
    } catch {
      let plyUrl = outputDirectory.appendingPathComponent("scan-\(stamp).ply")
      try writePLY(positions: positions, indices: selection.indices, to: plyUrl)
      modelUrl = plyUrl
      format = "ply"
    }

    // 5. Preview PNG from the camera frame (best effort).
    let previewUrl = outputDirectory.appendingPathComponent("scan-\(stamp).png")
    let wrotePreview = writePreview(pixelBuffer: capturedImage, orientation: imageOrientation, to: previewUrl)

    return DepthScanResultPayload(
      modelUrl: modelUrl,
      format: format,
      previewUrl: wrotePreview ? previewUrl : nil,
      sizeCm: size
    )
  }

  // MARK: - Geometry extraction

  struct AnchorMesh {
    let positions: [SIMD3<Float>]
    let indices: [UInt32]
    let classifications: [UInt8]?

    init(anchor: ARMeshAnchor) {
      let geometry = anchor.geometry

      let vertices = geometry.vertices
      let vertexBase = vertices.buffer.contents()
      var positions = [SIMD3<Float>]()
      positions.reserveCapacity(vertices.count)
      for i in 0..<vertices.count {
        let offset = vertices.offset + vertices.stride * i
        let x = vertexBase.load(fromByteOffset: offset, as: Float.self)
        let y = vertexBase.load(fromByteOffset: offset + 4, as: Float.self)
        let z = vertexBase.load(fromByteOffset: offset + 8, as: Float.self)
        let world = anchor.transform * SIMD4<Float>(x, y, z, 1)
        positions.append(SIMD3<Float>(world.x, world.y, world.z))
      }

      let faces = geometry.faces
      let indexCount = faces.count * faces.indexCountPerPrimitive
      let faceBase = faces.buffer.contents()
      var indices = [UInt32]()
      indices.reserveCapacity(indexCount)
      for i in 0..<indexCount {
        if faces.bytesPerIndex == 2 {
          indices.append(UInt32(faceBase.load(fromByteOffset: i * 2, as: UInt16.self)))
        } else {
          indices.append(faceBase.load(fromByteOffset: i * 4, as: UInt32.self))
        }
      }

      var classifications: [UInt8]?
      if let source = geometry.classification {
        let base = source.buffer.contents()
        var values = [UInt8]()
        values.reserveCapacity(source.count)
        for i in 0..<source.count {
          values.append(base.load(fromByteOffset: source.offset + source.stride * i, as: UInt8.self))
        }
        classifications = values
      }

      self.positions = positions
      self.indices = indices
      self.classifications = classifications
    }
  }

  struct Selection {
    var positions: [SIMD3<Float>] = []
    var indices: [UInt32] = []
  }

  /// ARMeshClassification raw values that describe the surroundings rather than the object.
  private static let surfaceClasses: Set<UInt8> = [
    UInt8(ARMeshClassification.wall.rawValue),
    UInt8(ARMeshClassification.floor.rawValue),
    UInt8(ARMeshClassification.ceiling.rawValue),
    UInt8(ARMeshClassification.table.rawValue),
  ]

  static func selectTriangles(meshes: [AnchorMesh], centre: SIMD3<Float>, skipSurfaces: Bool) -> Selection {
    var selection = Selection()
    let radiusSquared = radius * radius
    for mesh in meshes {
      var remap = [UInt32: UInt32]()
      let triangleCount = mesh.indices.count / 3
      for face in 0..<triangleCount {
        if skipSurfaces, let classes = mesh.classifications, face < classes.count,
           surfaceClasses.contains(classes[face]) {
          continue
        }
        let a = mesh.indices[face * 3]
        let b = mesh.indices[face * 3 + 1]
        let c = mesh.indices[face * 3 + 2]
        guard Int(max(a, b, c)) < mesh.positions.count else { continue }
        let inside = [a, b, c].allSatisfy { simd_distance_squared(mesh.positions[Int($0)], centre) <= radiusSquared }
        guard inside else { continue }
        for index in [a, b, c] {
          if let mapped = remap[index] {
            selection.indices.append(mapped)
          } else {
            let mapped = UInt32(selection.positions.count)
            remap[index] = mapped
            selection.positions.append(mesh.positions[Int(index)])
            selection.indices.append(mapped)
          }
        }
      }
    }
    return selection
  }

  /// Removes nearly horizontal triangles lying at the lowest height of the selection.
  static func removeSupportPlane(_ selection: Selection) -> Selection {
    guard !selection.positions.isEmpty else { return selection }
    let heights = selection.positions.map { $0.y }.sorted()
    let supportY = heights[min(heights.count - 1, heights.count / 20)]
    let tolerance: Float = 0.012

    var result = Selection()
    var remap = [UInt32: UInt32]()
    let triangleCount = selection.indices.count / 3
    for face in 0..<triangleCount {
      let ids = [selection.indices[face * 3], selection.indices[face * 3 + 1], selection.indices[face * 3 + 2]]
      let p = ids.map { selection.positions[Int($0)] }
      let normal = simd_normalize(simd_cross(p[1] - p[0], p[2] - p[0]))
      let flat = abs(normal.y) > 0.9
      let low = p.allSatisfy { $0.y < supportY + tolerance }
      if flat && low { continue }
      for index in ids {
        if let mapped = remap[index] {
          result.indices.append(mapped)
        } else {
          let mapped = UInt32(result.positions.count)
          remap[index] = mapped
          result.positions.append(selection.positions[Int(index)])
          result.indices.append(mapped)
        }
      }
    }
    return result
  }

  /// When the centre raycast found nothing, use the mesh vertex closest to the camera's view ray.
  static func nearestPointOnCameraRay(meshes: [AnchorMesh], cameraTransform: simd_float4x4) -> SIMD3<Float>? {
    let origin = SIMD3<Float>(cameraTransform.columns.3.x, cameraTransform.columns.3.y, cameraTransform.columns.3.z)
    let forward = -simd_normalize(SIMD3<Float>(cameraTransform.columns.2.x, cameraTransform.columns.2.y, cameraTransform.columns.2.z))
    var best: SIMD3<Float>?
    var bestScore = Float.greatestFiniteMagnitude
    for mesh in meshes {
      for p in mesh.positions {
        let along = simd_dot(p - origin, forward)
        guard along > 0.1, along < 3 else { continue }
        let offRay = simd_distance(p, origin + forward * along)
        // Prefer points close to the ray, then closer to the camera.
        let score = offRay * 10 + along * 0.1
        if offRay < 0.08, score < bestScore {
          bestScore = score
          best = p
        }
      }
    }
    return best
  }

  // MARK: - Writers

  static func writeUSDZ(positions: [SIMD3<Float>], indices: [UInt32], to url: URL) throws {
    guard MDLAsset.canExportFileExtension("usdz") else {
      throw DepthExportError(message: "USDZ export is not available on this iOS version")
    }
    var flat = [Float]()
    flat.reserveCapacity(positions.count * 3)
    for p in positions {
      flat.append(p.x)
      flat.append(p.y)
      flat.append(p.z)
    }

    let allocator = MDLMeshBufferDataAllocator()
    let vertexData = flat.withUnsafeBufferPointer { Data(buffer: $0) }
    let indexData = indices.withUnsafeBufferPointer { Data(buffer: $0) }
    let vertexBuffer = allocator.newBuffer(with: vertexData, type: .vertex)
    let indexBuffer = allocator.newBuffer(with: indexData, type: .index)

    let material = MDLMaterial(name: "scan", scatteringFunction: MDLPhysicallyPlausibleScatteringFunction())
    material.setProperty(MDLMaterialProperty(name: "baseColor", semantic: .baseColor, float3: SIMD3<Float>(0.86, 0.80, 0.70)))
    material.setProperty(MDLMaterialProperty(name: "roughness", semantic: .roughness, float: 0.8))

    let submesh = MDLSubmesh(
      indexBuffer: indexBuffer,
      indexCount: indices.count,
      indexType: .uInt32,
      geometryType: .triangles,
      material: material
    )

    let descriptor = MDLVertexDescriptor()
    descriptor.attributes[0] = MDLVertexAttribute(
      name: MDLVertexAttributePosition,
      format: .float3,
      offset: 0,
      bufferIndex: 0
    )
    descriptor.layouts[0] = MDLVertexBufferLayout(stride: MemoryLayout<Float>.stride * 3)

    let mesh = MDLMesh(
      vertexBuffer: vertexBuffer,
      vertexCount: positions.count,
      descriptor: descriptor,
      submeshes: [submesh]
    )
    mesh.name = "scan"
    mesh.addNormals(withAttributeNamed: MDLVertexAttributeNormal, creaseThreshold: 0.5)

    let asset = MDLAsset(bufferAllocator: allocator)
    asset.add(mesh)
    try? FileManager.default.removeItem(at: url)
    try asset.export(to: url)
    guard FileManager.default.fileExists(atPath: url.path) else {
      throw DepthExportError(message: "USDZ export produced no file")
    }
  }

  /// Binary little-endian PLY mesh (fallback when USDZ export is unavailable).
  static func writePLY(positions: [SIMD3<Float>], indices: [UInt32], to url: URL) throws {
    let faceCount = indices.count / 3
    var data = Data()
    let header = """
    ply
    format binary_little_endian 1.0
    comment Otliv depth scan (metres, Y up)
    element vertex \(positions.count)
    property float x
    property float y
    property float z
    element face \(faceCount)
    property list uchar uint vertex_indices
    end_header

    """
    data.append(header.data(using: .ascii)!)
    for p in positions {
      for value in [p.x, p.y, p.z] {
        var le = value.bitPattern.littleEndian
        withUnsafeBytes(of: &le) { data.append(contentsOf: $0) }
      }
    }
    for face in 0..<faceCount {
      data.append(UInt8(3))
      for k in 0..<3 {
        var le = indices[face * 3 + k].littleEndian
        withUnsafeBytes(of: &le) { data.append(contentsOf: $0) }
      }
    }
    try data.write(to: url, options: .atomic)
  }

  static func writePreview(pixelBuffer: CVPixelBuffer, orientation: CGImagePropertyOrientation, to url: URL) -> Bool {
    var image = CIImage(cvPixelBuffer: pixelBuffer).oriented(orientation)
    let longest = max(image.extent.width, image.extent.height)
    if longest > 1280 {
      let scale = 1280 / longest
      image = image.transformed(by: CGAffineTransform(scaleX: scale, y: scale))
    }
    image = image.transformed(by: CGAffineTransform(translationX: -image.extent.origin.x, y: -image.extent.origin.y))
    let context = CIContext(options: nil)
    guard let colorSpace = CGColorSpace(name: CGColorSpace.sRGB),
          let png = context.pngRepresentation(of: image, format: .RGBA8, colorSpace: colorSpace, options: [:]) else {
      return false
    }
    do {
      try png.write(to: url, options: .atomic)
      return true
    } catch {
      return false
    }
  }
}
