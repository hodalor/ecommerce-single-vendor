import 'package:flutter/material.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../widgets/common.dart';

class OrderDetailScreen extends StatefulWidget {
  final String orderId;
  final bool justPlaced;
  const OrderDetailScreen({super.key, required this.orderId, this.justPlaced = false});

  @override
  State<OrderDetailScreen> createState() => _OrderDetailScreenState();
}

class _OrderDetailScreenState extends State<OrderDetailScreen> {
  static const _flow = ['pending', 'confirmed', 'processing', 'shipped', 'delivered'];
  Order? _order;
  String? _error;
  bool _cancelling = false;
  bool _polling = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final o = await Api.instance.order(widget.orderId);
      if (!mounted) return;
      setState(() => _order = o);
      if (o.status == 'awaiting_payment' && o.paymentChannel == 'mtn_momo' && (o.paymentReference ?? '').isNotEmpty) {
        _pollMomo(o.paymentReference!);
      }
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    }
  }

  Future<void> _pollMomo(String reference) async {
    if (_polling) return;
    _polling = true;
    for (var i = 0; i < 45 && mounted; i++) {
      await Future<void>.delayed(const Duration(seconds: 2));
      try {
        final result = await Api.instance.verifyPayment(reference);
        if (result['paymentStatus'] == 'paid' || result['status'] == 'cancelled' || result['paymentFailed'] == true) {
          final o = await Api.instance.order(widget.orderId);
          if (mounted) setState(() => _order = o);
          break;
        }
      } catch (_) {
        // Keep polling; the customer may still approve the prompt.
      }
    }
    _polling = false;
  }

  Future<void> _cancel() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('Cancel this order?'),
        content: const Text('Items will be returned to stock and you won\'t be charged.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Keep order')),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Cancel order', style: TextStyle(color: AppColors.danger)),
          ),
        ],
      ),
    );
    if (ok != true) return;
    setState(() => _cancelling = true);
    try {
      final o = await Api.instance.cancelOrder(widget.orderId);
      setState(() => _order = o);
    } catch (e) {
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('$e')));
    } finally {
      if (mounted) setState(() => _cancelling = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final o = _order;
    return Scaffold(
      appBar: AppBar(title: Text(o?.orderNumber ?? 'Order')),
      body: _error != null
          ? EmptyState(icon: Icons.error_outline_rounded, title: _error!)
          : o == null
              ? const Center(child: CircularProgressIndicator())
              : ListView(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
                  children: [
                    if (widget.justPlaced) _successBanner(o),
                    _card(Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(children: [
                          Expanded(
                            child: Text('Placed ${formatDate(o.createdAt)}', style: const TextStyle(color: AppColors.text2)),
                          ),
                          Pill.status(o.status),
                        ]),
                        if (o.status != 'cancelled') ...[const SizedBox(height: 18), _tracker(o.status)],
                      ],
                    )),
                    const SizedBox(height: 12),
                    _card(Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Items', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 10),
                        for (final i in o.items)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 6),
                            child: Row(children: [
                              ClipRRect(
                                borderRadius: BorderRadius.circular(10),
                                child: SizedBox(width: 52, height: 52, child: NetImage(i.image)),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                  Text(i.name, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w600)),
                                  Text('${formatPrice(i.price)} × ${i.quantity}', style: const TextStyle(color: AppColors.text2, fontSize: 12.5)),
                                ]),
                              ),
                              Text(formatPrice(i.price * i.quantity), style: const TextStyle(fontWeight: FontWeight.w700)),
                            ]),
                          ),
                        const Divider(height: 24),
                        _row('Subtotal', formatPrice(o.subtotal)),
                        _row('Delivery', o.deliveryFee == 0 ? 'Free' : formatPrice(o.deliveryFee)),
                        _row('Total', formatPrice(o.total), bold: true),
                      ],
                    )),
                    const SizedBox(height: 12),
                    _card(Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Delivery', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 8),
                        Text(o.shippingAddress['fullName'] ?? '', style: const TextStyle(fontWeight: FontWeight.w700)),
                        Text(
                          [o.shippingAddress['street'], o.shippingAddress['city'], o.shippingAddress['region'], o.shippingAddress['phone']]
                              .where((e) => e != null && '$e'.isNotEmpty)
                              .join('\n'),
                          style: const TextStyle(color: AppColors.text2, height: 1.5),
                        ),
                        const Divider(height: 24),
                        _row('Payment', paymentLabels[o.paymentMethod] ?? o.paymentMethod),
                        Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                          const Text('Status', style: TextStyle(color: AppColors.text2)),
                          Pill.status(o.paymentStatus),
                        ]),
                        if (o.status == 'awaiting_payment' && o.paymentChannel == 'mtn_momo')
                          const Padding(
                            padding: EdgeInsets.only(top: 10),
                            child: Text(
                              'Approve the MTN MoMo prompt on your phone. This page updates when MTN confirms the payment.',
                              style: TextStyle(color: AppColors.text2, height: 1.4),
                            ),
                          ),
                      ],
                    )),
                    if (o.cancellable) ...[
                      const SizedBox(height: 16),
                      OutlinedButton(
                        onPressed: _cancelling ? null : _cancel,
                        style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger),
                        child: Text(_cancelling ? 'Cancelling…' : 'Cancel order'),
                      ),
                    ],
                  ],
                ),
    );
  }

  Widget _successBanner(Order o) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: const Color(0xFFE7F8EE),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: const Color(0xFFC5ECD5)),
        ),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Icon(Icons.check_circle_rounded, color: AppColors.success, size: 30),
          const SizedBox(width: 12),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('Order placed!', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 4),
              Text('We\'ll call ${o.shippingAddress['phone']} to confirm delivery.', style: const TextStyle(color: AppColors.text2)),
            ]),
          ),
        ]),
      );

  Widget _tracker(String status) {
    final step = _flow.indexOf(status);
    return Row(
      children: [
        for (var i = 0; i < _flow.length; i++) ...[
          Column(children: [
            CircleAvatar(
              radius: 14,
              backgroundColor: i <= step ? AppColors.brand : AppColors.line,
              child: i < step
                  ? const Icon(Icons.check_rounded, size: 16, color: Colors.white)
                  : Text('${i + 1}',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: i <= step ? Colors.white : AppColors.text2)),
            ),
            const SizedBox(height: 6),
            Text(statusLabels[_flow[i]]!.split(' ').first,
                style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w600, color: i <= step ? AppColors.text : AppColors.text3)),
          ]),
          if (i < _flow.length - 1)
            Expanded(
              child: Container(
                height: 3,
                margin: const EdgeInsets.only(bottom: 20),
                color: i < step ? AppColors.brand : AppColors.line,
              ),
            ),
        ],
      ],
    );
  }

  Widget _card(Widget child) => Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
          border: Border.all(color: AppColors.line),
        ),
        child: child,
      );

  Widget _row(String l, String v, {bool bold = false}) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 3),
        child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
          Text(l, style: TextStyle(color: bold ? AppColors.text : AppColors.text2, fontWeight: bold ? FontWeight.w800 : FontWeight.w500)),
          Text(v, style: TextStyle(fontWeight: bold ? FontWeight.w800 : FontWeight.w600, fontSize: bold ? 16 : 14)),
        ]),
      );
}
