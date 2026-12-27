package expo.modules.bankalerts

import expo.modules.bankalerts.BankAlertChannel.PUSH
import expo.modules.bankalerts.BankAlertChannel.SMS
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

private const val SENDER = "00000"

class SmsCaptureTest {
  private val delivered = mutableListOf<BankAlert>()
  private val settings = ChannelSettings(FakeStore()) { 1_000L }.apply { setEnabled(SMS, true) }
  private val capture = SmsCapture(settings, now = { 9_000L }) { delivered.add(it) }

  private fun part(body: String?, sender: String? = SENDER, sentAt: Long = 5_000) =
    SmsPart(sender, sentAt, body)

  private fun receive(vararg parts: SmsPart) = capture.onReceived { parts.toList() }

  @Test
  fun buildsTheAlertWithTheReceptionTimeOfThePhone() {
    receive(part("text"))

    val alert = delivered.single()
    val keys = AlertKeys(settings.salt())
    assertEquals(SMS, alert.channel)
    assertEquals("text", alert.text)
    assertEquals(9_000L, alert.receivedAt)
    assertEquals(keys.source(SMS, SENDER), alert.sourceKey)
    assertEquals(keys.smsReception(SENDER, 5_000, "text"), alert.receptionKey)
  }

  @Test
  fun aDisabledChannelDoesNotReadTheMessage() {
    settings.setEnabled(SMS, false)
    settings.setEnabled(PUSH, true)
    var read = false

    capture.onReceived {
      read = true
      listOf(part("text"))
    }

    assertFalse(read)
    assertTrue(delivered.isEmpty())
  }

  @Test
  fun joinsTheCompletePartsInOrder() {
    receive(part("one "), part("two ", sentAt = 6_000), part("three", sentAt = 7_000))

    val alert = delivered.single()
    assertEquals("one two three", alert.text)
    assertEquals(AlertKeys(settings.salt()).smsReception(SENDER, 5_000, "one two three"), alert.receptionKey)
  }

  @Test
  fun partsOfDifferentSendersAreNotMixed() {
    receive(part("a1", "a"), part("b1", "b"), part("a2", "a"))

    assertEquals(listOf("a1a2", "b1"), delivered.map { it.text })
    assertNotEquals(delivered[0].sourceKey, delivered[1].sourceKey)
  }

  @Test
  fun aMessageWithoutSenderIsAccepted() {
    receive(part("text", sender = null))

    assertEquals("text", delivered.single().text)
  }

  @Test
  fun anIncompleteMessageIsDiscarded() {
    receive(part("one"), part(null), part("three"))

    assertTrue(delivered.isEmpty())
  }

  @Test
  fun unreadableOrEmptyMessagesAreDiscarded() {
    capture.onReceived { null }
    receive()
    receive(part(" "))

    assertTrue(delivered.isEmpty())
  }

  @Test
  fun aRedeliveredMessageKeepsItsReceptionKeyAndANewOneDoesNot() {
    receive(part("text"))
    receive(part("text"))
    receive(part("text", sentAt = 8_000))

    assertEquals(delivered[0].receptionKey, delivered[1].receptionKey)
    assertNotEquals(delivered[1].receptionKey, delivered[2].receptionKey)
  }
}
