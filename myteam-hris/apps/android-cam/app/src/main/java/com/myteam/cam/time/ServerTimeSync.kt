package com.myteam.cam.time

import android.os.SystemClock
import java.time.Instant
import java.time.ZoneId
import java.time.format.DateTimeFormatter

/**
 * Anchors authoritative server epoch (from GET /api/server-time) against monotonic
 * SystemClock.elapsedRealtime() so watermark time cannot be spoofed by changing phone time.
 * Attendance ON_TIME vs LATE is always determined server-side.
 */
class ServerTimeSync {
    private val witaZone: ZoneId = ZoneId.of("Asia/Makassar")
    private val displayFormatter: DateTimeFormatter =
        DateTimeFormatter.ofPattern("dd MMM yyyy HH:mm:ss 'WITA'")
    private val isoFormatter: DateTimeFormatter =
        DateTimeFormatter.ISO_OFFSET_DATE_TIME

    @Volatile
    private var syncedServerEpochMs: Long? = null

    @Volatile
    private var syncedElapsedRealtimeMs: Long = 0L

    fun updateFromServerEpoch(serverEpochMs: Long) {
        syncedServerEpochMs = serverEpochMs
        syncedElapsedRealtimeMs = SystemClock.elapsedRealtime()
    }

    fun isSynced(): Boolean = syncedServerEpochMs != null

    fun currentServerInstant(): Instant? {
        val baseEpoch = syncedServerEpochMs ?: return null
        val elapsedDelta = SystemClock.elapsedRealtime() - syncedElapsedRealtimeMs
        return Instant.ofEpochMilli(baseEpoch + elapsedDelta)
    }

    fun formatWitaDisplay(): String {
        val instant = currentServerInstant() ?: return "Sinkronisasi jam server..."
        return instant.atZone(witaZone).format(displayFormatter)
    }

    fun formatWitaIso(): String? {
        val instant = currentServerInstant() ?: return null
        return instant.atZone(witaZone).format(isoFormatter)
    }
}
