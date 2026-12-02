Pod::Spec.new do |s|
  s.name           = 'OtlivDepthScan'
  s.version        = '0.1.0'
  s.summary        = 'LiDAR shape scan (ARKit scene reconstruction) for Otliv'
  s.description    = 'Presents an ARKit scanner, exports the scanned object mesh as USDZ and previews it with QuickLook.'
  s.author         = 'Otliv'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4'
  }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # ARKit / RealityKit / ModelIO / QuickLook are weak-linked so the app still launches on devices
  # without ARKit support (ARKit is NOT a required device capability).
  s.weak_frameworks = 'ARKit', 'RealityKit', 'ModelIO', 'QuickLook'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
