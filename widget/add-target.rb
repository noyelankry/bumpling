# Adds the widget to the generated ios/ project. Run once after `expo prebuild`, before `pod install`; see README.
require 'xcodeproj'

project = Xcodeproj::Project.open(File.join(__dir__, '../ios/TinyFistBump.xcodeproj'))
abort 'The widget is already in the project.' if project.targets.any? { |t| t.name == 'TinyFistBumpWidget' }
app = project.targets.find { |t| t.name == 'TinyFistBump' }
settings = app.build_configurations.first.build_settings
app_id = settings['PRODUCT_BUNDLE_IDENTIFIER']

app.build_configurations.each do |c|
  c.build_settings['APP_BUNDLE_ID'] = app_id
  c.build_settings['CODE_SIGN_ENTITLEMENTS'] = '../widget/AppGroup.entitlements'
end

widget = project.new_target(:app_extension, 'TinyFistBumpWidget', :ios, '17.0', nil, :swift)
group = project.main_group.new_group('TinyFistBumpWidget', '../widget')
widget.add_file_references([group.new_file('TinyFistBumpWidget.swift')])
widget.add_resources([group.new_file('Assets.xcassets'), group.new_file('Poppins_600SemiBold.ttf')])
widget.build_configurations.each do |c|
  c.build_settings.merge!(
    'APP_BUNDLE_ID' => app_id,
    'PRODUCT_BUNDLE_IDENTIFIER' => "#{app_id}.widget",
    'PRODUCT_NAME' => '$(TARGET_NAME)',
    'DEVELOPMENT_TEAM' => settings['DEVELOPMENT_TEAM'],
    'CODE_SIGN_STYLE' => 'Automatic',
    'CODE_SIGN_ENTITLEMENTS' => '../widget/AppGroup.entitlements',
    'INFOPLIST_FILE' => '../widget/Info.plist',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'INFOPLIST_KEY_CFBundleDisplayName' => 'Tiny Fist',
    'MARKETING_VERSION' => '1.0.0',
    'CURRENT_PROJECT_VERSION' => settings['CURRENT_PROJECT_VERSION'] || '1',
    'SWIFT_VERSION' => '5.0',
    'TARGETED_DEVICE_FAMILY' => '1',
    'APPLICATION_EXTENSION_API_ONLY' => 'YES',
    'SKIP_INSTALL' => 'YES',
    'LD_RUNPATH_SEARCH_PATHS' => '$(inherited) @executable_path/Frameworks @executable_path/../../Frameworks'
  )
end

app.add_dependency(widget)
embed = app.new_copy_files_build_phase('Embed Foundation Extensions')
embed.symbol_dst_subfolder_spec = :plug_ins
embed.add_file_reference(widget.product_reference).settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
project.save
