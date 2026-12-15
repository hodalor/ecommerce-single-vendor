# Flutter embedding and plugins. R8 shrinks the release build; these keeps stop it
# from removing the classes the engine looks up by name.
-keep class io.flutter.app.** { *; }
-keep class io.flutter.plugin.** { *; }
-keep class io.flutter.util.** { *; }
-keep class io.flutter.view.** { *; }
-keep class io.flutter.** { *; }
-keep class io.flutter.plugins.** { *; }
-dontwarn io.flutter.embedding.**
-keep class com.ebk.ebk.** { *; }
