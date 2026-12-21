import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../state/app_state.dart';
import '../widgets/common.dart';
import 'auth_screen.dart';
import 'checkout_screen.dart';
import 'shell.dart';

class CartScreen extends StatelessWidget {
  final bool standalone;
  const CartScreen({super.key, this.standalone = false});

  Future<bool> _confirmRemove(BuildContext context, CartItem item) async {
    final choice = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(color: AppColors.line, borderRadius: BorderRadius.circular(99)),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                item.name,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
              ),
              const SizedBox(height: 6),
              const Text(
                'Remove this item from your cart?',
                style: TextStyle(color: AppColors.text2, fontSize: 13.5),
              ),
              const SizedBox(height: 18),
              if (item.type == 'product')
                FilledButton.icon(
                  onPressed: () => Navigator.pop(ctx, 'wishlist'),
                  style: FilledButton.styleFrom(backgroundColor: AppColors.brand, minimumSize: const Size.fromHeight(48)),
                  icon: const Icon(Icons.favorite_border_rounded),
                  label: const Text('Save to wishlist'),
                ),
              if (item.type == 'product') const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () => Navigator.pop(ctx, 'remove'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.danger,
                  side: const BorderSide(color: AppColors.danger),
                  minimumSize: const Size.fromHeight(48),
                ),
                icon: const Icon(Icons.delete_outline_rounded),
                label: const Text('Remove'),
              ),
              const SizedBox(height: 8),
              TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
            ],
          ),
        ),
      ),
    );

    if (choice == null || !context.mounted) return false;

    if (choice == 'wishlist') {
      final auth = context.read<AuthState>();
      if (!auth.isLoggedIn) {
        final ok = await Navigator.of(context).push<bool>(
          MaterialPageRoute(builder: (_) => const AuthScreen()),
        );
        if (ok != true || !context.mounted) return false;
      }
      try {
        await context.read<AuthState>().toggleWishlist(item.id);
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Saved to wishlist')),
          );
        }
      } catch (e) {
        if (context.mounted) {
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
        }
        return false;
      }
      return true;
    }

    return choice == 'remove';
  }

  @override
  Widget build(BuildContext context) {
    final cart = context.watch<CartState>();
    final subtotal = cart.subtotal;

    return Scaffold(
      appBar: AppBar(title: Text('My cart${cart.count > 0 ? ' (${cart.count})' : ''}')),
      body: cart.items.isEmpty
          ? EmptyState(
              icon: Icons.shopping_cart_outlined,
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
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
              children: [
                for (final item in cart.items)
                  Dismissible(
                    key: ValueKey(item.id),
                    direction: DismissDirection.endToStart,
                    confirmDismiss: (_) => _confirmRemove(context, item),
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
                                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15, color: AppColors.success)),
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
                  _row('Delivery', 'At checkout'),
                  const Divider(height: 24),
                  _row('Total', formatPrice(subtotal), bold: true),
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
