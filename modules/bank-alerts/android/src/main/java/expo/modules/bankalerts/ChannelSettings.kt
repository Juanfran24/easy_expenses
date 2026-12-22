package expo.modules.bankalerts

import java.security.SecureRandom

/**
 * Private persistent strings. [write] is atomic and returns whether it reached
 * the disk; when it did not, [read] still returns the new values.
 */
internal interface LocalStore {
  fun read(key: String): String?
  fun write(values: Map<String, String>): Boolean
}

/**
 * Which channels are on, the salt, and one watermark per channel: the newest
 * post time already handed to the task. After a restart only newer
 * notifications are read, so nothing is processed twice.
 *
 * The JS thread and the listener share it, so every read-modify-write is locked.
 */
internal class ChannelSettings(
  private val store: LocalStore,
  private val now: () -> Long = System::currentTimeMillis
) {
  @Synchronized
  fun isEnabled(channel: BankAlertChannel): Boolean = store.read(enabledKey(channel)) == "true"

  /**
   * Turning a channel on moves its watermark to now, in the same write, so
   * alerts from before the activation are never read. If it was already on
   * nothing changes: moving the watermark would lose alerts not read yet.
   *
   * Turning it off always writes: after a failed write it is off in memory, but
   * the disk still says on and the next process would capture again.
   */
  @Synchronized
  fun setEnabled(channel: BankAlertChannel, enabled: Boolean) {
    if (enabled && isEnabled(channel)) return
    val values = mutableMapOf(enabledKey(channel) to enabled.toString())
    if (enabled) values[watermarkKey(channel)] = now().toString()
    if (store.write(values)) return
    // The caller is told it failed, so the channel must not capture meanwhile.
    if (enabled) store.write(mapOf(enabledKey(channel) to "false"))
    error("Could not store the channel state")
  }

  // A missing watermark reads as "now": nothing older can be trusted as new.
  @Synchronized
  fun watermark(channel: BankAlertChannel): Long =
    store.read(watermarkKey(channel))?.toLongOrNull() ?: now()

  /** Never goes back: live notifications can arrive out of post time order. */
  @Synchronized
  fun advanceWatermark(channel: BankAlertChannel, postTime: Long) {
    val current = store.read(watermarkKey(channel))?.toLongOrNull()
    if (current != null && postTime <= current) return
    store.write(mapOf(watermarkKey(channel) to postTime.toString()))
  }

  @Synchronized
  fun salt(): String = store.read(SALT_KEY) ?: newSalt().also { store.write(mapOf(SALT_KEY to it)) }

  private fun newSalt(): String {
    val bytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
    return bytes.joinToString("") { "%02x".format(it) }
  }

  private fun enabledKey(channel: BankAlertChannel) = "${channel.value}.enabled"
  private fun watermarkKey(channel: BankAlertChannel) = "${channel.value}.watermark"

  private companion object {
    const val SALT_KEY = "salt"
  }
}
