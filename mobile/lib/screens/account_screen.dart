import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../state/app_state.dart';
import '../widgets/common.dart';
import 'auth_screen.dart';
import 'order_detail_screen.dart';
import 'tickets_screen.dart';

class AccountScreen extends StatefulWidget {
  const AccountScreen({super.key});

  @override
  State<AccountScreen> createState() => _AccountScreenState();
}

class _AccountScreenState extends State<AccountScreen> {
  Future<List<Order>>? _orders;
  String? _loadedFor;

  void _loadOrders() => setState(() => _orders = Api.instance.myOrders());

  Future<void> _confirmDelete(BuildContext context) async {
    final password = TextEditingController();
    final remark = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Delete account'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('This removes your login, saved addresses and wishlist. Orders already placed are kept so a delivery can be finished.'),
            const SizedBox(height: 12),
            TextField(controller: password, obscureText: true, decoration: const InputDecoration(labelText: 'Password')),
            const SizedBox(height: 8),
            TextField(controller: remark, decoration: const InputDecoration(labelText: 'Remark (optional)')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancel')),
          TextButton(onPressed: () => Navigator.pop(context, true), child: const Text('Delete')),
        ],
      ),
    );
    final pass = password.text;
    final note = remark.text;
    password.dispose();
    remark.dispose();
    if (confirmed != true || !context.mounted) return;
    try {
      await Api.instance.deleteAccount(password: pass, remark: note);
      if (!context.mounted) return;
      await context.read<AuthState>().logout();
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Your account has been deleted')));
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e'), backgroundColor: AppColors.danger));
    }
  }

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
                    Text(user.email.isNotEmpty ? user.email : (user.phone ?? ''), style: TextStyle(color: Colors.white.withValues(alpha: 0.65))),
                  ]),
                ),
                IconButton(
                  onPressed: () => auth.logout(),
                  icon: const Icon(Icons.logout_rounded, color: Colors.white70),
                  tooltip: 'Sign out',
                ),
              ]),
            ),
            const SizedBox(height: 16),
            _AddressCard(user: user),
            const SizedBox(height: 8),
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton(
                onPressed: () => _confirmDelete(context),
                child: const Text('Delete account', style: TextStyle(color: AppColors.danger, fontWeight: FontWeight.w700)),
              ),
            ),
            const SizedBox(height: 8),
            ListTile(
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.confirmation_number_outlined, color: AppColors.brand),
              title: const Text('Support tickets', style: TextStyle(fontWeight: FontWeight.w700)),
              subtitle: const Text('Status updates are sent by SMS'),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const TicketsScreen())),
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

class _AddressCard extends StatefulWidget {
  final User user;
  const _AddressCard({required this.user});

  @override
  State<_AddressCard> createState() => _AddressCardState();
}

class _AddressCardState extends State<_AddressCard> {
  late String _region;
  late String? _town;
  late final TextEditingController _city;
  late final TextEditingController _street;
  late final TextEditingController _landmark;
  String? _note;
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final saved = widget.user.addresses.cast<Map<String, dynamic>>().where((a) => a['isDefault'] == true);
    final address = saved.isNotEmpty ? saved.first : (widget.user.addresses.isNotEmpty ? widget.user.addresses.first : <String, dynamic>{});
    _region = '${address['region'] ?? ''}';
    final city = '${address['city'] ?? ''}';
    _city = TextEditingController(text: city);
    _street = TextEditingController(text: '${address['street'] ?? ''}');
    _landmark = TextEditingController(text: '${address['landmark'] ?? ''}');
    final locations = context.read<SettingsState>().settings.locations;
    final towns = _towns(locations, _region);
    _town = towns.contains(city) ? city : (city.isEmpty ? null : '__other__');
  }

  List<String> _towns(List<Map<String, dynamic>> locations, String region) {
    final group = locations.where((g) => g['region'] == region);
    if (group.isEmpty) return const [];
    return ((group.first['towns'] ?? []) as List).map((t) => '$t').toList();
  }

  @override
  void dispose() {
    _city.dispose();
    _street.dispose();
    _landmark.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final city = _town == '__other__' ? _city.text.trim() : (_town ?? '');
    if (_region.isEmpty || city.isEmpty) {
      setState(() => _note = 'Choose a region and town.');
      return;
    }
    setState(() => _saving = true);
    try {
      await Api.instance.saveProfile({
        'region': _region,
        'city': city,
        'addresses': [
          {
            'fullName': widget.user.name,
            'phone': widget.user.phone,
            'region': _region,
            'city': city,
            'street': _street.text.trim(),
            'landmark': _landmark.text.trim(),
            'isDefault': true,
          }
        ],
      });
      if (!mounted) return;
      await context.read<AuthState>().refresh();
      setState(() => _note = 'Delivery address saved.');
    } catch (e) {
      setState(() => _note = '$e');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final locations = context.watch<SettingsState>().settings.locations;
    final towns = _towns(locations, _region);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(18), border: Border.all(color: AppColors.line)),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Text('Delivery address', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
        const SizedBox(height: 4),
        const Text('Optional street details. Checkout loads this and you can change it there.', style: TextStyle(color: AppColors.text2, fontSize: 13)),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _region,
          decoration: const InputDecoration(labelText: 'Region'),
          items: [
            const DropdownMenuItem(value: '', child: Text('Select a region')),
            ...locations.map((g) => DropdownMenuItem(value: '${g['region']}', child: Text('${g['region']}'))),
          ],
          onChanged: (v) => setState(() {
            _region = v ?? '';
            _town = null;
          }),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          initialValue: _town ?? '',
          decoration: const InputDecoration(labelText: 'Town'),
          items: [
            const DropdownMenuItem(value: '', child: Text('Select a town')),
            ...towns.map((t) => DropdownMenuItem(value: t, child: Text(t))),
            const DropdownMenuItem(value: '__other__', child: Text('Other — my town is not listed')),
          ],
          onChanged: (v) => setState(() => _town = (v == null || v.isEmpty) ? null : v),
        ),
        if (_town == '__other__') ...[
          const SizedBox(height: 12),
          TextFormField(controller: _city, decoration: const InputDecoration(labelText: 'Type your town')),
        ],
        const SizedBox(height: 12),
        TextFormField(controller: _street, decoration: const InputDecoration(labelText: 'Street address (optional)')),
        const SizedBox(height: 12),
        TextFormField(controller: _landmark, decoration: const InputDecoration(labelText: 'Landmark (optional)')),
        if (_note != null) ...[
          const SizedBox(height: 8),
          Text(_note!, style: const TextStyle(fontSize: 13)),
        ],
        const SizedBox(height: 12),
        FilledButton(
          style: FilledButton.styleFrom(backgroundColor: AppColors.ink),
          onPressed: _saving ? null : _save,
          child: Text(_saving ? 'Saving…' : 'Save address'),
        ),
      ]),
    );
  }
}
