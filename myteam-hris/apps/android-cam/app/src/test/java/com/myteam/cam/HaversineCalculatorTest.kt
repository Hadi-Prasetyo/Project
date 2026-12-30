package com.myteam.cam

import com.myteam.cam.location.HaversineCalculator
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class HaversineCalculatorTest {

    @Test
    fun identicalCoordinatesReturnZeroDistance() {
        val dist = HaversineCalculator.distanceMeters(
            -8.670458,
            115.212629,
            -8.670458,
            115.212629
        )
        assertEquals(0.0, dist, 0.01)
    }

    @Test
    fun distantCoordinatesExceedGeofenceRadius() {
        val dist = HaversineCalculator.distanceMeters(
            -8.67108,
            115.21291,
            -8.670458,
            115.212629
        )
        assertTrue("Expected distance > 50m, got $dist", dist > 50.0)
    }

    @Test
    fun shutterBlockedOnMockLocationOrLowGpsAccuracy() {
        assertFalse(HaversineCalculator.canAllowShutter(isMockLocation = true, accuracyMeters = 8f))
        assertFalse(HaversineCalculator.canAllowShutter(isMockLocation = false, accuracyMeters = 51f))
        assertFalse(HaversineCalculator.canAllowShutter(isMockLocation = false, accuracyMeters = null))
        assertTrue(HaversineCalculator.canAllowShutter(isMockLocation = false, accuracyMeters = 12f))
        assertTrue(HaversineCalculator.canAllowShutter(isMockLocation = false, accuracyMeters = 50f))
    }
}
