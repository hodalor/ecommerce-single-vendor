import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/theme.dart';
import '../services/api.dart';
import '../state/app_state.dart';
import 'order_detail_screen.dart';

const ghanaRegions = [
  'Greater Accra', 'Ashanti', 'Central', 'Eastern', 'Western', 'Western North', 'Volta', 'Oti',
  'Northern', 'Savannah', 'North East', 'Upper East', 'Upper West', 'Bono', 'Bono East', 'Ahafo',
];

class CheckoutScreen extends StatefulWidget {
  const CheckoutScreen({super.key});

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final _form = GlobalKey<FormState>();
  late final Map<String, TextEditingController> _c;
  String _region = 'Greater Accra';
  String? _zoneCity;
  String _payment = 'cash_on_delivery';
  Map<String, dynamic>? _quote;
  bool _submitting = false;
  List<Map<String, String>> _methods = const [];
  List<Map<String, String>> _zones = const [];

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
    _zones = settings.deliveryZones;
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
    };
    if (ghanaRegions.contains(saved['region'])) _region = saved['region'];
    final savedCity = '${saved['city'] ?? ''}';
    if (_zones.any((z) => z['city'] == savedCity)) _zoneCity = savedCity;
    _refreshQuote();
  }

  void _refreshQuote() {
    final city = _zones.isNotEmpty ? _zoneCity : _c['city']?.text;
    Api.instance.quote(context.read<CartState>().items, city: city).then((q) {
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
    if (_zones.isNotEmpty && _quote?['deliveryAvailable'] == false) return;
    final cart = context.read<CartState>();
    final auth = context.read<AuthState>();
    setState(() => _submitting = true);
    final address = {
      'fullName': _c['fullName']!.text.trim(),
      'phone': _c['phone']!.text.trim(),
      'region': _region,
      'city': (_zones.isNotEmpty ? _zoneCity : _c['city']!.text).toString().trim(),
      'street': _c['street']!.text.trim(),
      'landmark': _c['landmark']!.text.trim(),
    };
    try {
      final result = await Api.instance.placeOrder(
        items: cart.items,
        address: address,
        paymentMethod: _payment,
        notes: _c['notes']!.text.trim(),
      );
      if (auth.user!.addresses.isEmpty) {
        Api.instance.saveAddresses([{...address, 'isDefault': true}]).then((_) => auth.refresh()).catchError((_) {});
      }
      cart.clear();
      if (!mounted) return;
      final payUrl = result.authorizationUrl;
      if (payUrl != null) {
        final uri = Uri.parse(payUrl);
        if (await canLaunchUrl(uri)) {
          await launchUrl(uri, mode: LaunchMode.externalApplication);
        }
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
    final blocked = _zones.isNotEmpty && _quote?['deliveryAvailable'] == false;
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
              DropdownButtonFormField<String>(
                initialValue: _region,
                decoration: const InputDecoration(labelText: 'Region'),
                items: ghanaRegions.map((r) => DropdownMenuItem(value: r, child: Text(r))).toList(),
                onChanged: (v) => setState(() => _region = v!),
              ),
              if (_zones.isEmpty)
                _field('city', 'City / Town', onChanged: (_) => _refreshQuote())
              else
                DropdownButtonFormField<String>(
                  initialValue: _zoneCity ?? '',
                  decoration: const InputDecoration(labelText: 'City we deliver to'),
                  items: [
                    const DropdownMenuItem(value: '', child: Text('Select a city')),
                    ..._zones.map((z) => DropdownMenuItem(
                          value: z['city'],
                          child: Text('${z['city']} · ${z['mode'] == 'free' ? 'Free delivery' : 'Paid delivery'}'),
                        )),
                  ],
                  onChanged: (v) {
                    _zoneCity = (v == null || v.isEmpty) ? null : v;
                    setState(() {});
                    _refreshQuote();
                  },
                  validator: (v) => (v == null || v.isEmpty) ? 'Choose a city we deliver to' : null,
                ),
              _field('street', 'Street address or GhanaPost GPS'),
              _field('landmark', 'Landmark (optional)', required: false),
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
