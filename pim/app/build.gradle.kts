plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "com.epim.android"
    compileSdk = 34

    defaultConfig {
        // новый ключ подписи → новый идентификатор: ставится рядом со старой сборкой (com.epim.android),
        // данные переносятся через «База данных → Экспорт / Открыть файл»
        applicationId = "io.github.reslex.pim"
        minSdk = 26
        targetSdk = 34
        versionCode = 200
        versionName = "2.0.0"
        // SQLCipher содержит нативные библиотеки: оставляем актуальные архитектуры
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
    }

    signingConfigs {
        // Ключ подписи релиза: keystore/reslex-release.p12 (PKCS#12, RSA 4096, псевдоним «reslex»),
        // защищён паролем, который хранится только в секрете GitHub Actions RESLEX_KEYSTORE_PASSWORD.
        // Другой ключ: RESLEX_KEYSTORE (путь), RESLEX_KEY_ALIAS, RESLEX_KEY_PASSWORD.
        // Без пароля релиз подписывается отладочным ключом сборщика (такой APK не обновит подписанный).
        val storePass = System.getenv("RESLEX_KEYSTORE_PASSWORD").orEmpty()
        if (storePass.isNotEmpty()) create("release") {
            storeFile = System.getenv("RESLEX_KEYSTORE")?.takeIf { it.isNotBlank() }?.let { file(it) }
                ?: rootProject.file("keystore/reslex-release.p12")
            storePassword = storePass
            keyAlias = System.getenv("RESLEX_KEY_ALIAS")?.takeIf { it.isNotBlank() } ?: "reslex"
            keyPassword = System.getenv("RESLEX_KEY_PASSWORD")?.takeIf { it.isNotBlank() } ?: storePass
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            signingConfig = signingConfigs.findByName("release") ?: signingConfigs.getByName("debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    buildFeatures {
        compose = true
    }
    testOptions {
        // методы android.jar в JVM-тестах возвращают значения по умолчанию, а не бросают исключение
        unitTests.isReturnDefaultValues = true
    }
    packaging {
        resources { excludes += "/META-INF/{AL2.0,LGPL2.1}" }
        // нативные библиотеки SQLCipher хранятся в APK сжатыми — файл меньше в 2 раза
        jniLibs { useLegacyPackaging = true }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.foundation)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons.extended)
    implementation(libs.kotlinx.coroutines.android)
    implementation("net.zetetic:sqlcipher-android:4.6.1@aar")
    implementation(libs.androidx.sqlite)
    // сайты ReslexCMS: WebView-мост и фоновая проверка событий
    implementation(libs.androidx.webkit)
    implementation(libs.androidx.work.runtime)
    testImplementation("junit:junit:4.13.2")
}

// Веб-приложение редакции ReslexCMS (../../mobile/www) — в assets/www APK.
abstract class CopyReslexWww : DefaultTask() {
    @get:InputDirectory
    @get:PathSensitive(PathSensitivity.RELATIVE)
    abstract val source: DirectoryProperty

    @get:OutputDirectory
    abstract val output: DirectoryProperty

    @get:javax.inject.Inject
    abstract val fs: FileSystemOperations

    @TaskAction
    fun copy() {
        val src = source
        val dst = output.dir("www")
        fs.sync(object : Action<CopySpec> {
            override fun execute(spec: CopySpec) {
                spec.from(src)
                spec.into(dst)
                spec.exclude("**/.DS_Store")
            }
        })
    }
}

val copyReslexWww = tasks.register<CopyReslexWww>("copyReslexWww") {
    source.set(rootProject.layout.projectDirectory.dir("../mobile/www"))
}

androidComponents {
    onVariants { variant ->
        variant.sources.assets?.addGeneratedSourceDirectory(copyReslexWww, CopyReslexWww::output)
    }
}
