Pod::Spec.new do |s|
  s.name           = 'WidgetData'
  s.version        = '1.0.0'
  s.summary        = 'Hands the home screen widget what it shows'
  s.author         = 'Tiny Fist Bump'
  s.homepage       = 'https://github.com/expo/expo'
  s.license        = 'MIT'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '**/*.swift'
end
