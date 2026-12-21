package io.github.reslex.pim.ui.theme

import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.TopAppBarColors
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.reslex.pim.R

/** Фирменный красный Reslex (из логотипа). */
val ReslexRed = Color(0xFFC21020)

/**
 * Тема оформления Reslex PIM.
 * brandBar — верхняя панель залита фирменным цветом (иначе — цветом фона).
 */
data class ReslexTheme(
    val id: Int,
    val name: String,
    val description: String,
    val scheme: ColorScheme,
    val dark: Boolean,
    val brandBar: Boolean = false,
)

private val Transparent = Color.Transparent

private val ReslexLight = lightColorScheme(
    primary = ReslexRed, onPrimary = Color.White,
    primaryContainer = Color(0xFFFFDAD6), onPrimaryContainer = Color(0xFF410004),
    secondary = Color(0xFF5D5F66), onSecondary = Color.White,
    secondaryContainer = Color(0xFFE6E5EA), onSecondaryContainer = Color(0xFF1B1B20),
    tertiary = Color(0xFF8A5300), onTertiary = Color.White,
    tertiaryContainer = Color(0xFFFFDDB5), onTertiaryContainer = Color(0xFF2C1600),
    background = Color(0xFFFFFFFF), onBackground = Color(0xFF16171A),
    surface = Color(0xFFFFFFFF), onSurface = Color(0xFF16171A),
    surfaceVariant = Color(0xFFF1F1F3), onSurfaceVariant = Color(0xFF55575E),
    surfaceTint = Transparent,
    outline = Color(0xFF8C8E95), outlineVariant = Color(0xFFDCDDE1),
    inverseSurface = Color(0xFF2B2C30), inverseOnSurface = Color(0xFFF2F2F4), inversePrimary = Color(0xFFFFB4AB),
    error = Color(0xFFB3261E), onError = Color.White, errorContainer = Color(0xFFF9DEDC), onErrorContainer = Color(0xFF410E0B),
    surfaceBright = Color(0xFFFFFFFF), surfaceDim = Color(0xFFE2E2E6),
    surfaceContainerLowest = Color(0xFFFFFFFF), surfaceContainerLow = Color(0xFFF8F8FA),
    surfaceContainer = Color(0xFFF3F3F5), surfaceContainerHigh = Color(0xFFEDEDF0), surfaceContainerHighest = Color(0xFFE7E7EB),
)

private val ReslexDark = darkColorScheme(
    primary = Color(0xFFE5484D), onPrimary = Color.White,
    primaryContainer = Color(0xFF5C0E12), onPrimaryContainer = Color(0xFFFFDAD6),
    secondary = Color(0xFFC6C6CE), onSecondary = Color(0xFF2F3036),
    secondaryContainer = Color(0xFF34353B), onSecondaryContainer = Color(0xFFE3E2E8),
    tertiary = Color(0xFFFFB95C), onTertiary = Color(0xFF462A00),
    tertiaryContainer = Color(0xFF5A3800), onTertiaryContainer = Color(0xFFFFDDB5),
    background = Color(0xFF121316), onBackground = Color(0xFFE6E6EA),
    surface = Color(0xFF121316), onSurface = Color(0xFFE6E6EA),
    surfaceVariant = Color(0xFF26272B), onSurfaceVariant = Color(0xFFC5C6CC),
    surfaceTint = Transparent,
    outline = Color(0xFF8F9097), outlineVariant = Color(0xFF3A3B40),
    inverseSurface = Color(0xFFE6E6EA), inverseOnSurface = Color(0xFF2B2C30), inversePrimary = ReslexRed,
    error = Color(0xFFFFB4AB), onError = Color(0xFF690005), errorContainer = Color(0xFF93000A), onErrorContainer = Color(0xFFFFDAD6),
    surfaceBright = Color(0xFF38393D), surfaceDim = Color(0xFF121316),
    surfaceContainerLowest = Color(0xFF0D0E10), surfaceContainerLow = Color(0xFF1A1B1E),
    surfaceContainer = Color(0xFF1E1F23), surfaceContainerHigh = Color(0xFF26272B), surfaceContainerHighest = Color(0xFF313236),
)

private val Carmine = ReslexLight.copy(
    background = Color(0xFFF5F5F7), surface = Color(0xFFF5F5F7),
    surfaceContainerLowest = Color(0xFFFFFFFF), surfaceContainerLow = Color(0xFFFFFFFF),
    surfaceContainer = Color(0xFFFFFFFF), surfaceContainerHigh = Color(0xFFEDEDF0), surfaceContainerHighest = Color(0xFFE5E5E9),
)

private val Bordeaux = darkColorScheme(
    primary = Color(0xFFFFB3AE), onPrimary = Color(0xFF5E0A12),
    primaryContainer = Color(0xFF7A1420), onPrimaryContainer = Color(0xFFFFDAD6),
    secondary = Color(0xFFE8C08A), onSecondary = Color(0xFF3F2B00),
    secondaryContainer = Color(0xFF4A2A22), onSecondaryContainer = Color(0xFFFFDDB5),
    tertiary = Color(0xFFE8C08A), onTertiary = Color(0xFF3F2B00),
    tertiaryContainer = Color(0xFF5B4100), onTertiaryContainer = Color(0xFFFFDEA6),
    background = Color(0xFF1A0A0D), onBackground = Color(0xFFF3E6E4),
    surface = Color(0xFF1A0A0D), onSurface = Color(0xFFF3E6E4),
    surfaceVariant = Color(0xFF3A1D22), onSurfaceVariant = Color(0xFFD9C2C0),
    surfaceTint = Transparent,
    outline = Color(0xFFA08A88), outlineVariant = Color(0xFF4F3236),
    inverseSurface = Color(0xFFF3E6E4), inverseOnSurface = Color(0xFF2B1418), inversePrimary = ReslexRed,
    error = Color(0xFFFFB4AB), onError = Color(0xFF690005), errorContainer = Color(0xFF93000A), onErrorContainer = Color(0xFFFFDAD6),
    surfaceBright = Color(0xFF452A2E), surfaceDim = Color(0xFF1A0A0D),
    surfaceContainerLowest = Color(0xFF14070A), surfaceContainerLow = Color(0xFF241014),
    surfaceContainer = Color(0xFF2B1418), surfaceContainerHigh = Color(0xFF34191E), surfaceContainerHighest = Color(0xFF3E1F25),
)

private val Cream = lightColorScheme(
    primary = Color(0xFFA3121F), onPrimary = Color.White,
    primaryContainer = Color(0xFFF7D9D2), onPrimaryContainer = Color(0xFF3E0008),
    secondary = Color(0xFF6F5E53), onSecondary = Color.White,
    secondaryContainer = Color(0xFFEADFD3), onSecondaryContainer = Color(0xFF261A12),
    tertiary = Color(0xFF7A5A00), onTertiary = Color.White,
    tertiaryContainer = Color(0xFFFFE08F), onTertiaryContainer = Color(0xFF261A00),
    background = Color(0xFFFAF6EF), onBackground = Color(0xFF2B2420),
    surface = Color(0xFFFAF6EF), onSurface = Color(0xFF2B2420),
    surfaceVariant = Color(0xFFF0E8DC), onSurfaceVariant = Color(0xFF5E534B),
    surfaceTint = Transparent,
    outline = Color(0xFF94877C), outlineVariant = Color(0xFFE0D5C7),
    inverseSurface = Color(0xFF362F2A), inverseOnSurface = Color(0xFFFAF0E6), inversePrimary = Color(0xFFFFB3AE),
    error = Color(0xFFB3261E), onError = Color.White, errorContainer = Color(0xFFF9DEDC), onErrorContainer = Color(0xFF410E0B),
    surfaceBright = Color(0xFFFFFCF7), surfaceDim = Color(0xFFE6DDD0),
    surfaceContainerLowest = Color(0xFFFFFCF7), surfaceContainerLow = Color(0xFFF6F0E6),
    surfaceContainer = Color(0xFFF2EBE0), surfaceContainerHigh = Color(0xFFECE4D8), surfaceContainerHighest = Color(0xFFE6DDD0),
)

private val Graphite = darkColorScheme(
    primary = Color(0xFFFF7A6E), onPrimary = Color(0xFF3B0905),
    primaryContainer = Color(0xFF6E1F18), onPrimaryContainer = Color(0xFFFFDAD5),
    secondary = Color(0xFFB9C3CF), onSecondary = Color(0xFF233039),
    secondaryContainer = Color(0xFF39414B), onSecondaryContainer = Color(0xFFD5DFEB),
    tertiary = Color(0xFFF5C26B), onTertiary = Color(0xFF412D00),
    tertiaryContainer = Color(0xFF5D4200), onTertiaryContainer = Color(0xFFFFDEA6),
    background = Color(0xFF1F2124), onBackground = Color(0xFFE8E9EB),
    surface = Color(0xFF1F2124), onSurface = Color(0xFFE8E9EB),
    surfaceVariant = Color(0xFF2F3236), onSurfaceVariant = Color(0xFFC3C6CB),
    surfaceTint = Transparent,
    outline = Color(0xFF8D9196), outlineVariant = Color(0xFF43474C),
    inverseSurface = Color(0xFFE8E9EB), inverseOnSurface = Color(0xFF2A2D31), inversePrimary = ReslexRed,
    error = Color(0xFFFFB4AB), onError = Color(0xFF690005), errorContainer = Color(0xFF93000A), onErrorContainer = Color(0xFFFFDAD6),
    surfaceBright = Color(0xFF45484C), surfaceDim = Color(0xFF1F2124),
    surfaceContainerLowest = Color(0xFF17191B), surfaceContainerLow = Color(0xFF24272A),
    surfaceContainer = Color(0xFF2A2D31), surfaceContainerHigh = Color(0xFF33363A), surfaceContainerHighest = Color(0xFF3D4044),
)

private val Midnight = darkColorScheme(
    primary = Color(0xFFFF453A), onPrimary = Color.White,
    primaryContainer = Color(0xFF4A0A0A), onPrimaryContainer = Color(0xFFFFDAD6),
    secondary = Color(0xFFBDBDBD), onSecondary = Color(0xFF1C1C1C),
    secondaryContainer = Color(0xFF262626), onSecondaryContainer = Color(0xFFE0E0E0),
    tertiary = Color(0xFFFFB95C), onTertiary = Color(0xFF462A00),
    tertiaryContainer = Color(0xFF3D2600), onTertiaryContainer = Color(0xFFFFDDB5),
    background = Color.Black, onBackground = Color(0xFFEDEDED),
    surface = Color.Black, onSurface = Color(0xFFEDEDED),
    surfaceVariant = Color(0xFF1A1A1A), onSurfaceVariant = Color(0xFFB5B5B5),
    surfaceTint = Transparent,
    outline = Color(0xFF6E6E6E), outlineVariant = Color(0xFF2A2A2A),
    inverseSurface = Color(0xFFEDEDED), inverseOnSurface = Color(0xFF1A1A1A), inversePrimary = ReslexRed,
    error = Color(0xFFFFB4AB), onError = Color(0xFF690005), errorContainer = Color(0xFF93000A), onErrorContainer = Color(0xFFFFDAD6),
    surfaceBright = Color(0xFF2A2A2A), surfaceDim = Color.Black,
    surfaceContainerLowest = Color.Black, surfaceContainerLow = Color(0xFF0B0B0B),
    surfaceContainer = Color(0xFF121212), surfaceContainerHigh = Color(0xFF1A1A1A), surfaceContainerHighest = Color(0xFF242424),
)

private val Contrast = lightColorScheme(
    primary = Color(0xFF9E0010), onPrimary = Color.White,
    primaryContainer = Color(0xFFFFE3E0), onPrimaryContainer = Color(0xFF3A0005),
    secondary = Color(0xFF000000), onSecondary = Color.White,
    secondaryContainer = Color(0xFFE6E6E6), onSecondaryContainer = Color.Black,
    tertiary = Color(0xFF5C3B00), onTertiary = Color.White,
    tertiaryContainer = Color(0xFFFFE0B2), onTertiaryContainer = Color.Black,
    background = Color.White, onBackground = Color.Black,
    surface = Color.White, onSurface = Color.Black,
    surfaceVariant = Color(0xFFF0F0F0), onSurfaceVariant = Color(0xFF1A1A1A),
    surfaceTint = Transparent,
    outline = Color.Black, outlineVariant = Color(0xFF5A5A5A),
    inverseSurface = Color.Black, inverseOnSurface = Color.White, inversePrimary = Color(0xFFFFB4AB),
    error = Color(0xFF8C0009), onError = Color.White, errorContainer = Color(0xFFFFDAD6), onErrorContainer = Color.Black,
    surfaceBright = Color.White, surfaceDim = Color(0xFFDADADA),
    surfaceContainerLowest = Color.White, surfaceContainerLow = Color(0xFFF7F7F7),
    surfaceContainer = Color(0xFFF0F0F0), surfaceContainerHigh = Color(0xFFE8E8E8), surfaceContainerHighest = Color(0xFFE0E0E0),
)

/** Все темы. id 0–2 совместимы с прежними настройками (системная, светлая, тёмная). */
val ReslexThemes = listOf(
    ReslexTheme(0, "Как в системе", "Reslex светлая или тёмная — по настройке телефона", ReslexLight, dark = false),
    ReslexTheme(1, "Reslex светлая", "Белый фон, фирменный красный акцент", ReslexLight, dark = false),
    ReslexTheme(2, "Reslex тёмная", "Графитовый фон, красный акцент", ReslexDark, dark = true),
    ReslexTheme(3, "Кармин", "Красная верхняя панель, как логотип", Carmine, dark = false, brandBar = true),
    ReslexTheme(4, "Бордо", "Тёмное вино, розовый и золотой", Bordeaux, dark = true),
    ReslexTheme(5, "Сливки", "Тёплая бумага и тёмно-красный — для чтения", Cream, dark = false),
    ReslexTheme(6, "Графит", "Нейтральный тёмно-серый, коралловый акцент", Graphite, dark = true),
    ReslexTheme(7, "Полночь", "Чистый чёрный для OLED-экранов", Midnight, dark = true),
    ReslexTheme(8, "Контраст", "Максимальная контрастность", Contrast, dark = false),
)

fun themeById(id: Int): ReslexTheme = ReslexThemes.firstOrNull { it.id == id } ?: ReslexThemes[0]

/** Тема с учётом системной: «Как в системе» (id 0) — Reslex светлая или тёмная по настройке телефона. */
fun resolveTheme(mode: Int, sysDark: Boolean): ReslexTheme {
    val t0 = themeById(mode)
    return if (t0.id == 0) (if (sysDark) ReslexThemes[2] else ReslexThemes[1]).copy(id = 0) else t0
}

/** Текущая тема (для верхней панели и выбора цветов). */
val LocalReslexTheme = staticCompositionLocalOf { ReslexThemes[1] }

/** Цвета верхней панели: в теме «Кармин» — красная заливка, как на логотипе. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun reslexBarColors(): TopAppBarColors {
    val t = LocalReslexTheme.current
    val c = t.scheme
    return if (t.brandBar) TopAppBarDefaults.topAppBarColors(
        containerColor = c.primary, scrolledContainerColor = c.primary,
        titleContentColor = c.onPrimary, navigationIconContentColor = c.onPrimary, actionIconContentColor = c.onPrimary,
    ) else TopAppBarDefaults.topAppBarColors(
        containerColor = c.background, scrolledContainerColor = c.surfaceContainer,
    )
}

/** Не больше 4 dp — без «таблеток» у кнопок, меню и диалогов. */
val SharpShapes = Shapes(
    extraSmall = RoundedCornerShape(2.dp),
    small = RoundedCornerShape(3.dp),
    medium = RoundedCornerShape(4.dp),
    large = RoundedCornerShape(4.dp),
    extraLarge = RoundedCornerShape(4.dp),
)

/** Форма кнопок (Button, OutlinedButton, TextButton…). */
val ButtonShape = RoundedCornerShape(4.dp)

val Inter = FontFamily(
    Font(R.font.inter_regular, FontWeight.Normal),
    Font(R.font.inter_medium, FontWeight.Medium),
    Font(R.font.inter_semibold, FontWeight.SemiBold),
    Font(R.font.inter_bold, FontWeight.Bold),
)

private fun TextStyle.inter(weight: FontWeight? = null, size: Int? = null, line: Int? = null, track: Double? = null) = copy(
    fontFamily = Inter,
    fontWeight = weight ?: fontWeight,
    fontSize = size?.sp ?: fontSize,
    lineHeight = line?.sp ?: lineHeight,
    letterSpacing = track?.sp ?: letterSpacing,
)

private val base = Typography()
val ReslexTypography = Typography(
    displayLarge = base.displayLarge.inter(FontWeight.SemiBold, track = -0.5),
    displayMedium = base.displayMedium.inter(FontWeight.SemiBold, track = -0.4),
    displaySmall = base.displaySmall.inter(FontWeight.SemiBold, track = -0.3),
    headlineLarge = base.headlineLarge.inter(FontWeight.SemiBold, size = 30, line = 36, track = -0.4),
    headlineMedium = base.headlineMedium.inter(FontWeight.SemiBold, size = 26, line = 32, track = -0.3),
    headlineSmall = base.headlineSmall.inter(FontWeight.SemiBold, size = 22, line = 28, track = -0.2),
    titleLarge = base.titleLarge.inter(FontWeight.SemiBold, size = 20, line = 26, track = -0.2),
    titleMedium = base.titleMedium.inter(FontWeight.SemiBold, size = 16, line = 22, track = -0.1),
    titleSmall = base.titleSmall.inter(FontWeight.SemiBold, size = 14, line = 20, track = 0.0),
    bodyLarge = base.bodyLarge.inter(size = 16, line = 24, track = 0.0),
    bodyMedium = base.bodyMedium.inter(size = 14, line = 20, track = 0.0),
    bodySmall = base.bodySmall.inter(size = 12, line = 16, track = 0.1),
    labelLarge = base.labelLarge.inter(FontWeight.Medium, size = 14, line = 20, track = 0.1),
    labelMedium = base.labelMedium.inter(FontWeight.Medium, size = 12, line = 16, track = 0.2),
    labelSmall = base.labelSmall.inter(FontWeight.Medium, size = 11, line = 16, track = 0.3),
)

@Composable
fun ReslexPimTheme(mode: Int, content: @Composable () -> Unit) {
    val t = resolveTheme(mode, isSystemInDarkTheme())
    val ctx = LocalContext.current
    SideEffect {
        // значки строки состояния — светлые на тёмном фоне/красной панели и тёмные на светлом
        val act = ctx as? ComponentActivity ?: return@SideEffect
        val lightIcons = t.dark || t.brandBar
        val bar = Color.Transparent.toArgb()
        val style = if (lightIcons) SystemBarStyle.dark(bar) else SystemBarStyle.light(bar, bar)
        act.enableEdgeToEdge(statusBarStyle = style, navigationBarStyle = if (t.dark) SystemBarStyle.dark(bar) else SystemBarStyle.light(bar, bar))
    }
    CompositionLocalProvider(LocalReslexTheme provides t) {
        MaterialTheme(colorScheme = t.scheme, shapes = SharpShapes, typography = ReslexTypography, content = content)
    }
}

/** Цвета категорий событий/задач (цветовые метки). */
val CategoryColors = listOf(
    Color(0xFF78909C), Color(0xFF43A047), Color(0xFF1E88E5), Color(0xFF8E24AA),
    Color(0xFF00ACC1), Color(0xFFE91E63), Color(0xFFFB8C00), Color(0xFFE53935),
)

val PriorityColors = listOf(Color(0xFF90A4AE), Color(0xFF42A5F5), Color(0xFFFFA726), Color(0xFFE53935))

/** Цвета заметок: светлая и тёмная версия. */
val NoteColorsLight = listOf(
    Color(0x00000000), Color(0xFFFFF59D), Color(0xFFC8E6C9), Color(0xFFBBDEFB),
    Color(0xFFF8BBD0), Color(0xFFFFCCBC), Color(0xFFD1C4E9), Color(0xFFCFD8DC),
)
val NoteColorsDark = listOf(
    Color(0x00000000), Color(0xFF5F5A1E), Color(0xFF2E4D30), Color(0xFF233F5C),
    Color(0xFF5C2A3C), Color(0xFF5C3528), Color(0xFF3D3258), Color(0xFF37474F),
)

val AvatarColors = listOf(
    Color(0xFF5C6BC0), Color(0xFF26A69A), Color(0xFFEF5350), Color(0xFFAB47BC),
    Color(0xFF42A5F5), Color(0xFFFFA726), Color(0xFF66BB6A), Color(0xFF8D6E63),
)
