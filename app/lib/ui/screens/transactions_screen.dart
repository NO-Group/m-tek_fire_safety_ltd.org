import 'dart:io';

import 'package:flutter/material.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';

import '../../core/format.dart' as fmt;
import '../../core/theme.dart';
import '../../data/models.dart';
import '../../data/auth_store.dart';
import '../../data/store.dart';
import 'receipts_screen.dart';
import '../widgets.dart';

/// TRANSACTIONS — unified money ledger (sale payments, invoice payments,
/// refunds).
class TransactionsScreen extends StatefulWidget {
  const TransactionsScreen({super.key});

  @override
  State<TransactionsScreen> createState() => _TransactionsScreenState();
}

class _TransactionsScreenState extends State<TransactionsScreen> {
  String _filter = 'all';
  PaymentMethod? _method;
  DateTimeRange? _range;
  bool _refreshing = false;

  @override
  Widget build(BuildContext context) {
    final store = AppStore.instance;
    final txns = store.transactions.reversed.where((t) {
      final typeMatches = switch (_filter) {
        'sales' => t.type == TxnType.salePayment || t.type == TxnType.creditSale,
        'invoices' => t.type == TxnType.invoicePayment,
        'mils' => t.type == TxnType.milsPayment,
        'expenses' => t.type == TxnType.expense,
        'refunds' => t.isRefund,
        _ => true,
      };
      if (!typeMatches || (_method != null && t.method != _method)) return false;
      if (_range != null) {
        final from = DateTime(_range!.start.year, _range!.start.month, _range!.start.day);
        final to = DateTime(_range!.end.year, _range!.end.month, _range!.end.day, 23, 59, 59, 999);
        if (t.date.isBefore(from) || t.date.isAfter(to)) return false;
      }
      return true;
    }).toList();

    return Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          PageHeader(
            title: 'Transactions',
            subtitle: 'Every naira in and out — one ledger',
            icon: Icons.swap_horiz,
            actions: [
              IconButton(
                tooltip: 'Export filtered ledger',
                onPressed: txns.isEmpty ? null : () => _exportCsv(txns),
                icon: const Icon(Icons.ios_share_outlined),
              ),
              IconButton(
                tooltip: 'Refresh ledger',
                onPressed: _refreshing ? null : _refresh,
                icon: _refreshing
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : const Icon(Icons.refresh),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Wrap(
            spacing: 8,
            children: [
              for (final f in const [('all', 'All'), ('sales', 'Sales & credit'), ('invoices', 'Invoice payments'), ('mils', 'MILS payments'), ('expenses', 'Expenses'), ('refunds', 'Refunds')])
                ChoiceChip(
                  label: Text(f.$2),
                  selected: _filter == f.$1,
                  selectedColor: Theme.of(context).brightness == Brightness.dark ? Mtek.navy600 : Mtek.brandTint,
                  onSelected: (_) => setState(() => _filter = f.$1),
                ),
            ],
          ),
          const SizedBox(height: 8),
          LayoutBuilder(builder: (context, constraints) {
            final compact = constraints.maxWidth < 560;
            final method = DropdownButtonFormField<PaymentMethod?>(
              value: _method,
              isExpanded: true,
              decoration: const InputDecoration(labelText: 'Payment method', isDense: true),
              items: [
                const DropdownMenuItem<PaymentMethod?>(value: null, child: Text('All methods')),
                for (final value in PaymentMethod.values)
                  DropdownMenuItem<PaymentMethod?>(value: value, child: Text(MethodIcon.label(value))),
              ],
              onChanged: (value) => setState(() => _method = value),
            );
            final dates = OutlinedButton.icon(
              onPressed: _pickRange,
              icon: const Icon(Icons.date_range_outlined, size: 18),
              label: Text(_range == null
                  ? 'Any date'
                  : '${fmt.fmtDate(_range!.start)} – ${fmt.fmtDate(_range!.end)}'),
            );
            if (compact) {
              return Column(children: [method, const SizedBox(height: 8), SizedBox(width: double.infinity, child: dates)]);
            }
            return Row(children: [Expanded(child: method), const SizedBox(width: 10), dates]);
          }),
          const SizedBox(height: 8),
          Expanded(
            child: Card(
              clipBehavior: Clip.antiAlias,
              child: txns.isEmpty
                  ? const EmptyHint('No transactions match this filter')
                  : ListView.separated(
                      itemCount: txns.length + 1,
                      separatorBuilder: (_, __) => const Divider(height: 1),
                      itemBuilder: (context, i) {
                        if (i == txns.length) return const LoadOlderTile('transactions');
                        final t = txns[i];
                        final outgoing = t.isRefund || t.type == TxnType.expense;
                        return ListTile(
                          leading: CircleAvatar(
                            backgroundColor: outgoing ? Mtek.dangerTint : Mtek.brandTint,
                            child: Icon(
                              outgoing ? Icons.arrow_upward : Icons.arrow_downward,
                              size: 18,
                              color: outgoing ? Mtek.danger : Mtek.brand600,
                            ),
                          ),
                          title: Text(
                            '${_typeLabel(t.type)} — ${t.reference}',
                            style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                          ),
                          subtitle: Text('${fmt.fmtDateTime(t.date)} · ${MethodIcon.label(t.method)} · ${t.id}'),
                          trailing: AmountText(
                            outgoing ? -t.amount : t.amount,
                            color: outgoing ? Mtek.danger : Mtek.success,
                          ),
                          onTap: () => _openTransaction(context, t),
                        );
                      },
                    ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _pickRange() async {
    final now = DateTime.now();
    final selected = await showDateRangePicker(
      context: context,
      firstDate: DateTime(now.year - 10),
      lastDate: DateTime(now.year + 1),
      initialDateRange: _range,
    );
    if (selected != null && mounted) setState(() => _range = selected);
  }

  Future<void> _refresh() async {
    setState(() => _refreshing = true);
    await AppStore.instance.refreshRemote();
    if (mounted) setState(() => _refreshing = false);
  }

  Future<void> _exportCsv(List<Transaction> transactions) async {
    String cell(Object? value) {
      final escaped = value.toString().replaceAll('"', '""');
      return '"$escaped"';
    }
    final rows = <String>[
      'ID,Date,Type,Method,Reference,Amount (NGN)',
      for (final t in transactions)
        [
          t.id,
          t.date.toIso8601String(),
          t.isRefund ? 'refund' : t.type.name,
          t.method.name,
          t.reference,
          t.isRefund ? -t.amount : t.amount,
        ].map(cell).join(','),
    ];
    final directory = await getTemporaryDirectory();
    final file = File('${directory.path}/MFSL-transactions-${DateTime.now().millisecondsSinceEpoch}.csv');
    await file.writeAsString(rows.join('\n'), flush: true);
    await SharePlus.instance.share(ShareParams(
      files: [XFile(file.path, mimeType: 'text/csv')],
      subject: 'MFSL transaction ledger',
      text: 'Filtered MFSL transaction ledger (${transactions.length} entries).',
    ));
  }

  void _openTransaction(BuildContext context, Transaction t) {
    final matches = AppStore.instance.receipts.where((receipt) =>
        receipt.number == t.reference || receipt.forDoc == t.reference).toList();
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (sheetContext) => Padding(
        padding: const EdgeInsets.fromLTRB(24, 0, 24, 32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t.id, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 18)),
            const SizedBox(height: 16),
            _row('Type', _typeLabel(t.type)),
            _row('Amount', fmt.naira(t.isRefund ? -t.amount : t.amount)),
            _row('Method', MethodIcon.label(t.method)),
            _row('Date', fmt.fmtDateTime(t.date)),
            _row('Reference', t.reference),
            _row('Recorded in', 'Money ledger'),
            if (matches.isNotEmpty && !t.isReceivable && !t.isRefund)
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  icon: const Icon(Icons.receipt_long_outlined),
                  label: const Text('View receipt document'),
                  onPressed: () {
                    Navigator.pop(sheetContext);
                    const ReceiptsScreen().previewReceipt(context, matches.last);
                  },
                ),
              ),
            if (t.editHistory.isNotEmpty) ...[
              const Divider(),
              Text('Edit history (${t.editHistory.length})', style: const TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 6),
              for (final entry in t.editHistory.reversed.take(5))
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(
                    '${entry['edited_by_name'] ?? 'Staff'} · ${_historyDate(entry['edited_at'])}\n'
                    '${_historyValue(entry['before'])} → ${_historyValue(entry['after'])}',
                    style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant, fontSize: 12),
                  ),
                ),
            ],
            if (AuthStore.instance.isManagement &&
                t.type == TxnType.salePayment && RegExp(r'^[0-9a-fA-F]{24}$').hasMatch(t.id)) ...[
              const SizedBox(height: 8),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  icon: const Icon(Icons.edit_outlined),
                  label: const Text('Edit transaction'),
                  onPressed: () {
                    Navigator.pop(sheetContext);
                    _editTransaction(context, t);
                  },
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  String _historyDate(Object? value) {
    final date = DateTime.tryParse('$value')?.toLocal();
    return date == null ? 'Date unavailable' : fmt.fmtDateTime(date);
  }

  String _historyValue(Object? value) {
    if (value is! Map) return '—';
    final amount = value['amount'];
    final method = '${value['method'] ?? 'cash'}';
    final date = DateTime.tryParse('${value['date'] ?? ''}');
    return '${amount == null ? '—' : fmt.naira(int.tryParse('$amount') ?? 0)} · '
        '${method[0].toUpperCase()}${method.substring(1)} · '
        '${date == null ? '—' : fmt.fmtDate(date)}';
  }

  Future<void> _editTransaction(BuildContext context, Transaction txn) async {
    final amountController = TextEditingController(text: txn.amount.toString());
    var method = txn.method;
    var date = txn.date;
    final formKey = GlobalKey<FormState>();
    final result = await showDialog<(int, PaymentMethod, DateTime)>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(builder: (context, setDialogState) => AlertDialog(
        title: const Text('Edit transaction'),
        content: Form(
          key: formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextFormField(
                controller: amountController,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'Amount (₦)'),
                validator: (value) {
                  final amount = int.tryParse(value?.trim() ?? '');
                  return amount == null || amount <= 0 ? 'Enter an amount greater than zero' : null;
                },
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<PaymentMethod>(
                value: method,
                decoration: const InputDecoration(labelText: 'Payment method'),
                items: [for (final item in PaymentMethod.values)
                  DropdownMenuItem(value: item, child: Text(MethodIcon.label(item)))],
                onChanged: (value) { if (value != null) setDialogState(() => method = value); },
              ),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                icon: const Icon(Icons.calendar_today_outlined),
                label: Text(fmt.fmtDate(date)),
                onPressed: () async {
                  final picked = await showDatePicker(
                    context: context,
                    initialDate: date,
                    firstDate: DateTime(2000),
                    lastDate: DateTime.now().add(const Duration(days: 365)),
                  );
                  if (picked != null) setDialogState(() => date = DateTime(
                    picked.year, picked.month, picked.day, date.hour, date.minute));
                },
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              if (!formKey.currentState!.validate()) return;
              Navigator.pop(dialogContext, (int.parse(amountController.text.trim()), method, date));
            },
            child: const Text('Save changes'),
          ),
        ],
      )),
    );
    amountController.dispose();
    if (result == null || !context.mounted) return;
    try {
      await AppStore.instance.editTransaction(
        id: txn.id, amount: result.$1, method: result.$2, date: result.$3);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Transaction updated. The previous values are in edit history.')),
        );
      }
    } catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Could not edit transaction: $error')),
        );
      }
    }
  }

  String _typeLabel(TxnType type) => switch (type) {
        TxnType.salePayment => 'Sale payment',
        TxnType.creditSale => 'Credit sale (receivable)',
        TxnType.invoicePayment => 'Invoice payment',
        TxnType.milsPayment => 'MILS payment',
        TxnType.expense => 'Payment voucher expense',
        TxnType.refund => 'Refund',
      };

  Widget _row(String k, String v) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(width: 110, child: Text(k, style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant, fontSize: 13))),
            Expanded(child: Text(v, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13))),
          ],
        ),
      );
}
