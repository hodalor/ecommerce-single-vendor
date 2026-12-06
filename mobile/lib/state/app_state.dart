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
}

class CartState extends ChangeNotifier {
  static const _key = 'ebk_cart';
  final List<CartItem> items = [];

  static int _max(Product p) => p.stock < 1 ? 1 : p.stock;

  int get count => items.fold(0, (s, i) => s + i.quantity);
  double get subtotal => items.fold(0, (s, i) => s + i.product.price * i.quantity);

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    final raw = prefs.getString(_key);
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
    final existing = items.where((i) => i.product.id == p.id).firstOrNull;
    if (existing != null) {
      existing.quantity = (existing.quantity + qty).clamp(1, _max(p));
    } else {
      items.add(CartItem(p, qty.clamp(1, _max(p))));
    }
    notifyListeners();
    _persist();
  }

  void setQuantity(String id, int qty) {
    final item = items.firstWhere((i) => i.product.id == id);
    item.quantity = qty.clamp(1, _max(item.product));
    notifyListeners();
    _persist();
  }

  void remove(String id) {
    items.removeWhere((i) => i.product.id == id);
    notifyListeners();
    _persist();
  }

  void clear() {
    items.clear();
    notifyListeners();
    _persist();
  }
}
