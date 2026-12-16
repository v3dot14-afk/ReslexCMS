package io.github.reslex.pim.data

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.withContext
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File
import java.io.InputStream
import java.io.OutputStream
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.security.MessageDigest
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.IvParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/**
 * Синхронизация двух телефонов по Wi-Fi напрямую, без облака.
 *
 * Один телефон «ждёт» (открывает порт, объявляет себя в сети через mDNS и показывает PIN),
 * второй подключается. Телефоны обмениваются копиями файла базы и объединяют их:
 * новые элементы добавляются, у совпадающих остаётся более свежая версия — в итоге
 * на обоих устройствах одинаковые данные.
 *
 * Передача шифруется AES-256-CTR + HMAC-SHA256. Ключи выводятся из PIN (PBKDF2-HMAC-SHA256)
 * и общего секрета одноразового обмена ключами ECDH (P-256): тот, кто просто слушает сеть,
 * не может подобрать PIN по перехваченным данным и расшифровать копию базы.
 * Если базы защищены мастер-паролем, у них должен быть одинаковый пароль.
 */
object WifiSync {
    const val SERVICE_TYPE = "_rpimsync._tcp."
    private const val MAGIC = "RPIMSYNC3"
    /** Префикс имени службы в сети: «Reslex <устройство>». */
    private const val NAME_PREFIX = "Reslex "
    private const val MAX_FILE = 2L * 1024 * 1024 * 1024

    data class Peer(val name: String, val host: String, val port: Int)

    val status = MutableStateFlow("")
    val peers = MutableStateFlow<List<Peer>>(emptyList())

    @Volatile private var server: ServerSocket? = null
    /** Текущее соединение (принятое или исходящее) — закрывается при отмене. */
    @Volatile private var active: Socket? = null
    private var regListener: NsdManager.RegistrationListener? = null
    private var discListener: NsdManager.DiscoveryListener? = null
    /** Очередь разрешения адресов: до Android 14 NsdManager допускает только один resolveService одновременно. */
    private val resolveQueue = ArrayDeque<NsdServiceInfo>()
    private var resolving = false
    private const val MAX_PIN_ATTEMPTS = 5

    /** Закрыть сокет при отмене корутины (блокирующий ввод-вывод сам на отмену не реагирует). */
    private suspend inline fun <T> cancellable(sock: java.io.Closeable, block: () -> T): T {
        val job = kotlin.coroutines.coroutineContext[kotlinx.coroutines.Job]
        val h = job?.invokeOnCompletion { runCatching { sock.close() } }
        try { return block() } finally { h?.dispose() }
    }

    fun deviceName(): String = Prefs.deviceName.ifBlank { (android.os.Build.MANUFACTURER.replaceFirstChar { it.uppercase() } + " " + android.os.Build.MODEL).trim() }

    fun localAddresses(): List<String> = runCatching {
        NetworkInterface.getNetworkInterfaces().toList().filter { it.isUp && !it.isLoopback }
            .flatMap { it.inetAddresses.toList() }.filterIsInstance<Inet4Address>().filter { it.isSiteLocalAddress }.map { it.hostAddress ?: "" }
            .filter { it.isNotEmpty() }
    }.getOrDefault(emptyList())

    fun newPin(): String = String.format("%06d", SecureRandom().nextInt(1_000_000))

    // ---------------- Ключи и шифрование потока ----------------

    private class Keys(val enc: ByteArray, val mac: ByteArray)

    private fun hmac(key: ByteArray, vararg parts: ByteArray): ByteArray {
        val m = Mac.getInstance("HmacSHA256"); m.init(SecretKeySpec(key, "HmacSHA256"))
        parts.forEach { m.update(it) }
        return m.doFinal()
    }

    /** Одноразовая пара ключей ECDH P-256 на сеанс. */
    private fun ephemeral(): java.security.KeyPair =
        java.security.KeyPairGenerator.getInstance("EC").apply { initialize(java.security.spec.ECGenParameterSpec("secp256r1")) }.generateKeyPair()

    private fun writeKey(o: DataOutputStream, k: java.security.PublicKey) {
        val b = k.encoded
        o.writeShort(b.size); o.write(b)
    }

    private fun readKey(i: DataInputStream): ByteArray {
        val n = i.readUnsignedShort()
        if (n !in 40..200) throw SecurityException("Неверные данные")
        return ByteArray(n).also { i.readFully(it) }
    }

    private fun agree(own: java.security.KeyPair, peer: ByteArray): ByteArray {
        val pub = java.security.KeyFactory.getInstance("EC").generatePublic(java.security.spec.X509EncodedKeySpec(peer))
        return javax.crypto.KeyAgreement.getInstance("ECDH").apply { init(own.private); doPhase(pub, true) }.generateSecret()
    }

    /**
     * Ключи сеанса: PBKDF2(PIN) + общий секрет ECDH + хеш обмена (соль и оба открытых ключа).
     * Без PIN не пройти проверку, без секрета ECDH — не расшифровать перехваченный трафик.
     */
    private fun derive(pin: String, salt: ByteArray, shared: ByteArray, serverPub: ByteArray, clientPub: ByteArray): Keys {
        val f = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
        val k = f.generateSecret(PBEKeySpec(pin.toCharArray(), salt, 60_000, 256)).encoded
        val th = MessageDigest.getInstance("SHA-256").run { update(MAGIC.toByteArray()); update(salt); update(serverPub); update(clientPub); digest() }
        val prk = hmac(k, shared, th)
        return Keys(hmac(prk, "enc".toByteArray()), hmac(prk, "mac".toByteArray()))
    }

    private fun proof(k: Keys, salt: ByteArray, role: String): ByteArray {
        val m = Mac.getInstance("HmacSHA256"); m.init(SecretKeySpec(k.mac, "HmacSHA256"))
        m.update(role.toByteArray()); m.update(salt)
        return m.doFinal()
    }

    /** Кадр: длина (8) + IV (16) + шифротекст + HMAC (32) по IV и шифротексту. */
    private fun sendFile(out: DataOutputStream, k: Keys, f: File) {
        val iv = ByteArray(16).also { SecureRandom().nextBytes(it) }
        val c = Cipher.getInstance("AES/CTR/NoPadding"); c.init(Cipher.ENCRYPT_MODE, SecretKeySpec(k.enc, "AES"), IvParameterSpec(iv))
        val m = Mac.getInstance("HmacSHA256"); m.init(SecretKeySpec(k.mac, "HmacSHA256"))
        out.writeLong(f.length()); out.write(iv); m.update(iv)
        f.inputStream().use { inp ->
            val buf = ByteArray(64 * 1024)
            while (true) {
                val n = inp.read(buf); if (n < 0) break
                val ct = c.update(buf, 0, n) ?: ByteArray(0)
                m.update(ct); out.write(ct)
            }
            c.doFinal()?.let { if (it.isNotEmpty()) { m.update(it); out.write(it) } }
        }
        out.write(m.doFinal()); out.flush()
    }

    private fun receiveFile(inp: DataInputStream, k: Keys, dest: File) {
        val len = inp.readLong()
        if (len < 0 || len > MAX_FILE) throw IllegalStateException("Неверные данные")
        val iv = ByteArray(16); inp.readFully(iv)
        val c = Cipher.getInstance("AES/CTR/NoPadding"); c.init(Cipher.DECRYPT_MODE, SecretKeySpec(k.enc, "AES"), IvParameterSpec(iv))
        val m = Mac.getInstance("HmacSHA256"); m.init(SecretKeySpec(k.mac, "HmacSHA256")); m.update(iv)
        dest.outputStream().use { out ->
            val buf = ByteArray(64 * 1024)
            var left = len
            while (left > 0) {
                val n = inp.read(buf, 0, minOf(buf.size.toLong(), left).toInt())
                if (n < 0) throw IllegalStateException("Соединение прервано")
                m.update(buf, 0, n)
                c.update(buf, 0, n)?.let { out.write(it) }
                left -= n
            }
            c.doFinal()?.let { out.write(it) }
        }
        val tag = ByteArray(32); inp.readFully(tag)
        if (!MessageDigest.isEqual(tag, m.doFinal())) { dest.delete(); throw SecurityException("Данные повреждены или неверный PIN") }
    }

    private fun writeStr(o: DataOutputStream, s: String) { o.writeUTF(s); o.flush() }

    // ---------------- Ожидание подключения ----------------

    /**
     * Ждать подключения второго телефона (до timeoutMs). Возвращает число элементов,
     * полученных и обновлённых в этой базе. Вызывать в фоне; stop() прерывает ожидание.
     */
    suspend fun host(ctx: Context, pin: String, timeoutMs: Int = 180_000): Int = withContext(Dispatchers.IO) {
        stop(ctx)
        val ss = ServerSocket()
        ss.reuseAddress = true
        ss.bind(InetSocketAddress(0))
        ss.soTimeout = timeoutMs
        server = ss
        register(ctx, ss.localPort)
        status.value = "Ожидание подключения…"
        try {
            var attempts = 0
            var res: Int? = null
            while (res == null) {
                res = cancellable(ss) { ss.accept() }.use { sock ->
                    active = sock
                    sock.soTimeout = 120_000
                    status.value = "Подключено: ${sock.inetAddress.hostAddress}"
                    val inp = DataInputStream(sock.getInputStream().buffered())
                    val out = DataOutputStream(sock.getOutputStream().buffered())
                    val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }
                    val eph = ephemeral()
                    writeStr(out, MAGIC); writeStr(out, deviceName()); out.write(salt); writeKey(out, eph.public); out.flush()
                    val peerName = inp.readUTF()
                    val clientPub = readKey(inp)
                    val keys = derive(pin, salt, agree(eph, clientPub), eph.public.encoded, clientPub)
                    val p = ByteArray(32); inp.readFully(p)
                    if (!MessageDigest.isEqual(p, proof(keys, salt, "client"))) {
                        runCatching { writeStr(out, "ERR:Неверный PIN") }
                        // неверный PIN — ждём следующей попытки (не более MAX_PIN_ATTEMPTS, защита от перебора)
                        if (++attempts >= MAX_PIN_ATTEMPTS) throw SecurityException("Слишком много попыток с неверным PIN")
                        status.value = "«$peerName»: неверный PIN. Ожидание повторного подключения…"
                        return@use null as Int?
                    }
                    writeStr(out, "OK"); out.write(proof(keys, salt, "server")); out.flush()
                    status.value = "Получение базы с «$peerName»…"
                    val tmp = File(ctx.cacheDir, "wifi-in" + PimDatabase.EXT); PimDatabase.deleteFiles(tmp)
                    receiveFile(inp, keys, tmp)
                    val n = try { Repo.mergeReceived(tmp) } catch (e: Exception) {
                        runCatching { writeStr(out, "ERR:" + (e.message ?: "ошибка объединения")) }; throw e
                    } finally { PimDatabase.deleteFiles(tmp) }
                    writeStr(out, "OK")
                    status.value = "Отправка объединённой базы…"
                    sendFile(out, keys, Repo.shareableCopy())
                    runCatching { inp.readUTF() } // подтверждение
                    Prefs.lastWifiSync = now()
                    status.value = "Готово: получено и обновлено $n"
                    n
                }
                active = null
            }
            res!!
        } finally {
            active = null
            stop(ctx)
        }
    }

    private fun register(ctx: Context, port: Int) {
        runCatching {
            val nsd = ctx.applicationContext.getSystemService(Context.NSD_SERVICE) as NsdManager
            val info = NsdServiceInfo().apply { serviceName = NAME_PREFIX + deviceName(); serviceType = SERVICE_TYPE; setPort(port) }
            val l = object : NsdManager.RegistrationListener {
                override fun onServiceRegistered(i: NsdServiceInfo) {}
                override fun onRegistrationFailed(i: NsdServiceInfo, e: Int) {}
                override fun onServiceUnregistered(i: NsdServiceInfo) {}
                override fun onUnregistrationFailed(i: NsdServiceInfo, e: Int) {}
            }
            nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, l)
            regListener = l
        }
    }

    fun port(): Int = server?.localPort ?: 0

    fun stop(ctx: Context) {
        runCatching { server?.close() }
        server = null
        runCatching { active?.close() }
        active = null
        val nsd = ctx.applicationContext.getSystemService(Context.NSD_SERVICE) as? NsdManager
        regListener?.let { l -> runCatching { nsd?.unregisterService(l) } }
        regListener = null
    }

    // ---------------- Поиск и подключение ----------------

    @Suppress("DEPRECATION")
    fun startDiscovery(ctx: Context) {
        stopDiscovery(ctx)
        peers.value = emptyList()
        val nsd = ctx.applicationContext.getSystemService(Context.NSD_SERVICE) as? NsdManager ?: return
        val l = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(t: String) {}
            override fun onDiscoveryStopped(t: String) {}
            override fun onStartDiscoveryFailed(t: String, e: Int) { discListener = null; status.value = "Поиск в сети недоступен (код $e) — введите адрес вручную" }
            override fun onStopDiscoveryFailed(t: String, e: Int) {}
            override fun onServiceLost(i: NsdServiceInfo) {
                peers.value = peers.value.filterNot { it.name == i.serviceName.removePrefix(NAME_PREFIX) }
            }
            override fun onServiceFound(i: NsdServiceInfo) {
                if (!i.serviceName.startsWith(NAME_PREFIX)) return
                enqueueResolve(nsd, i)
            }
        }
        runCatching { nsd.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, l); discListener = l }
        // поиск по мультикасту держит Wi-Fi-модуль активным: через 2 минуты останавливаем
        // (найденные телефоны остаются в списке, адрес можно ввести вручную)
        val app = ctx.applicationContext
        discoveryTimer.removeCallbacksAndMessages(null)
        discoveryTimer.postDelayed({
            if (discListener === l) {
                stopDiscovery(app)
                status.value = "Поиск остановлен через 2 минуты, чтобы не расходовать батарею. Чтобы искать снова, нажмите «Назад» и «Подключиться к телефону»."
            }
        }, 120_000)
    }

    private val discoveryTimer = android.os.Handler(android.os.Looper.getMainLooper())

    fun stopDiscovery(ctx: Context) {
        discoveryTimer.removeCallbacksAndMessages(null)
        val nsd = ctx.applicationContext.getSystemService(Context.NSD_SERVICE) as? NsdManager
        discListener?.let { l -> runCatching { nsd?.stopServiceDiscovery(l) } }
        discListener = null
        synchronized(resolveQueue) { resolveQueue.clear() }
    }

    private fun enqueueResolve(nsd: NsdManager, i: NsdServiceInfo) {
        synchronized(resolveQueue) {
            if (resolveQueue.any { it.serviceName == i.serviceName }) return
            resolveQueue.addLast(i)
            if (resolving) return
            resolving = true
        }
        resolveNext(nsd)
    }

    @Suppress("DEPRECATION")
    private fun resolveNext(nsd: NsdManager) {
        val next = synchronized(resolveQueue) {
            resolveQueue.removeFirstOrNull().also { if (it == null) resolving = false }
        } ?: return
        val l = object : NsdManager.ResolveListener {
            override fun onResolveFailed(si: NsdServiceInfo, e: Int) { resolveNext(nsd) }
            override fun onServiceResolved(si: NsdServiceInfo) {
                val h = si.host?.hostAddress
                if (h != null && h !in localAddresses()) {
                    val p = Peer(si.serviceName.removePrefix(NAME_PREFIX), h, si.port)
                    peers.value = peers.value.filterNot { it.name == p.name } + p
                }
                resolveNext(nsd)
            }
        }
        if (runCatching { nsd.resolveService(next, l) }.isFailure) resolveNext(nsd)
    }

    /** Подключиться к ожидающему телефону. Возвращает число элементов, полученных этой базой. */
    suspend fun connect(ctx: Context, host: String, port: Int, pin: String): Int = withContext(Dispatchers.IO) {
        status.value = "Подключение к $host…"
        val sock = Socket()
        active = sock
        try { cancellable(sock) { sock.use { connectSession(ctx, it, host, port, pin) } } } finally { active = null }
    }

    private suspend fun connectSession(ctx: Context, sock: Socket, host: String, port: Int, pin: String): Int {
        sock.connect(InetSocketAddress(host, port), 10_000)
        sock.soTimeout = 300_000
        val inp = DataInputStream(sock.getInputStream().buffered())
        val out = DataOutputStream(sock.getOutputStream().buffered())
        val magic = inp.readUTF()
        if (magic != MAGIC) throw IllegalStateException(
            if (Regex("^[A-Z]{4}SYNC\\d+$").matches(magic)) "На другом телефоне другая версия Reslex PIM — обновите приложение на обоих" else "Это не Reslex PIM",
        )
        val peerName = inp.readUTF()
        val salt = ByteArray(16); inp.readFully(salt)
        val serverPub = readKey(inp)
        val eph = ephemeral()
        val keys = derive(pin, salt, agree(eph, serverPub), serverPub, eph.public.encoded)
        out.writeUTF(deviceName()); writeKey(out, eph.public); out.write(proof(keys, salt, "client")); out.flush()
        val r = inp.readUTF()
        if (r != "OK") throw SecurityException(r.removePrefix("ERR:"))
        val sp = ByteArray(32); inp.readFully(sp)
        if (!MessageDigest.isEqual(sp, proof(keys, salt, "server"))) throw SecurityException("Устройство не прошло проверку")
        status.value = "Отправка базы на «$peerName»…"
        sendFile(out, keys, Repo.shareableCopy())
        status.value = "«$peerName» объединяет базы…"
        val r2 = inp.readUTF()
        if (r2 != "OK") throw IllegalStateException(r2.removePrefix("ERR:"))
        status.value = "Получение объединённой базы…"
        val tmp = File(ctx.cacheDir, "wifi-back" + PimDatabase.EXT); PimDatabase.deleteFiles(tmp)
        val n = try { receiveFile(inp, keys, tmp); Repo.mergeReceived(tmp) } finally { PimDatabase.deleteFiles(tmp) }
        runCatching { writeStr(out, "DONE") }
        Prefs.lastWifiSync = now()
        status.value = "Готово: получено и обновлено $n"
        return n
    }

    @Suppress("unused")
    private fun InputStream.skipFully(n: Long) { var left = n; while (left > 0) { val s = skip(left); if (s <= 0) break; left -= s } }
    @Suppress("unused")
    private fun OutputStream.flushQuiet() = runCatching { flush() }
}
