package io.github.reslex.pim.sites

import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import kotlinx.coroutines.flow.MutableStateFlow
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import java.util.UUID
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Подключённый сайт ReslexCMS.
 *
 * [kv] — настройки веб-приложения редакции для этого сайта (адрес API `rx_api`, ключ доступа
 * `rx_key`, курсор событий `rx_cursor`, фоновые уведомления `rx_bg` …): у каждого сайта свои.
 */
data class Site(
    val id: String,
    val name: String = "",
    val url: String = "",
    val user: String = "",
    val added: Long = System.currentTimeMillis(),
    val kv: Map<String, String> = emptyMap(),
) {
    val api: String get() = kv["rx_api"].orEmpty()
    val signedIn: Boolean get() = api.isNotEmpty() && !kv["rx_key"].isNullOrEmpty()
    val notify: Boolean get() = kv["rx_bg"] != "0"

    /** Название для списка: имя сайта, адрес или «Новый сайт». */
    val title: String get() = name.ifBlank { host.ifBlank { "Новый сайт" } }
    val host: String get() = (url.ifBlank { kv["rx_site"].orEmpty() }).substringAfter("://").substringBefore('/').trim()
}

/**
 * Список сайтов и их ключи доступа.
 *
 * Всё хранится одной записью в SharedPreferences, зашифрованной AES-256-GCM ключом из
 * Android Keystore: ключ не покидает защищённое хранилище и не извлекается даже на
 * устройстве с root-доступом к файлам приложения. Ключ не требует разблокировки
 * пользователем — фоновая проверка событий (SitesWorker) работает и при заблокированной базе.
 * Резервное копирование отключено (allowBackup=false), поэтому ключи не уходят в облако.
 */
object SiteStore {
    private const val PREFS = "reslex_sites"
    private const val ALIAS = "reslex_sites_v1"
    private const val DATA = "data"
    private const val MAX_VALUE = 64 * 1024
    private val KEY_RE = Regex("^rx_[a-z0-9_]{1,32}$")

    private lateinit var sp: SharedPreferences
    val sites = MutableStateFlow<List<Site>>(emptyList())

    /** Сохранённые данные не расшифровались (например, ключ Keystore пропал после сброса). */
    @Volatile var damaged = false
        private set

    fun init(ctx: Context) {
        if (::sp.isInitialized) return
        sp = ctx.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        sites.value = load()
    }

    // ---------------- шифрование ----------------

    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        gen.init(
            KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build(),
        )
        return gen.generateKey()
    }

    private fun encrypt(plain: String): String {
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE, key())
        val iv = c.iv
        val ct = c.doFinal(plain.toByteArray(Charsets.UTF_8))
        return Base64.encodeToString(byteArrayOf(iv.size.toByte()) + iv + ct, Base64.NO_WRAP)
    }

    private fun decrypt(s: String): String {
        val raw = Base64.decode(s, Base64.NO_WRAP)
        val n = raw[0].toInt()
        require(n in 12..16 && raw.size > n + 17)
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, raw, 1, n))
        return String(c.doFinal(raw, 1 + n, raw.size - 1 - n), Charsets.UTF_8)
    }

    // ---------------- чтение и запись ----------------

    private fun load(): List<Site> {
        val blob = sp.getString(DATA, null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(decrypt(blob))
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                val kvObj = o.optJSONObject("kv") ?: JSONObject()
                Site(
                    id = o.getString("id"),
                    name = o.optString("name"),
                    url = o.optString("url"),
                    user = o.optString("user"),
                    added = o.optLong("added"),
                    kv = kvObj.keys().asSequence().associateWith { kvObj.optString(it) },
                )
            }
        }.getOrElse {
            damaged = true
            emptyList()
        }
    }

    private fun save(list: List<Site>) {
        val arr = JSONArray()
        list.forEach { s ->
            arr.put(
                JSONObject()
                    .put("id", s.id).put("name", s.name).put("url", s.url).put("user", s.user).put("added", s.added)
                    .put("kv", JSONObject(s.kv)),
            )
        }
        sp.edit().putString(DATA, encrypt(arr.toString())).apply()
        damaged = false
        sites.value = list
    }

    @Synchronized
    private fun update(id: String, f: (Site) -> Site) {
        val list = sites.value
        val i = list.indexOfFirst { it.id == id }
        if (i < 0) return
        val next = f(list[i])
        if (next != list[i]) save(list.toMutableList().also { it[i] = next })
    }

    fun get(id: String): Site? = sites.value.firstOrNull { it.id == id }

    @Synchronized
    fun add(): Site {
        val s = Site(id = UUID.randomUUID().toString().replace("-", "").take(16))
        save(sites.value + s)
        return s
    }

    @Synchronized
    fun remove(id: String) {
        save(sites.value.filterNot { it.id == id })
    }

    /** Убрать сайты, к которым так и не подключились (добавлены и закрыты без входа). */
    @Synchronized
    fun dropEmpty(except: String? = null) {
        val list = sites.value.filter { it.signedIn || it.name.isNotBlank() || it.id == except }
        if (list.size != sites.value.size) save(list)
    }

    @Synchronized
    fun move(id: String, delta: Int) {
        val list = sites.value.toMutableList()
        val i = list.indexOfFirst { it.id == id }
        val j = i + delta
        if (i < 0 || j !in list.indices) return
        list.add(j, list.removeAt(i))
        save(list)
    }

    fun rename(id: String, name: String) = update(id) { it.copy(name = name.trim().take(120)) }

    fun setInfo(id: String, name: String, url: String, user: String) = update(id) {
        it.copy(name = name.trim().take(120), url = url.trim().take(500), user = user.trim().take(120))
    }

    fun isValidKey(k: String) = KEY_RE.matches(k)

    fun value(id: String, k: String): String? = get(id)?.kv?.get(k)

    fun put(id: String, k: String, v: String) {
        if (!isValidKey(k) || v.length > MAX_VALUE) return
        update(id) { it.copy(kv = it.kv + (k to v)) }
    }

    fun delete(id: String, k: String) = update(id) { it.copy(kv = it.kv - k) }

    /** Выход: ключ доступа удаляется, адрес и имя пользователя остаются для повторного входа. */
    fun signOut(id: String) = update(id) { it.copy(kv = it.kv - "rx_key" - "rx_cursor") }
}
