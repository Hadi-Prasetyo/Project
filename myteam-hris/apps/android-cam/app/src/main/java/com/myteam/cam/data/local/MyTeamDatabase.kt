package com.myteam.cam.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(entities = [PendingAttendanceEntity::class], version = 1, exportSchema = false)
abstract class MyTeamDatabase : RoomDatabase() {
    abstract fun pendingAttendanceDao(): PendingAttendanceDao

    companion object {
        @Volatile
        private var INSTANCE: MyTeamDatabase? = null

        fun getInstance(context: Context): MyTeamDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    MyTeamDatabase::class.java,
                    "myteam_cam.db"
                ).build().also { INSTANCE = it }
            }
        }
    }
}
