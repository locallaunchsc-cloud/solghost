package expo.modules.solghostble

import android.annotation.SuppressLint
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattServer
import android.bluetooth.BluetoothGattServerCallback
import android.bluetooth.BluetoothGattService
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.le.AdvertiseCallback
import android.bluetooth.le.AdvertiseData
import android.bluetooth.le.AdvertiseSettings
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.ParcelUuid
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

class SolGhostBleModule : Module() {
  companion object {
    private const val MAX_FRAME_BYTES = 4 + 4096
  }
  private val serviceUuid: UUID = UUID.fromString("6f3e2a10-7b2c-4c1a-9e11-0a0b0c0d0e01")
  private val packetUuid: UUID = UUID.fromString("6f3e2a10-7b2c-4c1a-9e11-0a0b0c0d0e02")
  private val main = Handler(Looper.getMainLooper())
  private var gattServer: BluetoothGattServer? = null
  private var advertiserCallback: AdvertiseCallback? = null
  @Volatile private var localPayload: ByteArray = ByteArray(0)
  @Volatile private var mtu: Int = 23
  private val incoming = ConcurrentHashMap<String, ByteArray>()

  override fun definition() = ModuleDefinition {
    Name("SolGhostBle")
    Events("onPacket")

    AsyncFunction("advertise") { payload: String ->
      startAdvertising(payload)
    }

    AsyncFunction("stop") {
      stopAll()
    }

    AsyncFunction("scan") { timeoutMs: Double ->
      scanPeers(timeoutMs.toLong().coerceIn(1_000L, 20_000L))
    }
  }

  private fun context(): Context {
    return appContext.reactContext ?: throw IllegalStateException("Bluetooth is unavailable.")
  }

  private fun manager(): BluetoothManager {
    val manager = context().getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
      ?: throw IllegalStateException("This phone has no Bluetooth radio.")
    if (manager.adapter?.isEnabled != true) {
      throw IllegalStateException("Turn Bluetooth on to pass a transaction.")
    }
    return manager
  }

  @SuppressLint("MissingPermission")
  private fun startAdvertising(payload: String) {
    val framed = frame(payload)
    val error = AtomicReference<Exception?>(null)
    val ready = CountDownLatch(1)
    main.post {
      try {
        stopAllOnMain()
        localPayload = framed
        val bluetooth = manager()
        val server = bluetooth.openGattServer(context(), serverCallback)
          ?: throw IllegalStateException("Could not open a Bluetooth server.")
        val service = BluetoothGattService(serviceUuid, BluetoothGattService.SERVICE_TYPE_PRIMARY)
        val characteristic = BluetoothGattCharacteristic(
          packetUuid,
          BluetoothGattCharacteristic.PROPERTY_READ or BluetoothGattCharacteristic.PROPERTY_WRITE,
          BluetoothGattCharacteristic.PERMISSION_READ or BluetoothGattCharacteristic.PERMISSION_WRITE,
        )
        service.addCharacteristic(characteristic)
        server.addService(service)
        gattServer = server

        val advertiser = bluetooth.adapter.bluetoothLeAdvertiser
          ?: throw IllegalStateException("This phone cannot advertise over Bluetooth LE.")
        val settings = AdvertiseSettings.Builder()
          .setAdvertiseMode(AdvertiseSettings.ADVERTISE_MODE_BALANCED)
          .setTxPowerLevel(AdvertiseSettings.ADVERTISE_TX_POWER_MEDIUM)
          .setConnectable(true)
          .build()
        val data = AdvertiseData.Builder()
          .addServiceUuid(ParcelUuid(serviceUuid))
          .setIncludeDeviceName(false)
          .build()
        val callback = object : AdvertiseCallback() {
          override fun onStartSuccess(settingsInEffect: AdvertiseSettings?) {
            ready.countDown()
          }

          override fun onStartFailure(errorCode: Int) {
            error.set(IllegalStateException("Bluetooth advertising failed ($errorCode)."))
            ready.countDown()
          }
        }
        advertiserCallback = callback
        advertiser.startAdvertising(settings, data, callback)
      } catch (exception: Exception) {
        error.set(exception)
        ready.countDown()
      }
    }
    if (!ready.await(8, TimeUnit.SECONDS)) {
      throw IllegalStateException("Bluetooth advertising timed out.")
    }
    error.get()?.let { throw it }
  }

  @SuppressLint("MissingPermission")
  private fun stopAll() {
    val done = CountDownLatch(1)
    main.post {
      stopAllOnMain()
      done.countDown()
    }
    done.await(5, TimeUnit.SECONDS)
  }

  @SuppressLint("MissingPermission")
  private fun stopAllOnMain() {
    val bluetooth = context().getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    advertiserCallback?.let { callback ->
      bluetooth?.adapter?.bluetoothLeAdvertiser?.stopAdvertising(callback)
    }
    advertiserCallback = null
    gattServer?.close()
    gattServer = null
    incoming.clear()
  }

  private val serverCallback = object : BluetoothGattServerCallback() {
    @SuppressLint("MissingPermission")
    override fun onCharacteristicReadRequest(
      device: BluetoothDevice,
      requestId: Int,
      offset: Int,
      characteristic: BluetoothGattCharacteristic,
    ) {
      val value = localPayload
      val maxChunk = (mtu - 1).coerceAtLeast(20)
      val slice = if (offset >= value.size) {
        ByteArray(0)
      } else {
        value.copyOfRange(offset, minOf(offset + maxChunk, value.size))
      }
      gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, slice)
    }

    override fun onMtuChanged(device: BluetoothDevice, newMtu: Int) {
      mtu = newMtu
    }

    @SuppressLint("MissingPermission")
    override fun onCharacteristicWriteRequest(
      device: BluetoothDevice,
      requestId: Int,
      characteristic: BluetoothGattCharacteristic,
      preparedWrite: Boolean,
      responseNeeded: Boolean,
      offset: Int,
      value: ByteArray,
    ) {
      val current = incoming[device.address] ?: ByteArray(0)
      val next = appendChunk(current, offset, value)
      if (next == null) {
        incoming.remove(device.address)
        if (responseNeeded) {
          gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_INVALID_ATTRIBUTE_LENGTH, 0, null)
        }
        return
      }
      val text = takeComplete(next)
      if (text == null) {
        incoming[device.address] = next
      } else {
        incoming.remove(device.address)
        sendEvent("onPacket", mapOf("packet" to text))
      }
      if (responseNeeded) {
        gattServer?.sendResponse(device, requestId, BluetoothGatt.GATT_SUCCESS, offset, null)
      }
    }
  }

  @SuppressLint("MissingPermission")
  private fun scanPeers(timeoutMs: Long): List<String> {
    val bluetooth = manager()
    val scanner = bluetooth.adapter.bluetoothLeScanner
      ?: throw IllegalStateException("Bluetooth scanning is unavailable.")
    val found = LinkedHashMap<String, BluetoothDevice>()
    val done = CountDownLatch(1)
    val callback = object : ScanCallback() {
      override fun onScanResult(callbackType: Int, result: ScanResult) {
        found[result.device.address] = result.device
      }

      override fun onScanFailed(errorCode: Int) {
        done.countDown()
      }
    }
    val filters = listOf(ScanFilter.Builder().setServiceUuid(ParcelUuid(serviceUuid)).build())
    val settings = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_BALANCED).build()
    main.post { scanner.startScan(filters, settings, callback) }
    done.await(timeoutMs, TimeUnit.MILLISECONDS)
    main.post { scanner.stopScan(callback) }

    val packets = mutableListOf<String>()
    for (device in found.values.take(3)) {
      readPeer(device)?.let { packets.add(it) }
    }
    return packets
  }

  @SuppressLint("MissingPermission")
  private fun readPeer(device: BluetoothDevice): String? {
    val result = AtomicReference<String?>(null)
    val finished = CountDownLatch(1)
    val gattRef = AtomicReference<android.bluetooth.BluetoothGatt?>(null)
    val callback = object : BluetoothGattCallback() {
      override fun onConnectionStateChange(gatt: android.bluetooth.BluetoothGatt, status: Int, newState: Int) {
        if (newState == BluetoothProfile.STATE_CONNECTED) {
          gatt.requestMtu(247)
        } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
          gatt.close()
          finished.countDown()
        }
      }

      override fun onMtuChanged(gatt: android.bluetooth.BluetoothGatt, newMtu: Int, status: Int) {
        mtu = newMtu
        gatt.discoverServices()
      }

      override fun onServicesDiscovered(gatt: android.bluetooth.BluetoothGatt, status: Int) {
        val characteristic = gatt.getService(serviceUuid)?.getCharacteristic(packetUuid)
        if (characteristic == null) {
          gatt.disconnect()
          return
        }
        gatt.readCharacteristic(characteristic)
      }

      override fun onCharacteristicRead(
        gatt: android.bluetooth.BluetoothGatt,
        characteristic: BluetoothGattCharacteristic,
        value: ByteArray,
        status: Int,
      ) {
        if (status == BluetoothGatt.GATT_SUCCESS) result.set(takeComplete(value))
        gatt.disconnect()
      }

      @Deprecated("Older platform callback")
      override fun onCharacteristicRead(
        gatt: android.bluetooth.BluetoothGatt,
        characteristic: BluetoothGattCharacteristic,
        status: Int,
      ) {
        if (status == BluetoothGatt.GATT_SUCCESS) {
          result.set(takeComplete(characteristic.value ?: ByteArray(0)))
        }
        gatt.disconnect()
      }
    }
    main.post {
      gattRef.set(device.connectGatt(context(), false, callback, BluetoothDevice.TRANSPORT_LE))
    }
    finished.await(12, TimeUnit.SECONDS)
    if (finished.count > 0L) main.post { gattRef.get()?.close() }
    return result.get()
  }

  /**
   * Copy one GATT write into the reassembly buffer.
   * The offset is attacker-controlled, so the allocation is capped at the framed packet size.
   */
  private fun appendChunk(current: ByteArray, offset: Int, value: ByteArray): ByteArray? {
    if (offset < 0 || value.size > MAX_FRAME_BYTES) return null
    if (offset > MAX_FRAME_BYTES - value.size) return null
    val end = offset + value.size
    val nextSize = maxOf(current.size, end)
    if (nextSize > MAX_FRAME_BYTES) return null
    val next = current.copyOf(nextSize)
    System.arraycopy(value, 0, next, offset, value.size)
    return next
  }

  private fun frame(payload: String): ByteArray {
    val body = payload.toByteArray(Charsets.UTF_8)
    if (4 + body.size > MAX_FRAME_BYTES) throw IllegalArgumentException("That packet is too large for Bluetooth.")
    val framed = ByteArray(4 + body.size)
    framed[0] = (body.size shr 24).toByte()
    framed[1] = (body.size shr 16).toByte()
    framed[2] = (body.size shr 8).toByte()
    framed[3] = body.size.toByte()
    System.arraycopy(body, 0, framed, 4, body.size)
    return framed
  }

  private fun takeComplete(bytes: ByteArray): String? {
    if (bytes.size < 4) return null
    val length = ((bytes[0].toInt() and 0xff) shl 24) or
      ((bytes[1].toInt() and 0xff) shl 16) or
      ((bytes[2].toInt() and 0xff) shl 8) or
      (bytes[3].toInt() and 0xff)
    if (length < 0 || length > MAX_FRAME_BYTES - 4 || bytes.size < 4 + length) return null
    return String(bytes, 4, length, Charsets.UTF_8)
  }
}
