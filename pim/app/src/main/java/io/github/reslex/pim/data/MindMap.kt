package io.github.reslex.pim.data

import org.json.JSONArray
import org.json.JSONObject

/**
 * Узел карты мыслей. Корень — единственный узел с пустым [parentId].
 * [color] — индекс цвета палитры карты (-1 — цвет ветви наследуется от родителя),
 * [icon] — значок-эмодзи перед текстом, [ref] — связанный элемент Reslex («T:id», «N:id»…) или «U:адрес»,
 * [note] — короткая заметка к узлу.
 */
data class MindNode(
    val id: String = newId(),
    val parentId: String = "",
    val text: String = "",
    val color: Int = -1,
    val icon: String = "",
    val collapsed: Boolean = false,
    val ref: String = "",
    val note: String = "",
)

/** Карта мыслей (Mind map) — полноценный элемент базы: теги, связи, вложения, корзина, поиск. */
data class MindMap(
    override val id: String = newId(),
    val title: String = "",
    /** Узлы в порядке обхода: порядок детей одного родителя = порядок в списке. */
    val nodes: List<MindNode> = emptyList(),
    /** 0 — сбалансированная (ветви в обе стороны), 1 — вправо (логическая схема), 2 — дерево вниз. */
    val layout: Int = 0,
    /** Палитра ветвей: см. MindPalettes. */
    val style: Int = 0,
    override val tags: List<String> = emptyList(),
    override val links: List<String> = emptyList(),
    override val attachments: List<Attachment> = emptyList(),
    override val deletedAt: Long = 0L,
    val created: Long = now(),
    override val modified: Long = now(),
) : Item {
    override val type: ItemType get() = ItemType.MINDMAP
    val root: MindNode? get() = nodes.firstOrNull { it.parentId.isEmpty() }
    override fun displayTitle() = title.ifBlank { root?.text?.ifBlank { null } ?: "(без названия)" }
    override fun searchText() = "$title " + nodes.joinToString(" ") { it.text + " " + it.note } + " " + attachments.joinToString(" ") { it.name }
}

/** Операции над деревом узлов (чистые функции: возвращают новую карту). */
object MindOps {
    const val MAX_NODES = 5000
    const val MAX_TEXT = 2000

    fun children(m: MindMap, id: String): List<MindNode> = m.nodes.filter { it.parentId == id }

    fun childIndex(m: MindMap): Map<String, List<MindNode>> = m.nodes.groupBy { it.parentId }

    /** Все потомки узла (без него самого). */
    fun descendants(m: MindMap, id: String): Set<String> {
        val idx = childIndex(m)
        val res = LinkedHashSet<String>()
        val stack = ArrayDeque<String>().apply { add(id) }
        while (stack.isNotEmpty()) {
            val cur = stack.removeLast()
            idx[cur]?.forEach { if (res.add(it.id)) stack.add(it.id) }
        }
        return res
    }

    fun depth(m: MindMap, id: String): Int {
        val byId = m.nodes.associateBy { it.id }
        var d = 0
        var cur = byId[id]
        while (cur != null && cur.parentId.isNotEmpty() && d < 1000) { d++; cur = byId[cur.parentId] }
        return d
    }

    fun create(title: String, children: List<String> = emptyList()): MindMap {
        val root = MindNode(text = title.ifBlank { "Главная идея" })
        val kids = children.map { MindNode(parentId = root.id, text = it) }
        return MindMap(title = root.text, nodes = listOf(root) + kids)
    }

    fun update(m: MindMap, id: String, f: (MindNode) -> MindNode): MindMap {
        val nodes = m.nodes.map { if (it.id == id) f(it).let { n -> n.copy(text = n.text.take(MAX_TEXT)) } else it }
        val root = nodes.firstOrNull { it.parentId.isEmpty() }
        return m.copy(nodes = nodes, title = root?.text ?: m.title)
    }

    fun addChild(m: MindMap, parentId: String, text: String = ""): Pair<MindMap, MindNode> {
        val n = MindNode(parentId = parentId, text = text)
        if (m.nodes.size >= MAX_NODES) return m to n
        // новый узел — после последнего потомка родителя, чтобы порядок детей сохранялся
        val nodes = m.nodes.map { if (it.id == parentId && it.collapsed) it.copy(collapsed = false) else it } + n
        return m.copy(nodes = nodes) to n
    }

    fun addSibling(m: MindMap, id: String, text: String = ""): Pair<MindMap, MindNode> {
        val cur = m.nodes.firstOrNull { it.id == id } ?: return m to MindNode()
        if (cur.parentId.isEmpty()) return addChild(m, id, text)
        val n = MindNode(parentId = cur.parentId, text = text)
        if (m.nodes.size >= MAX_NODES) return m to n
        val i = m.nodes.indexOfFirst { it.id == id }
        val list = m.nodes.toMutableList().apply { add(i + 1, n) }
        return m.copy(nodes = list) to n
    }

    /** Удалить узел вместе с ветвью. Корень не удаляется. */
    fun delete(m: MindMap, id: String): MindMap {
        val n = m.nodes.firstOrNull { it.id == id } ?: return m
        if (n.parentId.isEmpty()) return m
        val drop = descendants(m, id) + id
        return m.copy(nodes = m.nodes.filterNot { it.id in drop })
    }

    /** Перенести узел к новому родителю (не в собственную ветвь). */
    fun move(m: MindMap, id: String, newParent: String): MindMap {
        if (id == newParent) return m
        val n = m.nodes.firstOrNull { it.id == id } ?: return m
        if (n.parentId.isEmpty() || newParent in descendants(m, id)) return m
        if (m.nodes.none { it.id == newParent }) return m
        val rest = m.nodes.filterNot { it.id == id }
        return m.copy(nodes = rest.map { if (it.id == newParent && it.collapsed) it.copy(collapsed = false) else it } + n.copy(parentId = newParent))
    }

    /** Сдвинуть узел среди соседей (delta = -1 вверх, +1 вниз). */
    fun reorder(m: MindMap, id: String, delta: Int): MindMap {
        val n = m.nodes.firstOrNull { it.id == id } ?: return m
        val sibs = m.nodes.filter { it.parentId == n.parentId }
        val si = sibs.indexOfFirst { it.id == id }
        val target = sibs.getOrNull(si + delta) ?: return m
        val list = m.nodes.toMutableList()
        val a = list.indexOfFirst { it.id == id }
        val b = list.indexOfFirst { it.id == target.id }
        list[a] = target; list[b] = n
        return m.copy(nodes = list)
    }

    /** Повысить уровень: узел становится соседом своего родителя. */
    fun outdent(m: MindMap, id: String): MindMap {
        val byId = m.nodes.associateBy { it.id }
        val n = byId[id] ?: return m
        val p = byId[n.parentId] ?: return m
        if (p.parentId.isEmpty()) return m
        val rest = m.nodes.filterNot { it.id == id }.toMutableList()
        val pi = rest.indexOfFirst { it.id == p.id }
        rest.add(pi + 1, n.copy(parentId = p.parentId))
        return m.copy(nodes = rest)
    }

    /** Понизить уровень: узел становится последним ребёнком предыдущего соседа. */
    fun indent(m: MindMap, id: String): MindMap {
        val n = m.nodes.firstOrNull { it.id == id } ?: return m
        val sibs = m.nodes.filter { it.parentId == n.parentId }
        val prev = sibs.getOrNull(sibs.indexOfFirst { it.id == id } - 1) ?: return m
        return move(m, id, prev.id)
    }

    /** Видимые узлы (свёрнутые ветви скрыты). */
    fun visible(m: MindMap): List<MindNode> {
        val idx = childIndex(m)
        val res = ArrayList<MindNode>()
        fun walk(n: MindNode) {
            res += n
            if (!n.collapsed) idx[n.id]?.forEach { walk(it) }
        }
        m.root?.let { walk(it) }
        return res
    }

    /** Порядок обхода в глубину (для списка-структуры и экспорта). */
    fun outline(m: MindMap, includeCollapsed: Boolean = true): List<Pair<MindNode, Int>> {
        val idx = childIndex(m)
        val res = ArrayList<Pair<MindNode, Int>>()
        fun walk(n: MindNode, d: Int) {
            if (d > 200) return
            res += n to d
            if (includeCollapsed || !n.collapsed) idx[n.id]?.forEach { walk(it, d + 1) }
        }
        m.root?.let { walk(it, 0) }
        return res
    }

    /** Карта → Markdown: корень — заголовок, ветви — вложенный список. */
    fun toMarkdown(m: MindMap): String = buildString {
        outline(m).forEach { (n, d) ->
            val text = (if (n.icon.isNotBlank()) n.icon + " " else "") + n.text.replace('\n', ' ')
            if (d == 0) append("# ").append(text).append("\n\n")
            else {
                append("  ".repeat(d - 1)).append("- ").append(text).append('\n')
                if (n.note.isNotBlank()) append("  ".repeat(d)).append("> ").append(n.note.replace('\n', ' ')).append('\n')
            }
        }
    }.trimEnd() + "\n"

    /** Markdown (заголовки и списки) → карта. Первый заголовок или первая строка — корень. */
    fun fromMarkdown(text: String, fallbackTitle: String = "Карта"): MindMap {
        val lines = text.lines().map { it.trimEnd() }.filter { it.isNotBlank() }
        val rootText = lines.firstOrNull { it.trimStart().startsWith("# ") }?.trimStart()?.removePrefix("# ")?.trim()
            ?: fallbackTitle.ifBlank { lines.firstOrNull()?.trim()?.take(80) ?: "Карта" }
        val root = MindNode(text = rootText)
        val nodes = arrayListOf(root)
        // стек: (уровень, id)
        val stack = ArrayDeque<Pair<Int, String>>().apply { add(-1 to root.id) }
        var usedRootHeading = false
        for (raw in lines) {
            if (nodes.size >= MAX_NODES) break
            val t = raw.trimStart()
            val indent = raw.length - t.length
            val level: Int
            val body: String
            val h = Regex("^(#{1,6})\\s+(.*)$").find(t)
            val li = Regex("^([-*+]|\\d+[.)])\\s+(\\[[ xX]\\]\\s+)?(.*)$").find(t)
            when {
                h != null -> {
                    val hl = h.groupValues[1].length
                    if (hl == 1 && !usedRootHeading && h.groupValues[2].trim() == rootText) { usedRootHeading = true; continue }
                    level = (hl - 1) * 10
                    body = h.groupValues[2]
                }
                li != null -> { level = 100 + indent / 2; body = li.groupValues[3] }
                t.startsWith(">") -> continue
                else -> { level = 100 + indent / 2; body = t }
            }
            while (stack.size > 1 && stack.last().first >= level) stack.removeLast()
            val n = MindNode(parentId = stack.last().second, text = cleanInline(body).take(MAX_TEXT))
            nodes += n
            stack.add(level to n.id)
        }
        return MindMap(title = root.text, nodes = nodes)
    }

    private fun cleanInline(s: String) = s.replace("**", "").replace("__", "").replace("~~", "").replace("==", "").replace("++", "")
        .replace(Regex("\\[(.*?)\\]\\{\\.[a-z]+\\}"), "$1").replace(Regex("\\[(.*?)\\]\\((.*?)\\)"), "$1").trim()

    /** Заготовки новых карт. */
    val templates: List<Pair<String, () -> MindMap>> = listOf(
        "Пустая карта" to { create("Главная идея") },
        "Проект" to {
            fromMarkdown("# Проект\n- Цели\n  - Результат\n  - Сроки\n- Задачи\n  - Этап 1\n  - Этап 2\n- Команда\n- Ресурсы\n  - Бюджет\n- Риски", "Проект")
        },
        "Мозговой штурм" to { create("Вопрос", listOf("Идея 1", "Идея 2", "Идея 3", "Идея 4", "Идея 5")) },
        "План недели" to {
            create("Неделя", listOf("Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Выходные")).copy(layout = 1)
        },
        "SWOT-анализ" to {
            fromMarkdown("# SWOT\n- Сильные стороны\n- Слабые стороны\n- Возможности\n- Угрозы", "SWOT")
        },
        "Решение «за и против»" to {
            fromMarkdown("# Решение\n- За\n  - Аргумент\n- Против\n  - Аргумент\n- Итог", "Решение")
        },
        "Книга / конспект" to {
            fromMarkdown("# Книга\n- Главные идеи\n- Цитаты\n- Что применить\n- Вопросы", "Книга").copy(layout = 1)
        },
    )

    // ---------------- JSON ----------------

    fun nodesToJson(nodes: List<MindNode>): String = JSONArray(nodes.map { n ->
        JSONObject().put("id", n.id).put("p", n.parentId).put("t", n.text).apply {
            if (n.color >= 0) put("c", n.color)
            if (n.icon.isNotEmpty()) put("i", n.icon)
            if (n.collapsed) put("x", true)
            if (n.ref.isNotEmpty()) put("r", n.ref)
            if (n.note.isNotEmpty()) put("n", n.note)
        }
    }).toString()

    fun nodesFromJson(s: String): List<MindNode> = runCatching {
        val a = JSONArray(s)
        (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { o ->
            MindNode(
                id = o.optString("id").ifBlank { newId() }, parentId = o.optString("p"), text = o.optString("t"),
                color = o.optInt("c", -1), icon = o.optString("i"), collapsed = o.optBoolean("x"),
                ref = o.optString("r"), note = o.optString("n"),
            )
        }
    }.getOrDefault(emptyList()).let { repair(it) }

    /**
     * Исправить повреждённое дерево: ровно один корень, без сирот и циклов.
     * Лишние корни и узлы с потерянным родителем становятся детьми корня.
     */
    fun repair(list: List<MindNode>): List<MindNode> {
        if (list.isEmpty()) return listOf(MindNode(text = "Главная идея"))
        val unique = list.distinctBy { it.id }
        val root = unique.firstOrNull { it.parentId.isEmpty() } ?: unique.first().copy(parentId = "")
        val ids = unique.map { it.id }.toSet()
        val fixed = unique.map { n ->
            when {
                n.id == root.id -> n.copy(parentId = "")
                n.parentId.isEmpty() || n.parentId !in ids || n.parentId == n.id -> n.copy(parentId = root.id)
                else -> n
            }
        }
        // разрыв циклов: узлы, недостижимые от корня, переносятся к корню
        val byParent = fixed.groupBy { it.parentId }
        val reach = HashSet<String>()
        val stack = ArrayDeque<String>().apply { add(root.id) }
        while (stack.isNotEmpty()) { val c = stack.removeLast(); if (reach.add(c)) byParent[c]?.forEach { stack.add(it.id) } }
        return fixed.map { if (it.id !in reach) it.copy(parentId = root.id) else it }
    }
}
