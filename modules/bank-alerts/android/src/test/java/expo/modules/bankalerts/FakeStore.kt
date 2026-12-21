package expo.modules.bankalerts

/** Survives across [ChannelSettings] instances, like the disk across processes. */
internal class FakeStore : LocalStore {
  val values = mutableMapOf<String, String>()
  var failWrites = false

  override fun read(key: String): String? = values[key]

  override fun write(values: Map<String, String>): Boolean {
    if (failWrites) return false
    this.values.putAll(values)
    return true
  }
}
