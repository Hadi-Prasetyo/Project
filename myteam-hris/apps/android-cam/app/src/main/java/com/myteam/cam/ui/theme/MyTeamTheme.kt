package com.myteam.cam.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

object MyTeamColors {
    // Nordic Calm Light
    val LightCanvas = Color(0xFFF8FAFC)
    val LightSurface = Color(0xFFFFFFFF)
    val LightBorder = Color(0xFFE2E8F0)
    val LightTextPrimary = Color(0xFF0F172A)
    val LightTextSecondary = Color(0xFF475569)

    // Dark Studio
    val DarkCanvas = Color(0xFF0B1120)
    val DarkSurface = Color(0xFF111827)
    val DarkBorder = Color(0xFF1E293B)
    val DarkTextPrimary = Color(0xFFF8FAFC)
    val DarkTextSecondary = Color(0xFF94A3B8)

    // Semantic Status Colors
    val Emerald = Color(0xFF10B981)
    val Amber = Color(0xFFF59E0B)
    val Rose = Color(0xFFF43F5E)
    val Sky = Color(0xFF0EA5E9)
}

private val NordicLightScheme = lightColorScheme(
    primary = MyTeamColors.LightTextPrimary,
    onPrimary = Color.White,
    secondary = MyTeamColors.Sky,
    onSecondary = Color.White,
    background = MyTeamColors.LightCanvas,
    onBackground = MyTeamColors.LightTextPrimary,
    surface = MyTeamColors.LightSurface,
    onSurface = MyTeamColors.LightTextPrimary,
    surfaceVariant = Color(0xFFF1F5F9),
    onSurfaceVariant = MyTeamColors.LightTextSecondary,
    outline = MyTeamColors.LightBorder,
    error = MyTeamColors.Rose,
    onError = Color.White
)

private val DarkStudioScheme = darkColorScheme(
    primary = MyTeamColors.Sky,
    onPrimary = MyTeamColors.DarkCanvas,
    secondary = MyTeamColors.Emerald,
    onSecondary = MyTeamColors.DarkCanvas,
    background = MyTeamColors.DarkCanvas,
    onBackground = MyTeamColors.DarkTextPrimary,
    surface = MyTeamColors.DarkSurface,
    onSurface = MyTeamColors.DarkTextPrimary,
    surfaceVariant = MyTeamColors.DarkBorder,
    onSurfaceVariant = MyTeamColors.DarkTextSecondary,
    outline = MyTeamColors.DarkBorder,
    error = MyTeamColors.Rose,
    onError = Color.White
)

@Composable
fun MyTeamTheme(
    darkTheme: Boolean = false,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkStudioScheme else NordicLightScheme,
        content = content
    )
}
