import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../services/api.dart';
import '../widgets/common.dart';
import '../widgets/support_sheet.dart';

class TicketsScreen extends StatefulWidget {
  const TicketsScreen({super.key});
  @override
  State<TicketsScreen> createState() => _TicketsScreenState();
}

class _TicketsScreenState extends State<TicketsScreen> {
  late Future<List<Map<String, dynamic>>> _future = Api.instance.myTickets();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Support tickets'),
        actions: [
          TextButton(onPressed: () => showSupportSheet(context), child: const Text('New')),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () async => setState(() => _future = Api.instance.myTickets()),
        child: FutureBuilder(
          future: _future,
          builder: (context, snap) {
            if (snap.connectionState != ConnectionState.done) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snap.hasError) return Center(child: Text('${snap.error}'));
            final tickets = snap.data ?? [];
            if (tickets.isEmpty) {
              return const EmptyState(
                icon: Icons.confirmation_number_outlined,
                title: 'No tickets yet',
                text: 'Use Need help? to raise a ticket. We SMS you when it moves.',
              );
            }
            return ListView.separated(
              padding: const EdgeInsets.all(16),
              itemCount: tickets.length,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (_, i) {
                final t = tickets[i];
                return Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AppColors.line),
                  ),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      Text('${t['number']}', style: const TextStyle(fontWeight: FontWeight.w800)),
                      const Spacer(),
                      Text('${t['statusLabel'] ?? t['status']}',
                          style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w700, fontSize: 12)),
                    ]),
                    const SizedBox(height: 4),
                    Text('${t['subject'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.w600)),
                    if ((t['lastMessagePreview'] ?? '').toString().isNotEmpty)
                      Text('${t['lastMessagePreview']}', style: const TextStyle(color: AppColors.text2, fontSize: 12.5)),
                    if (t['assignedTo'] is Map && (t['assignedTo']['name'] ?? '').toString().isNotEmpty)
                      Text('Assigned to ${t['assignedTo']['name']}', style: const TextStyle(fontSize: 12, color: AppColors.text3)),
                  ]),
                );
              },
            );
          },
        ),
      ),
    );
  }
}
