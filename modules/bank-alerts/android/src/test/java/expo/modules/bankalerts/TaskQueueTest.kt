package expo.modules.bankalerts

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TaskQueueTest {
  private val host = object : TaskHost<String> {
    var ready = false
    var waiting = false
    var startups = 0
    var reactStarts = 0
    var stops = 0
    val started = mutableListOf<String>()

    override fun isReady() = ready
    override fun startWaiting() {
      waiting = true
      startups++
    }
    override fun startReact() {
      reactStarts++
    }
    override fun stopWaiting() {
      waiting = false
    }
    override fun run(task: String): Int {
      check(ready) { "React Native would drop this task" }
      started.add(task)
      return started.size
    }
    override fun stop() {
      stops++
    }
  }
  private val queue = TaskQueue(host)

  private fun becomeReady() {
    host.ready = true
    queue.onReady()
  }

  @Test
  fun runsAtOnceWhenReady() {
    host.ready = true
    queue.submit("a")

    assertEquals(listOf("a"), host.started)
    assertEquals(0, host.startups)
    assertEquals(0, host.reactStarts)
  }

  @Test
  fun alertsThatArriveDuringStartupAllRunInOrder() {
    listOf("a", "b", "c").forEach(queue::submit)
    assertTrue(host.started.isEmpty())

    becomeReady()

    assertEquals(listOf("a", "b", "c"), host.started)
    assertEquals(1, host.startups)
    assertFalse(host.waiting)
  }

  @Test
  fun everyWaitingAlertStartsReactButWaitsOnlyOnce() {
    listOf("a", "b", "c").forEach(queue::submit)

    assertEquals(3, host.reactStarts)
    assertEquals(1, host.startups)
  }

  @Test
  fun anAlertBetweenTheInstanceAndItsCallbackKeepsTheOrder() {
    queue.submit("a")
    host.ready = true
    queue.submit("b")
    queue.onReady()

    assertEquals(listOf("a", "b"), host.started)
  }

  @Test
  fun aReadyCallbackWithoutInstanceKeepsWaiting() {
    queue.submit("a")
    queue.onReady()
    assertTrue(host.waiting)

    becomeReady()

    assertEquals(listOf("a"), host.started)
  }

  @Test
  fun stopsOnlyAfterTheLastTask() {
    host.ready = true
    queue.submit("a")
    queue.submit("b")

    queue.onFinished(1)
    assertEquals(0, host.stops)
    queue.onFinished(2)
    assertEquals(1, host.stops)
  }

  @Test
  fun aFinishedTaskDoesNotStopTheServiceWhileOthersWait() {
    host.ready = true
    queue.submit("a")
    host.ready = false
    queue.submit("b")

    queue.onFinished(1)
    assertEquals(0, host.stops)

    becomeReady()
    queue.onFinished(2)
    assertEquals(1, host.stops)
  }

  @Test
  fun tasksOfOtherServicesAreIgnored() {
    queue.submit("a")
    queue.onFinished(99)

    assertEquals(0, host.stops)
  }

  @Test
  fun aFailedStartupReleasesEverything() {
    queue.submit("a")
    queue.onStartupTimeout()

    assertFalse(host.waiting)
    assertEquals(1, host.stops)
    becomeReady()
    assertTrue(host.started.isEmpty())
  }

  @Test
  fun aNewAlertAfterAFailedStartupTriesAgain() {
    queue.submit("a")
    queue.onStartupTimeout()
    queue.submit("b")
    becomeReady()

    assertEquals(2, host.startups)
    assertEquals(listOf("b"), host.started)
  }

  @Test
  fun aFailedStartupDoesNotStopRunningTasks() {
    host.ready = true
    queue.submit("a")
    host.ready = false
    queue.submit("b")

    queue.onStartupTimeout()
    assertEquals(0, host.stops)
    queue.onFinished(1)
    assertEquals(1, host.stops)
  }
}
