package expo.modules.bankalerts

import expo.modules.bankalerts.BankAlertChannel.PUSH
import expo.modules.bankalerts.BankAlertChannel.SMS
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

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
  fun saltIsCreatedOnceAndIsRandom() {
    val salt = settings.salt()

    assertEquals(salt, settings.salt())
    assertEquals(salt, ChannelSettings(store).salt())
    assertNotEquals(salt, ChannelSettings(FakeStore()).salt())
    assertTrue(salt.matches(Regex("[0-9a-f]{64}")))
  }
}
