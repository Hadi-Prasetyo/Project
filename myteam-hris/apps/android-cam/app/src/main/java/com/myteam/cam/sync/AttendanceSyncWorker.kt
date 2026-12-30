package com.myteam.cam.sync

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import com.myteam.cam.data.SessionStore
import com.myteam.cam.data.local.MyTeamDatabase
import com.myteam.cam.data.network.MyTeamApiClient
import java.io.File

/**
 * Idempotent offline sync worker:
 * 1) POST /api/attendance/proof-upload (WebP)
 * 2) POST /api/attendance/clock (with idempotency_key)
 * 3) On HTTP 200 OK -> delete Room queue row AND delete local cacheDir WebP file.
 */
class AttendanceSyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val session = SessionStore(applicationContext).getSession() ?: return Result.success()
        val dao = MyTeamDatabase.getInstance(applicationContext).pendingAttendanceDao()
        val api = MyTeamApiClient()

        val pendingItems = dao.getAllPending()
        if (pendingItems.isEmpty()) return Result.success()

        var anyFailed = false

        for (item in pendingItems) {
            try {
                val proofFile = File(item.photoPath)

                // Step 1: Upload proof WebP if not already uploaded on an earlier retry
                val photoUrl: String
                val photoHash: String
                if (item.uploadedPhotoUrl != null) {
                    photoUrl = item.uploadedPhotoUrl
                    photoHash = item.photoHash
                } else {
                    if (!proofFile.exists()) {
                        dao.deleteByKey(item.idempotencyKey)
                        continue
                    }
                    val uploadRes = api.uploadWebpProof(session.accessToken, proofFile)
                    photoUrl = uploadRes.photoUrl
                    photoHash = uploadRes.photoHash
                    dao.markPhotoUploaded(item.idempotencyKey, photoUrl, photoHash)
                }

                // Step 2: Submit idempotent clock record
                val httpCode = api.submitClock(
                    token = session.accessToken,
                    clockType = item.clockType,
                    photoUrl = photoUrl,
                    photoHash = photoHash,
                    latitude = item.latitude,
                    longitude = item.longitude,
                    gpsAccuracyM = item.gpsAccuracyM,
                    addressText = item.addressText,
                    deviceIdHash = item.deviceIdHash,
                    isMockLocation = item.isMockLocation,
                    idempotencyKey = item.idempotencyKey
                )

                // Step 3: Auto-clean Room entry & cacheDir photo immediately after HTTP 200 OK
                if (httpCode == 200) {
                    dao.deleteByKey(item.idempotencyKey)
                    if (proofFile.exists()) {
                        proofFile.delete()
                    }
                } else {
                    dao.markFailed(item.idempotencyKey)
                    anyFailed = true
                }
            } catch (_: Exception) {
                dao.markFailed(item.idempotencyKey)
                anyFailed = true
            }
        }

        return if (anyFailed) Result.retry() else Result.success()
    }
}
