import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

import '../core/config.dart';
import '../models/models.dart';

class ApiException implements Exception {
  final String message;
  final int? status;
  ApiException(this.message, [this.status]);
  @override
  String toString() => message;
}

class NeedsVerification implements Exception {
  final String channel;
  final String target;
  NeedsVerification({required this.channel, required this.target});
}

class Api {
  Api._();
  static final instance = Api._();
  static const _tokenKey = 'ebk_token';

  String? _token;
  String? get token => _token;

  Future<void> loadToken() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString(_tokenKey);
  }

  Future<void> setToken(String? t) async {
    _token = t;
    final prefs = await SharedPreferences.getInstance();
    t == null ? await prefs.remove(_tokenKey) : await prefs.setString(_tokenKey, t);
  }

  Future<Map<String, dynamic>> _request(String method, String path,
      {Map<String, dynamic>? body, Map<String, dynamic>? query}) async {
    final params = query?.map((k, v) => MapEntry(k, '$v'))?..removeWhere((_, v) => v.isEmpty || v == 'null');
    final uri = Uri.parse('${AppConfig.apiBase}$path').replace(queryParameters: params?.isEmpty ?? true ? null : params);
    final headers = {
      'Content-Type': 'application/json',
      if (_token != null) 'Authorization': 'Bearer $_token',
    };

    http.Response res;
    try {
      final req = http.Request(method, uri)..headers.addAll(headers);
      if (body != null) req.body = jsonEncode(body);
      res = await http.Response.fromStream(await req.send().timeout(const Duration(seconds: 20)));
    } catch (_) {
      throw ApiException('Unable to reach EBK. Check your connection and try again.');
    }

    final data = res.body.isEmpty ? <String, dynamic>{} : jsonDecode(res.body) as Map<String, dynamic>;
    if (res.statusCode >= 400) throw ApiException(data['message'] ?? 'Something went wrong', res.statusCode);
    return data;
  }

  Future<StoreSettings> settings() async {
    final d = await _request('GET', '/settings');
    return StoreSettings.fromJson(d['settings'] as Map<String, dynamic>);
  }

  Future<List<Combo>> liveCombos() async {
    final d = await _request('GET', '/promotions');
    final promos = d['promotions'] as List? ?? [];
    return [
      for (final p in promos)
        if (p['phase'] == 'live' || p['phase'] == null)
          for (final c in (p['combos'] as List? ?? [])) Combo.fromJson(c as Map<String, dynamic>),
    ];
  }

  Future<Map<String, dynamic>?> headerPromotion() async {
    final d = await _request('GET', '/promotions/header');
    final promo = d['promotion'];
    return promo is Map<String, dynamic> ? promo : null;
  }

  Future<List<Map<String, dynamic>>> promotions() async {
    final d = await _request('GET', '/promotions');
    return ((d['promotions'] as List?) ?? []).cast<Map<String, dynamic>>();
  }

  // Catalog
  Future<List<Category>> categories() async {
    final d = await _request('GET', '/categories');
    return (d['categories'] as List).map((c) => Category.fromJson(c)).toList();
  }

  Future<({List<Product> products, int total, int pages})> products({
    String? q,
    String? category,
    String? brand,
    String? sort,
    bool? featured,
    bool? flash,
    int page = 1,
    int limit = 20,
  }) async {
    final d = await _request('GET', '/products', query: {
      'q': q,
      'category': category,
      'brand': brand,
      'sort': sort,
      'featured': featured,
      'flash': flash,
      'page': page,
      'limit': limit,
    });
    return (
      products: (d['products'] as List).map((p) => Product.fromJson(p)).toList(),
      total: d['total'] as int,
      pages: d['pages'] as int,
    );
  }

  Future<({Product product, List<Product> related, bool reviewsEnabled})> product(String slug) async {
    final d = await _request('GET', '/products/$slug');
    return (
      product: Product.fromJson(d['product'] as Map<String, dynamic>),
      related: (d['related'] as List).map((p) => Product.fromJson(p as Map<String, dynamic>)).toList(),
      reviewsEnabled: d['reviewsEnabled'] == true,
    );
  }

  Future<List<Map<String, dynamic>>> shops() async {
    final d = await _request('GET', '/shops');
    return ((d['shops'] as List?) ?? []).map((s) => Map<String, dynamic>.from(s as Map)).toList();
  }

  Future<List<Map<String, dynamic>>> reviews(String productId) async {
    final d = await _request('GET', '/products/$productId/reviews');
    return ((d['reviews'] as List?) ?? []).map((r) => Map<String, dynamic>.from(r as Map)).toList();
  }

  Future<void> postReview(String productId, {required int rating, required String comment}) =>
      _request('POST', '/products/$productId/reviews', body: {'rating': rating, 'comment': comment});

  // Auth
  Future<User> login(String email, String password) async {
    final d = await _request('POST', '/auth/login', body: {'email': email, 'password': password});
    await setToken(d['token']);
    return User.fromJson(d['user']);
  }

  Future<Map<String, dynamic>> startSignup(Map<String, dynamic> body) =>
      _request('POST', '/auth/register/start', body: body);

  Future<Map<String, dynamic>> confirmSignup(Map<String, dynamic> body) =>
      _request('POST', '/auth/register/confirm', body: body);

  Future<void> resendCode(Map<String, dynamic> body) => _request('POST', '/auth/resend', body: body);

  Future<User> register(Map<String, dynamic> body) async {
    final d = await _request('POST', '/auth/register', body: body);
    await setToken(d['token']);
    return User.fromJson(d['user']);
  }

  Future<void> deleteAccount({required String password, String remark = ''}) =>
      _request('DELETE', '/auth/me', body: {'password': password, if (remark.trim().isNotEmpty) 'remark': remark.trim()});

  Future<User> me() async => User.fromJson((await _request('GET', '/auth/me'))['user']);

  Future<bool> toggleWishlist(String productId) async {
    final d = await _request('POST', '/auth/wishlist/$productId');
    return d['wished'] == true;
  }

  Future<User> saveProfile(Map<String, dynamic> body) async =>
      User.fromJson((await _request('PATCH', '/auth/me', body: body))['user']);

  Future<void> saveAddresses(List<Map<String, dynamic>> addresses) =>
      _request('PATCH', '/auth/me', body: {'addresses': addresses});

  // Orders
  Future<Map<String, dynamic>> quote(List<CartItem> items, {String? city, String? region}) => _request('POST', '/orders/quote', body: {
        'items': items.map((i) => i.toOrderLine()).toList(),
        if (city != null && city.trim().isNotEmpty) 'city': city.trim(),
        if (region != null && region.trim().isNotEmpty) 'region': region.trim(),
      });

  Future<({Order order, String? authorizationUrl, String? reference, String? channel, bool awaitingApproval})> placeOrder({
    required List<CartItem> items,
    required Map<String, dynamic> address,
    required String paymentMethod,
    String? notes,
    String? momoPhone,
  }) async {
    final d = await _request('POST', '/orders', body: {
      'items': items.map((i) => i.toOrderLine()).toList(),
      'shippingAddress': address,
      'paymentMethod': paymentMethod,
      'notes': notes,
      'channel': 'mobile',
      if (momoPhone != null && momoPhone.trim().isNotEmpty) 'momoPhone': momoPhone.trim(),
    });
    final payment = d['payment'] as Map<String, dynamic>?;
    return (
      order: Order.fromJson(d['order']),
      authorizationUrl: payment?['authorizationUrl'] as String?,
      reference: payment?['reference'] as String?,
      channel: payment?['channel'] as String?,
      awaitingApproval: payment?['awaitingApproval'] == true,
    );
  }

  Future<String?> resumePayment(String orderId) async {
    final d = await _request('POST', '/orders/$orderId/pay', body: {});
    return d['payment']?['authorizationUrl'] as String?;
  }

  Future<Map<String, dynamic>> verifyPayment(String reference) =>
      _request('GET', '/payments/verify/$reference');

  Future<List<Order>> myOrders() async {
    final d = await _request('GET', '/orders/mine', query: {'limit': 50});
    return (d['orders'] as List).map((o) => Order.fromJson(o)).toList();
  }

  Future<Order> order(String id) async => Order.fromJson((await _request('GET', '/orders/$id'))['order']);

  Future<Order> cancelOrder(String id) async =>
      Order.fromJson((await _request('POST', '/orders/$id/cancel', body: {}))['order']);

  Future<String> supportSession() async {
    final prefs = await SharedPreferences.getInstance();
    var id = prefs.getString('ebk_support_session');
    if (id == null || id.isEmpty) {
      id = '${DateTime.now().microsecondsSinceEpoch}';
      await prefs.setString('ebk_support_session', id);
    }
    return id;
  }

  Future<Map<String, dynamic>> startChat({required String body, String? name, String? phone}) async {
    final sessionId = await supportSession();
    return _request('POST', '/support/chats', body: {
      'body': body,
      'sessionId': sessionId,
      if (name != null && name.trim().isNotEmpty) 'name': name.trim(),
      if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
    });
  }

  Future<Map<String, dynamic>> replySupport(String id, {required String body, String? name}) async {
    final sessionId = await supportSession();
    return _request('POST', '/support/threads/$id/messages', body: {
      'body': body,
      'sessionId': sessionId,
      if (name != null && name.trim().isNotEmpty) 'name': name.trim(),
    });
  }

  Future<Map<String, dynamic>> supportThread(String id) async {
    final sessionId = await supportSession();
    return _request('GET', '/support/threads/$id', query: {'sessionId': sessionId, 'mark': 'customer'});
  }

  Future<Map<String, dynamic>> createTicket({
    required String subject,
    required String body,
    String? name,
    String? phone,
  }) async {
    final sessionId = await supportSession();
    return _request('POST', '/support/tickets', body: {
      'subject': subject,
      'body': body,
      'sessionId': sessionId,
      if (name != null && name.trim().isNotEmpty) 'name': name.trim(),
      if (phone != null && phone.trim().isNotEmpty) 'phone': phone.trim(),
    });
  }

  Future<List<Map<String, dynamic>>> myTickets() async {
    final sessionId = await supportSession();
    final d = await _request('GET', '/support/threads', query: {'kind': 'ticket', 'sessionId': sessionId});
    return ((d['threads'] as List?) ?? []).map((t) => Map<String, dynamic>.from(t as Map)).toList();
  }
}
