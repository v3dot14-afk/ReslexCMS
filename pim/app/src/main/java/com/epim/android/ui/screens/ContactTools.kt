package com.epim.android.ui.screens

import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.epim.android.data.*
import com.epim.android.ui.*
import com.epim.android.ui.theme.ButtonShape

/**
 * Слияние писем (как рассылки EssentialPIM): шаблон с полями {Имя}, {Компания}…,
 * персональное письмо каждому контакту через почтовое приложение или печать всех писем.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MailMergeDialog(contacts: List<Contact>, onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    var subject by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("Здравствуйте, {Имя}!\n\n") }
    var step by remember { mutableIntStateOf(0) }
    val sent = remember { mutableStateListOf<String>() }
    var focusBody by remember { mutableStateOf(true) }
    val withEmail = contacts.filter { c -> c.emails.any { it.value.isNotBlank() } }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (step == 0) "Слияние: письмо по шаблону" else "Отправка (${sent.size}/${withEmail.size})") },
        text = {
            if (step == 0) Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("Получателей: ${contacts.size}, с e-mail: ${withEmail.size}. Поля в фигурных скобках заменятся данными каждого контакта.",
                    style = MaterialTheme.typography.bodySmall)
                OutlinedTextField(subject, { subject = it }, label = { Text("Тема") }, singleLine = true, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(body, { body = it }, label = { Text("Текст письма") }, minLines = 6, modifier = Modifier.fillMaxWidth())
                Text("Вставить поле:", style = MaterialTheme.typography.labelMedium)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Reports.mergeFields.forEach { f -> SuggestionChip(onClick = { body += f }, label = { Text(f) }) }
                }
                contacts.firstOrNull()?.let { c ->
                    HorizontalDivider()
                    Text("Предпросмотр для «${c.displayTitle()}»:", style = MaterialTheme.typography.labelMedium)
                    Text(Reports.merge(subject, c), style = MaterialTheme.typography.titleSmall)
                    Text(Reports.merge(body, c), style = MaterialTheme.typography.bodySmall)
                }
            } else LazyColumn(Modifier.heightIn(max = 460.dp)) {
                items(withEmail, key = { it.id }) { c ->
                    ListItem(
                        headlineContent = { Text(c.displayTitle(), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                        supportingContent = { Text(c.emails.first { it.value.isNotBlank() }.value, maxLines = 1) },
                        trailingContent = {
                            if (c.id in sent) Icon(Icons.Filled.Check, "Отправлено", tint = MaterialTheme.colorScheme.primary)
                            else IconButton(onClick = {
                                if (sendMail(ctx, c.emails.first { it.value.isNotBlank() }.value, "", Reports.merge(subject, c), Reports.merge(body, c))) sent += c.id
                            }) { Icon(Icons.Filled.Send, "Отправить") }
                        },
                    )
                }
            }
        },
        confirmButton = {
            Row(Modifier.horizontalScroll(rememberScrollState())) {
                if (step == 0) {
                    TextButton(shape = ButtonShape, onClick = { printHtml(ctx, "Письма", Reports.letters(subject, body, contacts)) }) { Text("Печать / PDF") }
                    TextButton(shape = ButtonShape, enabled = withEmail.isNotEmpty(), onClick = { step = 1 }) { Text("Отправить…") }
                } else TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Готово") }
            }
        },
        dismissButton = { TextButton(shape = ButtonShape, onClick = { if (step == 1) step = 0 else onDismiss() }) { Text(if (step == 1) "Назад" else "Отмена") } },
    )
}

/** Печать наклеек и конвертов для выбранных контактов. */
@Composable
fun LabelsDialog(contacts: List<Contact>, envelopes: Boolean, onDismiss: () -> Unit) {
    val ctx = LocalContext.current
    val layouts = listOf(Triple(3, 8, "A4, 3×8 (70×37 мм)"), Triple(3, 7, "A4, 3×7 (70×42 мм)"), Triple(2, 7, "A4, 2×7 (105×42 мм)"), Triple(2, 5, "A4, 2×5 (105×59 мм)"), Triple(2, 4, "A4, 2×4 (105×74 мм)"))
    val formats = listOf("DL" to "DL (220×110 мм)", "C5" to "C5 (229×162 мм)", "C6" to "C6 (162×114 мм)")
    var layout by remember { mutableIntStateOf(0) }
    var format by remember { mutableIntStateOf(0) }
    var onlyAddr by remember { mutableStateOf(true) }
    var sender by remember { mutableStateOf("") }
    val list = if (onlyAddr) contacts.filter { it.address.isNotBlank() } else contacts
    AlertDialog(
        onDismissRequest = onDismiss,
        icon = { Icon(if (envelopes) Icons.Filled.Email else Icons.Filled.Label, null) },
        title = { Text(if (envelopes) "Печать конвертов" else "Печать наклеек") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (envelopes) {
                    Dropdown("Формат конверта", formats.map { it.second }, format, { format = it })
                    OutlinedTextField(sender, { sender = it }, label = { Text("Отправитель (необязательно)") }, minLines = 2, modifier = Modifier.fillMaxWidth())
                } else Dropdown("Лист наклеек", layouts.map { it.third }, layout, { layout = it })
                SwitchRow("Только контакты с адресом", onlyAddr, { onlyAddr = it })
                Text("Будет напечатано: ${list.size}", style = MaterialTheme.typography.bodySmall)
            }
        },
        confirmButton = {
            TextButton(shape = ButtonShape, enabled = list.isNotEmpty(), onClick = {
                val html = if (envelopes) Reports.envelopes(list, sender, formats[format].first) else Reports.labels(list, layouts[layout].first, layouts[layout].second)
                printHtml(ctx, if (envelopes) "Конверты" else "Наклейки", html); onDismiss()
            }) { Text("Печать / PDF") }
        },
        dismissButton = { TextButton(shape = ButtonShape, onClick = onDismiss) { Text("Отмена") } },
    )
}
