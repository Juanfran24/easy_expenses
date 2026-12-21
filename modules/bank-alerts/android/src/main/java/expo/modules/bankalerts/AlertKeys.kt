package expo.modules.bankalerts

import java.nio.ByteBuffer
import java.security.MessageDigest

/** Salted hashes that let the task deduplicate without knowing the origin. */
internal class AlertKeys(private val salt: String) {
  fun source(channel: BankAlertChannel, origin: String): String = hash(channel.value, origin)

  /**
   * [instant] tells apart two equal alerts published under the same
   * [notificationKey], and does not change when one is read again.
   */
  fun pushReception(notificationKey: String, instant: Long, text: String): String =
    hash(notificationKey, instant.toString(), text)

  // Each part is length-prefixed so that different parts never hash the same bytes.
  private fun hash(vararg parts: String): String {
    val digest = MessageDigest.getInstance("SHA-256")
    for (part in listOf(salt, *parts)) {
      val bytes = part.toByteArray(Charsets.UTF_8)
      digest.update(ByteBuffer.allocate(Int.SIZE_BYTES).putInt(bytes.size).array())
      digest.update(bytes)
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
  }
}
