package expo.modules.bankalerts

import expo.modules.bankalerts.BankAlertChannel.PUSH
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test

private const val NU = "com.nu.production"
private const val NEQUI = "com.nequi.MobileApp"
private const val BANCOLOMBIA = "co.com.bancolombia.personas.superapp"
private const val SHELL = "com.android.shell"

class PushCaptureTest {
  private val store = FakeStore()
  private var now = 1_000L
  private val delivered = mutableListOf<BankAlert>()
  private var failuresLeft = 0
  private var textReads = 0

  private val settings = newSettings().apply {
    setEnabled(PUSH, true)
    setPushSources(setOf(NU, NEQUI))
  }
  private val capture = newCapture()

  private fun newSettings() = ChannelSettings(store) { now }

  // A second instance over the same store behaves like a restarted process.
  private fun newCapture(acceptShell: Boolean = false) =
    PushCapture(newSettings(), acceptShell) { alert ->
      if (failuresLeft > 0) {
        failuresLeft--
        false
      } else {
        delivered.add(alert)
      }
    }

  private fun posted(
    postTime: Long,
    packageName: String = NU,
    text: String? = "text $postTime",
    key: String = "key",
    shownTime: Long = 0,
    isGroupSummary: Boolean = false,
    isOngoing: Boolean = false
  ) = PostedNotification(key, packageName, postTime, shownTime, isGroupSummary, isOngoing) {
    textReads++
    NotificationText("Title", null, null, text)
  }

  private fun deliveredTimes() = delivered.map { it.receivedAt }

  @Test
  fun buildsTheAlertFromAnAllowedPackage() {
    capture.onPosted(posted(2_000, text = "body"))

    val alert = delivered.single()
    assertEquals(PUSH, alert.channel)
    assertEquals("Title\nbody", alert.text)
    assertEquals(2_000L, alert.receivedAt)
    assertEquals(AlertKeys(settings.salt()).source(PUSH, NU), alert.sourceKey)
  }

  @Test
  fun onlyExactBankPackagesAreAcceptedAndOthersAreNotRead() {
    val rejected = listOf(SHELL, "com.nu.production.fake", "com.nequi.mobileapp", "com.whatsapp")
    rejected.forEach { capture.onPosted(posted(2_000, packageName = it)) }
    assertEquals(0, textReads)
    assertTrue(delivered.isEmpty())

    capture.onPosted(posted(2_000, packageName = NEQUI))
    assertEquals(1, delivered.size)
  }

  @Test
  fun shellIsAcceptedOnlyInQaBuilds() {
    settings.setPushSources(emptySet())

    newCapture(acceptShell = true).onPosted(posted(2_000, packageName = SHELL))

    assertEquals(1, delivered.size)
  }

  @Test
  fun withoutAChoiceNoBankIsRead() {
    settings.setPushSources(emptySet())

    capture.onPosted(posted(2_000))
    capture.onConnected { listOf(posted(3_000, packageName = NEQUI)) }

    assertEquals(0, textReads)
    assertTrue(delivered.isEmpty())
  }

  @Test
  fun aBankThatWasNotChosenIsNotRead() {
    capture.onPosted(posted(2_000, packageName = BANCOLOMBIA))
    assertEquals(0, textReads)
    assertTrue(delivered.isEmpty())

    settings.setPushSources(setOf(BANCOLOMBIA))
    capture.onPosted(posted(2_000, packageName = BANCOLOMBIA))

    assertEquals(1, delivered.size)
  }

  @Test
  fun aLiveNotificationPostedBeforeItsBankWasChosenIsNotRead() {
    now = 5_000
    settings.setPushSources(setOf(NU, BANCOLOMBIA))

    capture.onPosted(posted(4_999, packageName = BANCOLOMBIA))
    capture.onPosted(posted(5_000, packageName = BANCOLOMBIA))

    assertEquals(0, textReads)
  }

  @Test
  fun reconnectingDoesNotReadWhatABankPostedBeforeItWasChosen() {
    now = 5_000
    settings.setPushSources(setOf(NU, BANCOLOMBIA))

    capture.onConnected {
      listOf(
        posted(3_000, packageName = BANCOLOMBIA),
        posted(4_000),
        posted(6_000, packageName = BANCOLOMBIA)
      )
    }

    assertEquals(listOf(4_000L, 6_000L), deliveredTimes())
    assertEquals(2, textReads)
  }

  @Test
  fun skippedNotificationsDoNotMoveTheWatermark() {
    now = 5_000
    settings.setPushSources(setOf(NU, BANCOLOMBIA))

    capture.onConnected {
      listOf(posted(3_000, packageName = BANCOLOMBIA), posted(4_000, packageName = NEQUI))
    }

    assertEquals(1_000L, settings.watermark(PUSH))
    assertTrue(delivered.isEmpty())
  }

  @Test
  fun aChoiceThatCouldNotBeStoredIsNotRead() {
    store.failWrites = true
    assertThrows(IllegalStateException::class.java) {
      settings.setPushSources(setOf(NU, BANCOLOMBIA))
    }

    capture.onPosted(posted(2_000, packageName = BANCOLOMBIA))

    assertEquals(0, textReads)
  }

  @Test
  fun aDisabledChannelReadsNothing() {
    settings.setEnabled(PUSH, false)
    var listed = false

    capture.onPosted(posted(2_000))
    capture.onConnected {
      listed = true
      listOf(posted(2_000))
    }

    assertEquals(false, listed)
    assertEquals(0, textReads)
    assertTrue(delivered.isEmpty())
  }

  @Test
  fun groupSummariesAndOngoingNotificationsAreNotRead() {
    capture.onPosted(posted(2_000, isGroupSummary = true))
    capture.onPosted(posted(2_000, isOngoing = true))

    assertEquals(0, textReads)
    assertTrue(delivered.isEmpty())
  }

  @Test
  fun anEmptyBodyIsDiscarded() {
    capture.onPosted(posted(2_000, text = null))

    assertTrue(delivered.isEmpty())
  }

  @Test
  fun missedNotificationsAreProcessedOnceAndInOrder() {
    val active = listOf(posted(4_000), posted(2_000), posted(3_000))

    capture.onConnected { active }
    newCapture().onConnected { active }

    assertEquals(listOf(2_000L, 3_000L, 4_000L), deliveredTimes())
  }

  @Test
  fun aLiveNotificationIsNotRepeatedAfterReconnecting() {
    capture.onPosted(posted(2_000))

    newCapture().onConnected { listOf(posted(2_000), posted(3_000)) }

    assertEquals(listOf(2_000L, 3_000L), deliveredTimes())
  }

  @Test
  fun notificationsFromBeforeTheActivationAreNotRead() {
    capture.onConnected { listOf(posted(999), posted(1_000)) }

    assertEquals(0, textReads)
  }

  @Test
  fun enablingAgainWhileEnabledDoesNotLoseMissedNotifications() {
    now = 5_000
    settings.setEnabled(PUSH, true)

    capture.onConnected { listOf(posted(3_000)) }

    assertEquals(listOf(3_000L), deliveredTimes())
  }

  @Test
  fun notificationsReceivedWhileDisabledStayUnreadAfterEnabling() {
    settings.setEnabled(PUSH, false)
    now = 5_000
    settings.setEnabled(PUSH, true)

    capture.onConnected { listOf(posted(3_000), posted(6_000)) }

    assertEquals(listOf(6_000L), deliveredTimes())
  }

  @Test
  fun liveNotificationsOutOfOrderAreAllProcessed() {
    capture.onPosted(posted(3_000))
    capture.onPosted(posted(2_000))
    newCapture().onConnected { listOf(posted(2_000), posted(3_000)) }

    assertEquals(listOf(3_000L, 2_000L), deliveredTimes())
  }

  @Test
  fun missedNotificationsWithTheSamePostTimeAreAllProcessed() {
    capture.onConnected { listOf(posted(2_000, key = "a"), posted(2_000, key = "b")) }

    assertEquals(2, delivered.size)
  }

  @Test
  fun anAlertThatCouldNotBeDeliveredIsRetriedOnReconnect() {
    val active = listOf(posted(2_000), posted(3_000))
    failuresLeft = 1
    capture.onConnected { active }
    assertTrue(delivered.isEmpty())

    newCapture().onConnected { active }

    assertEquals(listOf(2_000L, 3_000L), deliveredTimes())
  }

  @Test
  fun notificationsReceivedWithoutAccessAreNotReadAfterItReturns() {
    now = 2_000
    capture.onDisconnected(hasAccess = false)

    newCapture().onConnected { listOf(posted(3_000)) }

    assertEquals(0, textReads)
    assertFalse(settings.isEnabled(PUSH))
  }

  @Test
  fun anUnbindThatKeepsTheAccessDoesNotLoseMissedNotifications() {
    capture.onDisconnected(hasAccess = true)

    newCapture().onConnected { listOf(posted(3_000)) }

    assertEquals(listOf(3_000L), deliveredTimes())
  }

  @Test
  fun losingTheAccessWithAFailingDiskStillStopsThisProcess() {
    store.failWrites = true
    capture.onDisconnected(hasAccess = false)

    newCapture().onConnected { listOf(posted(3_000)) }

    assertEquals(0, textReads)
  }

  @Test
  fun equalAlertsUnderTheSameKeyDifferByTheirInstant() {
    capture.onPosted(posted(2_000, text = "same"))
    capture.onPosted(posted(3_000, text = "same"))
    capture.onPosted(posted(4_000, text = "same", shownTime = 3_900))

    assertEquals(3, delivered.map { it.receptionKey }.toSet().size)
    assertEquals(1, delivered.map { it.sourceKey }.toSet().size)
  }

  @Test
  fun readingTheSameNotificationAgainGivesTheSameReceptionKey() {
    val notification = posted(2_000, shownTime = 1_900)
    capture.onPosted(notification)
    newCapture().onPosted(notification)

    assertEquals(delivered[0].receptionKey, delivered[1].receptionKey)
  }

  @Test
  fun theNotificationOwnTimeTakesPrecedenceOverThePostTime() {
    capture.onPosted(posted(2_000, text = "same", shownTime = 1_900))
    capture.onPosted(posted(2_500, text = "same", shownTime = 1_900))
    capture.onPosted(posted(2_500, text = "same", shownTime = 2_400))

    assertEquals(delivered[0].receptionKey, delivered[1].receptionKey)
    assertNotEquals(delivered[1].receptionKey, delivered[2].receptionKey)
  }
}
