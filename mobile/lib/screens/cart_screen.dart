import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../state/app_state.dart';
import '../widgets/common.dart';
import 'auth_screen.dart';
import 'checkout_screen.dart';
import 'shell.dart';

class CartScreen extends StatelessWidget {
  final bool standalone;
  const CartScreen({super.key, this.standalone = false});

  @override
  Widget build(BuildContext context) {
    final cart = context.watch<CartState>();
    final settings = context.watch<SettingsState>().settings;
    final subtotal = cart.subtotal;
    final zones = settings.deliveryZones;
    final delivery = zones.isEmpty ? settings.deliveryFeeFor(subtotal) : null;
    final threshold = settings.freeDeliveryThreshold;
    final progress = threshold > 0 ? (subtotal / threshold).clamp(0.0, 1.0) : 1.0;

    return Scaffold(
      appBar: AppBar(title: Text('My cart${cart.count > 0 ? ' (${cart.count})' : ''}')),
      body: cart.items.isEmpty
          ? EmptyState(
              icon: Icons.shopping_bag_outlined,
              title: 'Your cart is empty',
              text: 'Browse our catalog and add something you love.',
              action: SizedBox(
                width: 200,
                child: FilledButton(
                  onPressed: () => standalone ? Navigator.pop(context) : Shell.goToTab(context, 0),
                  child: const Text('Start shopping'),
                ),
              ),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
              children: [
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(color: AppColors.brand50, borderRadius: BorderRadius.circular(14)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(children: [
                        const Icon(Icons.local_shipping_outlined, size: 18, color: AppColors.brandDark),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            zones.isNotEmpty
                                ? 'Delivery is available in selected cities. The fee is confirmed at checkout.'
                                : delivery == 0
                                    ? 'You qualify for free delivery'
                                    : 'Add ${formatPrice(threshold - subtotal)} more for free delivery',
                            style: const TextStyle(color: AppColors.brandDark, fontSize: 13, fontWeight: FontWeight.w600),
                          ),
                        ),
                      ]),
                      if (zones.isEmpty) ...[
                        const SizedBox(height: 10),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(99),
                          child: LinearProgressIndicator(
                            value: progress,
                            minHeight: 6,
                            backgroundColor: AppColors.brand.withValues(alpha: 0.15),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                for (final item in cart.items)
                  Dismissible(
                    key: ValueKey(item.id),
                    direction: DismissDirection.endToStart,
                    onDismissed: (_) => cart.remove(item.id),
                    background: Container(
                      alignment: Alignment.centerRight,
                      padding: const EdgeInsets.only(right: 24),
                      margin: const EdgeInsets.only(bottom: 10),
                      decoration: BoxDecoration(color: AppColors.danger, borderRadius: BorderRadius.circular(18)),
                      child: const Icon(Icons.delete_outline_rounded, color: Colors.white),
                    ),
                    child: Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: AppColors.line),
                      ),
                      child: Row(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(12),
                            child: SizedBox(width: 80, height: 80, child: NetImage(item.image)),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (item.brand != null)
                                  Text(item.brand!, style: const TextStyle(fontSize: 11, color: AppColors.brand, fontWeight: FontWeight.w700)),
                                Text(item.name,
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontWeight: FontWeight.w600, height: 1.3)),
                                if (item.components.isNotEmpty)
                                  Text(
                                    item.components.map((c) => '${(c['quantity'] ?? 1) > 1 ? '${c['quantity']}× ' : ''}${c['name']}').join(', '),
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(fontSize: 11.5, color: AppColors.text2),
                                  ),
                                const SizedBox(height: 6),
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(formatPrice(item.price),
                                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
                                    ),
                                    _QtyStepper(
                                      value: item.quantity,
                                      max: item.stock,
                                      onChanged: (q) => cart.setQuantity(item.id, q),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
      bottomNavigationBar: cart.items.isEmpty
          ? null
          : Container(
              padding: EdgeInsets.fromLTRB(20, 16, 20, 16 + (standalone ? MediaQuery.of(context).padding.bottom : 0)),
              decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: AppColors.line))),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  _row('Subtotal', formatPrice(subtotal)),
                  const SizedBox(height: 6),
                  _row('Delivery', zones.isNotEmpty ? 'At checkout' : (delivery == 0 ? 'Free' : formatPrice(delivery))),
                  const Divider(height: 24),
                  _row('Total', formatPrice(subtotal + (delivery ?? 0)), bold: true),
                  const SizedBox(height: 14),
                  FilledButton(
                    onPressed: () async {
                      final auth = context.read<AuthState>();
                      if (!auth.isLoggedIn) {
                        final ok = await Navigator.of(context).push<bool>(
                          MaterialPageRoute(builder: (_) => const AuthScreen()),
                        );
                        if (ok != true || !context.mounted) return;
                      }
                      Navigator.of(context).push(MaterialPageRoute(builder: (_) => const CheckoutScreen()));
                    },
                    child: const Text('Proceed to checkout'),
                  ),
                ],
              ),
            ),
    );
  }

  Widget _row(String l, String v, {bool bold = false}) => Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(l, style: TextStyle(color: bold ? AppColors.text : AppColors.text2, fontWeight: bold ? FontWeight.w800 : FontWeight.w500, fontSize: bold ? 17 : 14)),
          Text(v, style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w600, fontSize: bold ? 17 : 14)),
        ],
      );
}

class _QtyStepper extends StatelessWidget {
  final int value, max;
  final ValueChanged<int> onChanged;
  const _QtyStepper({required this.value, required this.max, required this.onChanged});

  @override
  Widget build(BuildContext context) => Container(
        height: 34,
        decoration: BoxDecoration(borderRadius: BorderRadius.circular(10), border: Border.all(color: AppColors.line)),
        child: Row(children: [
          _btn(Icons.remove_rounded, value > 1 ? () => onChanged(value - 1) : null),
          SizedBox(width: 26, child: Text('$value', textAlign: TextAlign.center, style: const TextStyle(fontWeight: FontWeight.w700))),
          _btn(Icons.add_rounded, value < max ? () => onChanged(value + 1) : null),
        ]),
      );

  Widget _btn(IconData icon, VoidCallback? onTap) => InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10),
        child: SizedBox(width: 32, height: 34, child: Icon(icon, size: 16, color: onTap == null ? AppColors.text3 : AppColors.text)),
      );
}
