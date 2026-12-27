package expo.modules.bankalerts

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class AlertKeysTest {
  private val keys = AlertKeys("salt")

  @Test
  fun sourceKeyIsStableAndDependsOnOriginChannelAndSalt() {
    val nu = keys.source(BankAlertChannel.PUSH, "com.nu.production")

    assertEquals(nu, AlertKeys("salt").source(BankAlertChannel.PUSH, "com.nu.production"))
    assertNotEquals(nu, keys.source(BankAlertChannel.PUSH, "com.nequi.MobileApp"))
    assertNotEquals(nu, keys.source(BankAlertChannel.SMS, "com.nu.production"))
    assertNotEquals(nu, AlertKeys("other").source(BankAlertChannel.PUSH, "com.nu.production"))
    assertTrue(nu.matches(Regex("[0-9a-f]{64}")))
  }

  @Test
  fun receptionKeyIsStableAndDependsOnEveryPart() {
    val key = keys.pushReception("id", 1_000, "text")

    assertEquals(key, AlertKeys("salt").pushReception("id", 1_000, "text"))
    assertNotEquals(key, keys.pushReception("id", 2_000, "text"))
    assertNotEquals(key, keys.pushReception("other", 1_000, "text"))
    assertNotEquals(key, keys.pushReception("id", 1_000, "other"))
  }

  @Test
  fun smsReceptionKeyIsStableAndDependsOnEveryPart() {
    val key = keys.smsReception("sender", 1_000, "text")

    assertEquals(key, AlertKeys("salt").smsReception("sender", 1_000, "text"))
    assertNotEquals(key, keys.smsReception("sender", 2_000, "text"))
    assertNotEquals(key, keys.smsReception("other", 1_000, "text"))
    assertNotEquals(key, keys.smsReception("sender", 1_000, "other"))
    assertNotEquals(key, AlertKeys("other").smsReception("sender", 1_000, "text"))
  }

  @Test
  fun partsCannotBeConfusedWithEachOther() {
    assertNotEquals(keys.pushReception("id1", 23, "4x"), keys.pushReception("id", 123, "4x"))
    assertNotEquals(keys.pushReception("id", 12, "34x"), keys.pushReception("id", 123, "4x"))
  }
}
