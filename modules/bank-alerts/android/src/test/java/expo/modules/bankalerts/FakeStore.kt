package expo.modules.bankalerts

/**
 * Survives across [ChannelSettings] instances, like the disk across processes.
 * Like SharedPreferences, a failed write still changes what is read.
 */
internal class FakeStore : LocalStore {
  val values = mutableMapOf<String, String>()
  var failWrites = false

  override fun read(key: String): String? = values[key]

  override fun write(values: Map<String, String>): Boolean {
    this.values.putAll(values)
    return !failWrites
  }
}
