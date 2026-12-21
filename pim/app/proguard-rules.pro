# Приложение не использует рефлексию; правила по умолчанию достаточны.
-dontwarn org.jetbrains.annotations.**

# SQLCipher: классы, вызываемые из нативного кода через JNI
-keep class net.zetetic.database.** { *; }
-keepclassmembers class net.zetetic.database.** { native <methods>; }
-dontwarn net.zetetic.database.**
