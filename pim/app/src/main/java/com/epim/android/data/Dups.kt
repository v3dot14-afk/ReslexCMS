package com.epim.android.data

/**
 * Поиск дубликатов во всех модулях (как EPIM DupRemover).
 * Для каждой группы предлагается оставить самый свежий элемент, остальные — в корзину.
 */
object Dups {
    data class Group(val type: ItemType, val items: List<Item>, val reason: String)

    private fun norm(s: String) = s.trim().lowercase().replace('ё', 'е').replace(Regex("\\s+"), " ")
    private fun host(url: String) = runCatching { android.net.Uri.parse(if ("://" in url) url else "https://$url").host?.removePrefix("www.") }.getOrNull().orEmpty().lowercase()

    fun find(d: Db, types: Set<ItemType>): List<Group> {
        val out = ArrayList<Group>()
        fun <T : Item> collect(type: ItemType, list: List<T>, reason: String, key: (T) -> String?) {
            if (type !in types) return
            list.filter { it.isAlive }.groupBy { key(it) }.forEach { (k, g) ->
                if (k != null && g.size > 1) out += Group(type, g.sortedByDescending { it.modified }, reason)
            }
        }
        collect(ItemType.EVENT, d.events, "одинаковые название и время") { e ->
            norm(e.title).takeIf { it.isNotEmpty() }?.let { "$it|${e.start}|${e.end}|${e.allDay}" }
        }
        collect(ItemType.TASK, d.tasks, "одинаковые название, срок и родитель") { t ->
            norm(t.title).takeIf { it.isNotEmpty() }?.let { "$it|${t.due}|${t.parentId}|${t.done}" }
        }
        collect(ItemType.NOTE, d.notes, "одинаковые название и текст") { n ->
            val body = norm(n.content)
            if (body.isEmpty() && norm(n.title).isEmpty()) null else "${norm(n.title)}|${body.hashCode()}|${body.length}"
        }
        collect(ItemType.PASSWORD, d.passwords, "один и тот же сайт и логин") { p ->
            val h = host(p.url).ifEmpty { norm(p.title) }
            if (h.isEmpty()) null else "$h|${norm(p.login)}"
        }
        return out
    }

    /** Оставить первый (самый свежий) элемент группы, остальные — в корзину. Связи и теги переносятся на оставшийся и вложения. */
    fun resolve(g: Group) {
        val keep = g.items.first()
        val rest = g.items.drop(1)
        val tags = (keep.tags + rest.flatMap { it.tags }).distinctBy { tagKey(it) }
        val links = (keep.links + rest.flatMap { it.links }).distinct().filter { it != keep.ref && rest.none { r -> r.ref == it } }
        // уникальные вложения переходят к оставшемуся элементу: сначала убираем их у остальных
        val atts = (keep.attachments + rest.flatMap { it.attachments }).distinctBy { it.name + "|" + it.size }
        val moved = atts.map { it.id }.toSet()
        rest.forEach { r -> Repo.save(r.copyCommon(attachments = r.attachments.filterNot { it.id in moved })); Repo.delete(r.ref) }
        Repo.save(keep.copyCommon(tags = tags, links = links, attachments = atts))
    }
}
