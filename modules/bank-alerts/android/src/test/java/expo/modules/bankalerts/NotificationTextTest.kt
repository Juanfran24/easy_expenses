package expo.modules.bankalerts

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class NotificationTextTest {
  @Test
  fun bodyPrefersLastMessageThenBigTextThenText() {
    assertEquals("Title\nmessage", NotificationText("Title", "message", "big", "text").compose())
    assertEquals("Title\nbig", NotificationText("Title", null, "big", "text").compose())
    assertEquals("Title\ntext", NotificationText("Title", null, null, "text").compose())
  }

  @Test
  fun blankFieldsFallThrough() {
    assertEquals("Title\ntext", NotificationText("Title", "", "  ", "text").compose())
  }

  @Test
  fun withoutBodyThereIsNoText() {
    assertNull(NotificationText("Title", null, "", " ").compose())
  }

  @Test
  fun withoutTitleOnlyTheBodyIsUsed() {
    assertEquals("text", NotificationText(null, null, null, "text").compose())
  }
}
