Pod::Spec.new do |s|
  s.name           = 'OtlivVision'
  s.version        = '0.1.0'
  s.summary        = 'On-device subject cut-out (sticker) for Otliv'
  s.description    = 'Uses Vision VNGenerateForegroundInstanceMaskRequest (iOS 17+) to cut the subject out of a photo and add a white outline.'
  s.author         = 'Otliv'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = {
    :ios => '16.4'
  }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  # Swift/Objective-C compatibility
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
