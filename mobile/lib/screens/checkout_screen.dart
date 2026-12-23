import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/theme.dart';
import '../services/api.dart';
import '../state/app_state.dart';
import 'order_detail_screen.dart';

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _form = GlobalKey<FormState>();
  late final Map<String, TextEditingController> _c;
  String _region = '';
  String? _town;
  String _receiverRegion = '';
  String? _receiverTown;
  bool _forSomeoneElse = false;
  String _payment = 'cash_on_delivery';
  Map<String, dynamic>? _quote;
  bool _submitting = false;
  List<Map<String, String>> _methods = const [];
  List<Map<String, dynamic>> _locations = const [];

  @override
  void initState() {
    super.initState();
    final user = context.read<AuthState>().user!;
    final settings = context.read<SettingsState>().settings;
    _methods = settings.paymentMethods.isNotEmpty
        ? settings.paymentMethods
        : [
            {'key': 'cash_on_delivery', 'label': 'Pay on delivery', 'description': 'Cash or MoMo when it arrives'},
          ];
    _payment = _methods.first['key']!;
    _locations = settings.locations;
    final saved = user.addresses.isNotEmpty
        ? user.addresses.firstWhere((a) => a['isDefault'] == true, orElse: () => user.addresses.first)
        : <String, dynamic>{};
    _c = {
      'fullName': TextEditingController(text: saved['fullName'] ?? user.name),
      'phone': TextEditingController(text: saved['phone'] ?? user.phone ?? ''),
      'city': TextEditingController(text: saved['city'] ?? ''),
      'street': TextEditingController(text: saved['street'] ?? ''),
      'landmark': TextEditingController(text: saved['landmark'] ?? ''),
      'notes': TextEditingController(),
      'momoPhone': TextEditingController(text: saved['phone'] ?? user.phone ?? ''),
      'receiverName': TextEditingController(),
      'receiverPhone': TextEditingController(),
      'receiverCity': TextEditingController(),
      'receiverStreet': TextEditingController(),
      'receiverLandmark': TextEditingController(),
    };
    _region = '${saved['region'] ?? ''}';
    final savedCity = '${saved['city'] ?? ''}';
    final towns = _townsFor(_region);
    if (towns.contains(savedCity)) {
      _town = savedCity;
    } else if (savedCity.isNotEmpty) {
      _town = '__other__';
    }
    _refreshQuote();
  }

  List<String> _townsFor(String region) {
    final group = _locations.cast<Map<String, dynamic>>().where((g) => g['region'] == region);
    if (group.isEmpty) return const [];
    return ((group.first['towns'] ?? []) as List).map((t) => '$t').toList();
  }

  String get _deliveryCity => _town == '__other__' ? _c['city']!.text.trim() : (_town ?? '');

  String get _receiverCity => _receiverTown == '__other__' ? _c['receiverCity']!.text.trim() : (_receiverTown ?? '');

  String get _activeRegion => _forSomeoneElse ? _receiverRegion : _region;

  String get _activeCity => _forSomeoneElse ? _receiverCity : _deliveryCity;

  String get _addressLine {
    final street = (_forSomeoneElse ? _c['receiverStreet'] : _c['street'])!.text.trim();
    final landmark = (_forSomeoneElse ? _c['receiverLandmark'] : _c['landmark'])!.text.trim();
    return [street, _activeCity, _activeRegion, landmark].where((part) => part.isNotEmpty).join(', ');
  }

  void _refreshQuote() {
    final city = _activeCity;
    Api.instance.quote(context.read<CartState>().items, city: city, region: _activeRegion).then((q) {
      if (mounted) setState(() => _quote = q);
    }).catchError((_) {});
  }

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _place() async {
    if (!_form.currentState!.validate()) return;
    if (_quote?['deliveryAvailable'] == false) return;
    final cart = context.read<CartState>();
    final auth = context.read<AuthState>();
    final mtnMomo = _payment == 'mobile_money' && context.read<SettingsState>().settings.momoChannel == 'mtn_momo';
    setState(() => _submitting = true);
    final address = _forSomeoneElse
        ? {
            'fullName': _c['receiverName']!.text.trim(),
            'phone': _c['receiverPhone']!.text.trim(),
            'region': _receiverRegion,
            'city': _receiverCity,
            'street': _c['receiverStreet']!.text.trim(),
            'landmark': _c['receiverLandmark']!.text.trim(),
          }
        : {
            'fullName': _c['fullName']!.text.trim(),
            'phone': _c['phone']!.text.trim(),
            'region': _region,
            'city': _deliveryCity,
            'street': _c['street']!.text.trim(),
            'landmark': _c['landmark']!.text.trim(),
          };
    try {
      final result = await Api.instance.placeOrder(
        items: cart.items,
        address: address,
        paymentMethod: _payment,
        notes: _c['notes']!.text.trim(),
        momoPhone: mtnMomo ? _c['momoPhone']!.text.trim() : null,
      );
      if (!_forSomeoneElse) {
        Api.instance.saveProfile({
          'region': _region,
          'city': _deliveryCity,
          'addresses': [{...address, 'isDefault': true}],
        }).then((_) => auth.refresh()).catchError((_) {});
      }
      cart.clear();
      if (!mounted) return;
      final payUrl = result.authorizationUrl;
      if (payUrl != null && payUrl.isNotEmpty) {
        final uri = Uri.parse(payUrl);
        if (await canLaunchUrl(uri)) {
          await launchUrl(uri, mode: LaunchMode.externalApplication);
        }
      } else if (result.awaitingApproval && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Approve the MTN MoMo prompt on your phone.')),
        );
      }
      if (!mounted) return;
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => OrderDetailScreen(orderId: result.order.id, justPlaced: true)),
        (r) => r.isFirst,
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _submitting = false);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e'), backgroundColor: AppColors.danger));
    }
  }

  @override
  Widget build(BuildContext context) {
    final cart = context.watch<CartState>();
    final subtotal = (_quote?['subtotal'] as num?)?.toDouble() ?? cart.subtotal;
    final blocked = _activeCity.isNotEmpty && _quote?['deliveryAvailable'] == false;
    final delivery = blocked ? 0.0 : ((_quote?['deliveryFee'] as num?)?.toDouble() ?? 0);
    final total = subtotal + delivery;

    return Scaffold(
      appBar: AppBar(title: const Text('Checkout')),
      body: Form(
        key: _form,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
          children: [
            _card('Delivery details', Icons.location_on_outlined, [
              _field('fullName', 'Full name'),
              _field('phone', 'Phone number', keyboard: TextInputType.phone),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Checkout for another person', style: TextStyle(fontWeight: FontWeight.w700)),
                subtitle: const Text('Deliver to a different region, town, and address.'),
                value: _forSomeoneElse,
                onChanged: (v) {
                  setState(() => _forSomeoneElse = v);
                  _refreshQuote();
                },
              ),
              if (!_forSomeoneElse) ..._locationFields(forReceiver: false),
              if (_forSomeoneElse) ...[
                _field('receiverName', 'Recipient name'),
                _field('receiverPhone', 'Recipient phone', keyboard: TextInputType.phone),
                ..._locationFields(forReceiver: true),
              ],
              if (_addressLine.isNotEmpty)
                Text('Delivery address: $_addressLine', style: const TextStyle(color: AppColors.text2, fontWeight: FontWeight.w600)),
              if (!_forSomeoneElse)
                FilledButton(
                  style: FilledButton.styleFrom(backgroundColor: AppColors.ink),
                  onPressed: () async {
                    try {
                      await Api.instance.saveProfile({
                        'region': _region,
                        'city': _deliveryCity,
                        'phone': _c['phone']!.text.trim(),
                        'addresses': [
                          {
                            'fullName': _c['fullName']!.text.trim(),
                            'phone': _c['phone']!.text.trim(),
                            'region': _region,
                            'city': _deliveryCity,
                            'street': _c['street']!.text.trim(),
                            'landmark': _c['landmark']!.text.trim(),
                            'isDefault': true,
                          }
                        ],
                      });
                      if (!context.mounted) return;
                      await context.read<AuthState>().refresh();
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Delivery address saved.')));
                    } catch (e) {
                      if (!context.mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e'), backgroundColor: AppColors.danger));
                    }
                  },
                  child: const Text('Save address'),
                ),
            ]),
            const SizedBox(height: 14),
            _card('Payment method', Icons.account_balance_wallet_outlined, [
              for (final m in _methods)
                _PayOption(
                  label: m['label']!,
                  hint: m['description'] ?? '',
                  icon: m['key'] == 'card'
                      ? Icons.credit_card_rounded
                      : m['key'] == 'mobile_money'
                          ? Icons.phone_android_rounded
                          : Icons.payments_outlined,
                  selected: _payment == m['key'],
                  onTap: () => setState(() => _payment = m['key']!),
                ),
              if (_payment == 'mobile_money' && context.watch<SettingsState>().settings.momoChannel == 'mtn_momo')
                _field('momoPhone', 'MTN Mobile Money number', keyboard: TextInputType.phone),
              _field('notes', 'Order notes (optional)', required: false, lines: 2),
            ]),
            const SizedBox(height: 14),
            _card('Summary', Icons.receipt_long_outlined, [
              _row('Items (${cart.count})', formatPrice(subtotal)),
              _row('Delivery', blocked ? 'Unavailable' : (delivery == 0 ? 'Free' : formatPrice(delivery))),
              if (blocked)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text('${_quote?['deliveryReason'] ?? 'We do not deliver to this city.'}',
                      style: const TextStyle(color: AppColors.danger, fontWeight: FontWeight.w600)),
                ),
              const Divider(),
              _row('Total', formatPrice(total), bold: true),
            ]),
          ],
        ),
      ),
      bottomNavigationBar: Container(
        padding: EdgeInsets.fromLTRB(16, 12, 16, 12 + MediaQuery.of(context).padding.bottom),
        decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: AppColors.line))),
        child: FilledButton(
          onPressed: _submitting || blocked ? null : _place,
          child: _submitting
              ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: Colors.white))
              : Text('Place order · ${formatPrice(total)}'),
        ),
      ),
    );
  }

  List<Widget> _locationFields({required bool forReceiver}) {
    final region = forReceiver ? _receiverRegion : _region;
    final town = forReceiver ? _receiverTown : _town;
    final cityKey = forReceiver ? 'receiverCity' : 'city';
    final streetKey = forReceiver ? 'receiverStreet' : 'street';
    final landmarkKey = forReceiver ? 'receiverLandmark' : 'landmark';
    return [
      DropdownButtonFormField<String>(
        initialValue: region,
        decoration: const InputDecoration(labelText: 'Region'),
        items: [
          const DropdownMenuItem(value: '', child: Text('Select a region')),
          ..._locations.map((g) => DropdownMenuItem(value: '${g['region']}', child: Text('${g['region']}'))),
        ],
        onChanged: (v) {
          if (forReceiver) {
            _receiverRegion = v ?? '';
            _receiverTown = null;
          } else {
            _region = v ?? '';
            _town = null;
          }
          setState(() {});
          _refreshQuote();
        },
        validator: (v) => (v == null || v.isEmpty) ? 'Choose your region' : null,
      ),
      DropdownButtonFormField<String>(
        initialValue: town ?? '',
        decoration: const InputDecoration(labelText: 'Town'),
        items: [
          const DropdownMenuItem(value: '', child: Text('Select a town')),
          ..._townsFor(region).map((t) => DropdownMenuItem(value: t, child: Text(t))),
          const DropdownMenuItem(value: '__other__', child: Text('Other — my town is not listed')),
        ],
        onChanged: (v) {
          final next = (v == null || v.isEmpty) ? null : v;
          if (forReceiver) {
            _receiverTown = next;
          } else {
            _town = next;
          }
          setState(() {});
          _refreshQuote();
        },
        validator: (v) => (v == null || v.isEmpty) ? 'Choose your town' : null,
      ),
      if (town == '__other__') _field(cityKey, 'Type your town', onChanged: (_) => _refreshQuote()),
      _field(streetKey, 'Address'),
      _field(landmarkKey, 'Landmark (optional)', required: false),
    ];
  }

  Widget _card(String title, IconData icon, List<Widget> children) => Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: AppColors.line),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(children: [
              Icon(icon, size: 20, color: AppColors.brand),
              const SizedBox(width: 8),
              Text(title, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
            ]),
            const SizedBox(height: 14),
            for (final c in children) Padding(padding: const EdgeInsets.only(bottom: 12), child: c),
          ],
        ),
      );

  Widget _field(String key, String label, {bool required = true, TextInputType? keyboard, int lines = 1, ValueChanged<String>? onChanged}) =>
      TextFormField(
        controller: _c[key],
        keyboardType: keyboard,
        maxLines: lines,
        decoration: InputDecoration(labelText: label),
        onChanged: onChanged,
        validator: required ? (v) => (v == null || v.trim().isEmpty) ? 'Required' : null : null,
      );

  Widget _row(String l, String v, {bool bold = false}) => Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(l, style: TextStyle(color: bold ? AppColors.text : AppColors.text2, fontWeight: bold ? FontWeight.w800 : FontWeight.w500)),
          Text(v, style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w600, fontSize: bold ? 17 : 14)),
        ],
      );
}

class _PayOption extends StatelessWidget {
  final String label, hint;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;
  const _PayOption({required this.label, required this.hint, required this.icon, required this.selected, required this.onTap});

  @override
  Widget build(BuildContext context) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: selected ? AppColors.brand50 : Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: selected ? AppColors.brand : AppColors.line, width: 1.5),
          ),
          child: Row(children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: AppColors.line),
              ),
              child: Icon(icon, color: AppColors.brand, size: 20),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
                Text(hint, style: const TextStyle(color: AppColors.text2, fontSize: 12.5)),
              ]),
            ),
            Icon(selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                color: selected ? AppColors.brand : AppColors.text3),
          ]),
        ),
      );
}
