package expo.modules.bankalerts

import expo.modules.bankalerts.BankAlertChannel.PUSH
import expo.modules.bankalerts.BankAlertChannel.SMS
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

private const val NU = "com.nu.production"
private const val NEQUI = "com.nequi.MobileApp"

class ChannelSettingsTest {
  private val store = FakeStore()
  private var now = 1_000L
  private val settings = ChannelSettings(store) { now }

  @Test
  fun channelsStartDisabledAndAreIndependent() {
    assertFalse(settings.isEnabled(PUSH))

    settings.setEnabled(PUSH, true)

    assertTrue(settings.isEnabled(PUSH))
    assertFalse(settings.isEnabled(SMS))
  }

  @Test
  fun enablingSetsTheWatermarkToNow() {
    settings.setEnabled(PUSH, true)

    assertEquals(1_000L, settings.watermark(PUSH))
  }

  @Test
  fun enablingAnEnabledChannelKeepsTheWatermark() {
    settings.setEnabled(PUSH, true)
    now = 5_000

    settings.setEnabled(PUSH, true)

    assertEquals(1_000L, settings.watermark(PUSH))
  }

  @Test
  fun enablingAgainAfterDisablingMovesTheWatermark() {
    settings.setEnabled(PUSH, true)
    settings.setEnabled(PUSH, false)
    now = 5_000

    settings.setEnabled(PUSH, true)

    assertEquals(5_000L, settings.watermark(PUSH))
  }

  @Test
  fun watermarkNeverGoesBack() {
    settings.setEnabled(PUSH, true)
    settings.advanceWatermark(PUSH, 3_000)

    settings.advanceWatermark(PUSH, 2_000)

    assertEquals(3_000L, settings.watermark(PUSH))
  }

  @Test
  fun aFailedEnableIsReportedAndLeavesTheChannelDisabled() {
    store.failWrites = true

    assertThrows(IllegalStateException::class.java) { settings.setEnabled(PUSH, true) }

    assertFalse(settings.isEnabled(PUSH))
  }

  @Test
  fun aFailedDisableIsReportedAndStopsTheCapture() {
    settings.setEnabled(PUSH, true)
    store.failWrites = true

    assertThrows(IllegalStateException::class.java) { settings.setEnabled(PUSH, false) }

    assertFalse(settings.isEnabled(PUSH))
  }

  @Test
  fun disablingAgainAfterAFailedWriteReachesTheDisk() {
    settings.setEnabled(PUSH, true)
    store.failWrites = true
    assertThrows(IllegalStateException::class.java) { settings.setEnabled(PUSH, false) }
    assertTrue(ChannelSettings(store.reopened()).isEnabled(PUSH))

    store.failWrites = false
    settings.setEnabled(PUSH, false)

    assertFalse(ChannelSettings(store.reopened()).isEnabled(PUSH))
  }

  @Test
  fun noBankIsChosenAtFirst() {
    assertEquals(emptySet<String>(), settings.pushSources())
    assertNull(settings.pushSourceSince(NU))
  }

  @Test
  fun theChoiceAndItsDatesAreStoredInOneWrite() {
    settings.setPushSources(setOf(NU, NEQUI))

    assertEquals(1, store.writes)
    val restarted = ChannelSettings(store.reopened())
    assertEquals(setOf(NU, NEQUI), restarted.pushSources())
    assertEquals(1_000L, restarted.pushSourceSince(NU))
    assertEquals(1_000L, restarted.pushSourceSince(NEQUI))
  }

  @Test
  fun addingABankKeepsTheDatesOfTheOthers() {
    settings.setPushSources(setOf(NU))
    now = 5_000

    settings.setPushSources(setOf(NU, NEQUI))

    assertEquals(1_000L, settings.pushSourceSince(NU))
    assertEquals(5_000L, settings.pushSourceSince(NEQUI))
  }

  @Test
  fun choosingABankAgainRenewsItsDate() {
    settings.setPushSources(setOf(NU))
    settings.setPushSources(emptySet())
    assertEquals(emptySet<String>(), settings.pushSources())
    now = 5_000

    settings.setPushSources(setOf(NU))

    assertEquals(5_000L, settings.pushSourceSince(NU))
  }

  @Test
  fun aPackageOutsideTheListIsRejectedAndNothingIsStored() {
    assertThrows(IllegalArgumentException::class.java) {
      settings.setPushSources(setOf(NU, "com.whatsapp"))
    }

    assertEquals(0, store.writes)
    assertEquals(emptySet<String>(), settings.pushSources())
  }

  @Test
  fun aFailedChoiceIsReportedAndAddsNoBank() {
    settings.setPushSources(setOf(NU))
    now = 5_000
    store.failWrites = true

    assertThrows(IllegalStateException::class.java) { settings.setPushSources(setOf(NU, NEQUI)) }

    assertEquals(setOf(NU), settings.pushSources())
    assertEquals(1_000L, settings.pushSourceSince(NU))
    assertEquals(setOf(NU), ChannelSettings(store.reopened()).pushSources())
  }

  @Test
  fun aFailedRemovalStopsTheCaptureAndCanBeRetried() {
    settings.setPushSources(setOf(NU, NEQUI))
    store.failWrites = true

    assertThrows(IllegalStateException::class.java) { settings.setPushSources(setOf(NU)) }
    assertEquals(setOf(NU), settings.pushSources())

    store.failWrites = false
    settings.setPushSources(setOf(NU))

    assertEquals(setOf(NU), ChannelSettings(store.reopened()).pushSources())
  }

  @Test
  fun saltIsCreatedOnceAndIsRandom() {
    val salt = settings.salt()

    assertEquals(salt, settings.salt())
    assertEquals(salt, ChannelSettings(store).salt())
    assertNotEquals(salt, ChannelSettings(FakeStore()).salt())
    assertTrue(salt.matches(Regex("[0-9a-f]{64}")))
  }
}
