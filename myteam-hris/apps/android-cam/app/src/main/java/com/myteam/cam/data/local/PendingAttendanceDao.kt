package com.myteam.cam.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

@Dao
interface PendingAttendanceDao {
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun enqueue(item: PendingAttendanceEntity)

    @Query("SELECT * FROM pending_attendance ORDER BY serverTimeWitaDisplay DESC")
    fun observeAll(): Flow<List<PendingAttendanceEntity>>

    @Query("SELECT * FROM pending_attendance ORDER BY rowid ASC")
    suspend fun getAllPending(): List<PendingAttendanceEntity>

    @Query(
        "UPDATE pending_attendance SET uploadedPhotoUrl = :photoUrl, photoHash = :photoHash, syncStatus = 'UPLOADING' WHERE idempotencyKey = :key"
    )
    suspend fun markPhotoUploaded(key: String, photoUrl: String, photoHash: String)

    @Query(
        "UPDATE pending_attendance SET syncStatus = 'FAILED', retryCount = retryCount + 1 WHERE idempotencyKey = :key"
    )
    suspend fun markFailed(key: String)

    @Query("DELETE FROM pending_attendance WHERE idempotencyKey = :key")
    suspend fun deleteByKey(key: String)
}
