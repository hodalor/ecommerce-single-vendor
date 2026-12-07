import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../state/app_state.dart';
import '../widgets/common.dart';
import 'auth_screen.dart';
import 'order_detail_screen.dart';

class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key});

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  Future<List<Order>>? _orders;
  String? _loadedFor;

  void _loadOrders() => setState(() => _orders = Api.instance.myOrders());

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthState>();
    final user = auth.user;

    if (user == null) {
      _orders = null;
      _loadedFor = null;
      final site = context.watch<SettingsState>().settings.siteName;
      return Scaffold(
        appBar: AppBar(title: const Text('Account')),
        body: EmptyState(
          icon: Icons.person_outline_rounded,
          title: 'Sign in to $site',
          text: 'Track your orders, save addresses and check out faster.',
          action: Column(children: [
            SizedBox(
              width: 220,
              child: FilledButton(
                onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const AuthScreen())),
                child: const Text('Sign in'),
              ),
            ),
            const SizedBox(height: 10),
            SizedBox(
              width: 220,
              child: OutlinedButton(
                onPressed: () => Navigator.of(context)
                    .push(MaterialPageRoute(builder: (_) => const AuthScreen(startOnRegister: true))),
                child: const Text('Create account'),
              ),
            ),
          ]),
        ),
      );
    }

    if (_loadedFor != user.id) {
      _loadedFor = user.id;
      _orders = Api.instance.myOrders();
    }

    return Scaffold(
      appBar: AppBar(title: const Text('Account')),
      body: RefreshIndicator(
        onRefresh: () async => _loadOrders(),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          children: [
            Container(
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(22),
                gradient: const LinearGradient(colors: [AppColors.ink, Color(0xFF12305F)]),
              ),
              child: Row(children: [
                CircleAvatar(
                  radius: 28,
                  backgroundColor: AppColors.brand,
                  child: Text(user.name[0].toUpperCase(),
                      style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800)),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(user.name, style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800)),
                    Text(user.email, style: TextStyle(color: Colors.white.withValues(alpha: 0.65))),
                  ]),
                ),
                IconButton(
                  onPressed: () => auth.logout(),
                  icon: const Icon(Icons.logout_rounded, color: Colors.white70),
                  tooltip: 'Sign out',
                ),
              ]),
            ),
            const SizedBox(height: 24),
            const Text('My orders', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            FutureBuilder<List<Order>>(
              future: _orders,
              builder: (context, snap) {
                if (snap.connectionState != ConnectionState.done) {
                  return const Padding(padding: EdgeInsets.all(40), child: Center(child: CircularProgressIndicator()));
                }
                if (snap.hasError) return Text('${snap.error}', style: const TextStyle(color: AppColors.danger));
                final orders = snap.data ?? [];
                if (orders.isEmpty) {
                  return const EmptyState(
                    icon: Icons.inventory_2_outlined,
                    title: 'No orders yet',
                    text: 'Orders you place will show up here.',
                  );
                }
                return Column(
                  children: [
                    for (final o in orders)
                      GestureDetector(
                        onTap: () async {
                          await Navigator.of(context)
                              .push(MaterialPageRoute(builder: (_) => OrderDetailScreen(orderId: o.id)));
                          _loadOrders();
                        },
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 10),
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(color: AppColors.line),
                          ),
                          child: Row(children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(12),
                              child: SizedBox(width: 56, height: 56, child: NetImage(o.items.firstOrNull?.image)),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text(o.orderNumber, style: const TextStyle(fontWeight: FontWeight.w700)),
                                const SizedBox(height: 2),
                                Text('${formatDate(o.createdAt)} · ${o.itemCount} item(s)',
                                    style: const TextStyle(color: AppColors.text2, fontSize: 12.5)),
                                const SizedBox(height: 6),
                                Pill.status(o.status),
                              ]),
                            ),
                            Text(formatPrice(o.total), style: const TextStyle(fontWeight: FontWeight.w800)),
                          ]),
                        ),
                      ),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}
