package com.myteam.cam

import android.app.Application
import com.myteam.cam.sync.SyncScheduler

class MyTeamCamApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        SyncScheduler.enqueueImmediateSync(this)
    }
}
