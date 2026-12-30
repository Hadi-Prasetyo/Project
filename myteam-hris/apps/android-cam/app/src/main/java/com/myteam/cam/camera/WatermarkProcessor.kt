package com.myteam.cam.camera

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Build
import com.myteam.cam.security.DeviceIdProvider
import java.io.ByteArrayOutputStream
import java.io.File
import java.util.Locale
import kotlin.math.max
import kotlin.math.roundToInt

data class WatermarkMetadata(
    val clockType: String, // "IN" or "OUT"
    val employeeName: String,
    val nip: String,
    val divisionName: String,
    val serverTimeWita: String,
    val latitude: Double,
    val longitude: Double,
    val addressText: String,
    val distanceFromOfficeM: Double,
    val deviceIdHash: String
)

data class ProcessedProof(
    val cacheFile: File,
    val photoHash: String,
    val sizeBytes: Int
)

object WatermarkProcessor {
    private const val MAX_DIMENSION_PX = 960
    private const val INITIAL_WEBP_QUALITY = 72
    private const val TARGET_MAX_BYTES = 125 * 1024 // ~80-120 KB target

    /**
     * Scales bitmap to <= 960px, burns immutable Canvas watermark (badge, identity,
     * WITA server time, coordinates & address, Haversine distance, 8-char hash),
     * and compresses to WebP inside cacheDir (never public gallery).
     */
    fun burnWatermarkAndCompressWebp(
        context: Context,
        source: Bitmap,
        meta: WatermarkMetadata,
        idempotencyKey: String
    ): ProcessedProof {
        val scaled = scaleToMaxEdge(source, MAX_DIMENSION_PX)
        val mutable = scaled.copy(Bitmap.Config.ARGB_8888, true)
        if (scaled !== source) {
            scaled.recycle()
        }

        val verificationSeed = listOf(
            idempotencyKey,
            meta.nip,
            meta.clockType,
            meta.serverTimeWita,
            "%.6f".format(Locale.US, meta.latitude),
            "%.6f".format(Locale.US, meta.longitude),
            meta.deviceIdHash.take(12)
        ).joinToString("|")
        val shortHash = DeviceIdProvider.sha256Hex(verificationSeed).take(8)

        drawWatermarkOverlay(mutable, meta, shortHash)

        val webpBytes = compressAdaptiveWebp(mutable)
        mutable.recycle()

        val proofsDir = File(context.cacheDir, "proofs").apply { mkdirs() }
        val outputFile = File(proofsDir, "proof_${idempotencyKey}.webp")
        outputFile.writeBytes(webpBytes)

        val fileHash = DeviceIdProvider.sha256Hex(webpBytes).take(8)
        return ProcessedProof(
            cacheFile = outputFile,
            photoHash = fileHash,
            sizeBytes = webpBytes.size
        )
    }

    private fun scaleToMaxEdge(bitmap: Bitmap, maxEdge: Int): Bitmap {
        val longest = max(bitmap.width, bitmap.height)
        if (longest <= maxEdge) return bitmap
        val ratio = maxEdge.toFloat() / longest.toFloat()
        val targetW = (bitmap.width * ratio).roundToInt().coerceAtLeast(1)
        val targetH = (bitmap.height * ratio).roundToInt().coerceAtLeast(1)
        return Bitmap.createScaledBitmap(bitmap, targetW, targetH, true)
    }

    private fun drawWatermarkOverlay(
        bitmap: Bitmap,
        meta: WatermarkMetadata,
        shortHash: String
    ) {
        val canvas = Canvas(bitmap)
        val w = bitmap.width.toFloat()
        val h = bitmap.height.toFloat()
        val pad = w * 0.032f

        // Top-left mode badge: CLOCK IN (Emerald) / CLOCK OUT (Sky)
        val badgeColor = if (meta.clockType == "IN") {
            Color.parseColor("#10B981")
        } else {
            Color.parseColor("#0EA5E9")
        }
        val badgePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = badgeColor }
        val badgeTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.WHITE
            textSize = (w * 0.034f).coerceIn(18f, 34f)
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val badgeLabel = "CLOCK ${meta.clockType}"
        val badgeTextWidth = badgeTextPaint.measureText(badgeLabel)
        val badgeRect = RectF(
            pad,
            pad,
            pad + badgeTextWidth + pad * 1.4f,
            pad + badgeTextPaint.textSize * 1.9f
        )
        canvas.drawRoundRect(badgeRect, 14f, 14f, badgePaint)
        canvas.drawText(
            badgeLabel,
            badgeRect.left + pad * 0.7f,
            badgeRect.bottom - badgeTextPaint.textSize * 0.55f,
            badgeTextPaint
        )

        // Bottom translucent metadata card
        val panelHeight = (h * 0.24f).coerceIn(165f, 245f)
        val panelRect = RectF(pad, h - panelHeight - pad, w - pad, h - pad)
        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.argb(215, 11, 17, 32)
        }
        canvas.drawRoundRect(panelRect, 18f, 18f, bgPaint)

        val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#F8FAFC")
            textSize = (w * 0.032f).coerceIn(18f, 30f)
            typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
        }
        val bodyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#CBD5E1")
            textSize = (w * 0.025f).coerceIn(14f, 23f)
            typeface = Typeface.MONOSPACE
        }
        val accentPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.parseColor("#34D399")
            textSize = (w * 0.026f).coerceIn(15f, 24f)
            typeface = Typeface.create(Typeface.MONOSPACE, Typeface.BOLD)
        }

        val leftX = panelRect.left + pad * 0.8f
        var cursorY = panelRect.top + titlePaint.textSize * 1.4f
        val lineGap = bodyPaint.textSize * 1.45f

        canvas.drawText(
            "${meta.employeeName} (${meta.nip}) • ${meta.divisionName}",
            leftX,
            cursorY,
            titlePaint
        )
        cursorY += lineGap
        canvas.drawText("SERVER: ${meta.serverTimeWita}", leftX, cursorY, accentPaint)
        cursorY += lineGap
        canvas.drawText(
            "GPS: %.6f, %.6f • Jarak: %.1f m".format(
                Locale.US,
                meta.latitude,
                meta.longitude,
                meta.distanceFromOfficeM
            ),
            leftX,
            cursorY,
            bodyPaint
        )
        cursorY += lineGap
        val truncatedAddr = if (meta.addressText.length > 52) {
            meta.addressText.take(49) + "..."
        } else {
            meta.addressText
        }
        canvas.drawText(truncatedAddr, leftX, cursorY, bodyPaint)
        cursorY += lineGap
        canvas.drawText(
            "HASH: #$shortHash • MyTeam Cam Live Anti-Fraud",
            leftX,
            cursorY,
            bodyPaint
        )
    }

    @Suppress("DEPRECATION")
    private fun compressAdaptiveWebp(bitmap: Bitmap): ByteArray {
        val format = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Bitmap.CompressFormat.WEBP_LOSSY
        } else {
            Bitmap.CompressFormat.WEBP
        }

        var quality = INITIAL_WEBP_QUALITY
        var output: ByteArray
        do {
            val stream = ByteArrayOutputStream()
            bitmap.compress(format, quality, stream)
            output = stream.toByteArray()
            quality -= 10
        } while (output.size > TARGET_MAX_BYTES && quality >= 42)
        return output
    }
}
