import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/models.dart';
import '../services/api.dart';

class AuthState extends ChangeNotifier {
  User? user;
  bool ready = false;

  bool get isLoggedIn => user != null;

  Future<void> bootstrap() async {
    await Api.instance.loadToken();
    if (Api.instance.token != null) {
      try {
        user = await Api.instance.me();
      } catch (_) {
        await Api.instance.setToken(null);
      }
    }
    ready = true;
    notifyListeners();
  }

  Future<void> login(String email, String password) async {
    user = await Api.instance.login(email, password);
    notifyListeners();
  }

  Future<Map<String, dynamic>> startSignup(Map<String, dynamic> data) => Api.instance.startSignup(data);

  Future<Map<String, dynamic>> confirmSignup(Map<String, dynamic> data) => Api.instance.confirmSignup(data);

  Future<void> resendCode(Map<String, dynamic> data) => Api.instance.resendCode(data);

  Future<void> register(Map<String, dynamic> data) async {
    user = await Api.instance.register(data);
    notifyListeners();
  }

  Future<void> refresh() async {
    user = await Api.instance.me();
    notifyListeners();
  }

  Future<void> logout() async {
    await Api.instance.setToken(null);
    user = null;
    notifyListeners();
  }

  Future<bool> toggleWishlist(String productId) async {
    final wished = await Api.instance.toggleWishlist(productId);
    user = await Api.instance.me();
    notifyListeners();
    return wished;
  }
}

class SettingsState extends ChangeNotifier {
  StoreSettings settings = StoreSettings(siteName: 'EBK', tagline: 'Genuine tech, delivered');
  bool loaded = false;

  Future<void> load() async {
    try {
      settings = await Api.instance.settings();
    } catch (_) {}
    loaded = true;
    notifyListeners();
  }
}

class CartState extends ChangeNotifier {
  static const _key = 'ebk_cart_v2';
  final List<CartItem> items = [];

  int get count => items.fold(0, (s, i) => s + i.quantity);
  double get subtotal => items.fold(0, (s, i) => s + i.price * i.quantity);

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_key) ?? prefs.getString('ebk_cart');
    if (raw == null) return;
    try {
      items
        ..clear()
        ..addAll((jsonDecode(raw) as List).map((e) => CartItem.fromJson(e)));
      notifyListeners();
    } catch (_) {}
  }

  Future<void> _persist() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_key, jsonEncode(items.map((i) => i.toJson()).toList()));
  }

  void add(Product p, [int qty = 1]) {
    final entry = CartItem.fromProduct(p, qty);
    final existing = items.where((i) => i.id == entry.id).firstOrNull;
    if (existing != null) {
      existing.quantity = (existing.quantity + qty).clamp(1, entry.stock);
    } else {
      items.add(entry..quantity = qty.clamp(1, entry.stock));
    }
    notifyListeners();
    _persist();
  }

  void addCombo(Combo c, [int qty = 1]) {
    final entry = CartItem.fromCombo(c, qty);
    final existing = items.where((i) => i.id == entry.id).firstOrNull;
    if (existing != null) {
      existing.quantity = (existing.quantity + qty).clamp(1, entry.stock);
    } else {
      items.add(entry..quantity = qty.clamp(1, entry.stock));
    }
    notifyListeners();
    _persist();
  }

  void addPromoDeal(Map<String, dynamic> deal, [int qty = 1]) {
    final product = Map<String, dynamic>.from((deal['product'] as Map?) ?? {});
    final id = 'promo:${deal['_id']}';
    final stock = (product['stock'] as num?)?.toInt() ?? 99;
    final entry = CartItem(
      id: id,
      type: 'promo',
      refId: '${deal['_id']}',
      name: '${product['name'] ?? 'Promo item'}',
      price: (deal['promoPrice'] as num?)?.toDouble() ?? 0,
      compareAtPrice: (deal['originalPrice'] as num?)?.toDouble() ?? (product['price'] as num?)?.toDouble(),
      image: ((product['images'] as List?)?.isNotEmpty == true) ? '${product['images'][0]}' : null,
      brand: product['brand']?.toString(),
      slug: product['slug']?.toString(),
      stock: stock < 1 ? 1 : stock,
      quantity: qty.clamp(1, stock < 1 ? 1 : stock),
    );
    final existing = items.where((i) => i.id == id).firstOrNull;
    if (existing != null) {
      existing.quantity = (existing.quantity + qty).clamp(1, entry.stock);
    } else {
      items.add(entry);
    }
    notifyListeners();
    _persist();
  }

  void setQuantity(String id, int qty) {
    final item = items.firstWhere((i) => i.id == id);
    item.quantity = qty.clamp(1, item.stock);
    notifyListeners();
    _persist();
  }

  void remove(String id) {
    items.removeWhere((i) => i.id == id);
    notifyListeners();
    _persist();
  }

  void clear() {
    items.clear();
    notifyListeners();
    _persist();
  }
}
