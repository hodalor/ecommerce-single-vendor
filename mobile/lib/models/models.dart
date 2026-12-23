double _num(dynamic v) => v == null ? 0 : (v as num).toDouble();

class Category {
  final String id, name, slug;
  final String? image, icon, parentId;
  final int productCount;

  Category({required this.id, required this.name, required this.slug, this.image, this.icon, this.parentId, this.productCount = 0});

  factory Category.fromJson(Map<String, dynamic> j) {
    final parent = j['parent'];
    return Category(
      id: j['_id'],
      name: j['name'],
      slug: j['slug'] ?? '',
      image: j['image'],
      icon: j['icon'],
      parentId: parent is Map ? '${parent['_id']}' : (parent == null ? null : '$parent'),
      productCount: j['productCount'] ?? 0,
    );
  }
}

List<Category> topCategories(List<Category> categories) {
  final ids = categories.map((c) => c.id).toSet();
  return categories.where((c) => c.parentId == null || c.parentId!.isEmpty || !ids.contains(c.parentId)).toList();
}

List<Category> childCategories(List<Category> categories, String parentId) =>
    categories.where((c) => c.parentId == parentId).toList();

class Product {
  final String id, name, slug, description;
  final String? brand, categoryName, categorySlug, warranty, condition;
  final List<String> images, highlights;
  final List<MapEntry<String, String>> specs;
  final double price, rating;
  final double? compareAtPrice;
  final int stock, lowStockThreshold, reviewCount, soldCount, discountPercent;
  final bool isFlashDeal;
  final bool returnsEnabled;
  final int returnDays;

  Product({
    required this.id,
    required this.name,
    required this.slug,
    required this.description,
    required this.price,
    this.brand,
    this.categoryName,
    this.categorySlug,
    this.warranty,
    this.condition,
    this.images = const [],
    this.highlights = const [],
    this.specs = const [],
    this.compareAtPrice,
    this.rating = 0,
    this.stock = 0,
    this.lowStockThreshold = 5,
    this.reviewCount = 0,
    this.soldCount = 0,
    this.discountPercent = 0,
    this.isFlashDeal = false,
    this.returnsEnabled = false,
    this.returnDays = 0,
  });

  String? get image => images.isNotEmpty ? images.first : null;
  bool get inStock => stock > 0;
  bool get lowStock => inStock && stock <= lowStockThreshold;

  factory Product.fromJson(Map<String, dynamic> j) {
    final cat = j['category'];
    return Product(
      id: j['_id'],
      name: j['name'],
      slug: j['slug'] ?? '',
      description: j['description'] ?? '',
      brand: j['brand'],
      categoryName: cat is Map ? cat['name'] : null,
      categorySlug: cat is Map ? cat['slug'] : null,
      warranty: j['warranty'],
      condition: j['condition'],
      images: List<String>.from(j['images'] ?? []),
      highlights: List<String>.from(j['highlights'] ?? []),
      specs: ((j['specs'] ?? []) as List).map((s) => MapEntry<String, String>(s['key'] ?? '', s['value'] ?? '')).toList(),
      price: _num(j['price']),
      compareAtPrice: j['compareAtPrice'] == null ? null : _num(j['compareAtPrice']),
      rating: _num(j['rating']),
      stock: j['stock'] ?? 0,
      lowStockThreshold: j['lowStockThreshold'] ?? 5,
      reviewCount: j['reviewCount'] ?? 0,
      soldCount: j['soldCount'] ?? 0,
      discountPercent: j['discountPercent'] ?? 0,
      isFlashDeal: j['isFlashDeal'] ?? false,
      returnsEnabled: j['returns'] is Map && j['returns']['enabled'] == true,
      returnDays: j['returns'] is Map ? (_num(j['returns']['days'])).round() : 0,
    );
  }
}

class Combo {
  final String id, name;
  final String? image, description;
  final double price, regularPrice, savings;
  final int maxQuantity;
  final List<Map<String, dynamic>> items;

  Combo({
    required this.id,
    required this.name,
    required this.price,
    this.image,
    this.description,
    this.regularPrice = 0,
    this.savings = 0,
    this.maxQuantity = 1,
    this.items = const [],
  });

  factory Combo.fromJson(Map<String, dynamic> j) => Combo(
        id: j['_id'],
        name: j['name'],
        image: j['image'],
        description: j['description'],
        price: _num(j['price']),
        regularPrice: _num(j['regularPrice']),
        savings: _num(j['savings']),
        maxQuantity: j['maxQuantity'] ?? 1,
        items: List<Map<String, dynamic>>.from(j['items'] ?? []),
      );
}

class CartItem {
  final String id;
  final String type; // product | combo
  final String name;
  final double price;
  final double? compareAtPrice;
  final String? image, brand, slug, refId;
  final int stock;
  final List<Map<String, dynamic>> components;
  int quantity;

  CartItem({
    required this.id,
    required this.type,
    required this.name,
    required this.price,
    required this.stock,
    required this.quantity,
    this.compareAtPrice,
    this.image,
    this.brand,
    this.slug,
    this.refId,
    this.components = const [],
  });

  factory CartItem.fromProduct(Product p, int quantity) => CartItem(
        id: p.id,
        type: 'product',
        name: p.name,
        price: p.price,
        compareAtPrice: p.compareAtPrice,
        image: p.image,
        brand: p.brand,
        slug: p.slug,
        stock: p.stock < 1 ? 1 : p.stock,
        quantity: quantity,
      );

  factory CartItem.fromCombo(Combo c, int quantity) => CartItem(
        id: 'combo:${c.id}',
        type: 'combo',
        refId: c.id,
        name: c.name,
        price: c.price,
        compareAtPrice: c.regularPrice > c.price ? c.regularPrice : null,
        image: c.image,
        brand: 'Combo deal',
        stock: c.maxQuantity < 1 ? 1 : c.maxQuantity,
        quantity: quantity,
        components: c.items
            .map((i) => {
                  'name': (i['product'] is Map ? i['product']['name'] : null) ?? 'Item',
                  'quantity': i['quantity'] ?? 1,
                })
            .toList(),
      );

  Map<String, dynamic> toOrderLine() {
    if (type == 'combo') return {'combo': refId, 'quantity': quantity};
    if (type == 'promo') return {'promoProduct': refId, 'quantity': quantity};
    return {'product': id, 'quantity': quantity};
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type,
        'refId': refId,
        'name': name,
        'price': price,
        'compareAtPrice': compareAtPrice,
        'image': image,
        'brand': brand,
        'slug': slug,
        'stock': stock,
        'components': components,
        'quantity': quantity,
        // legacy product-shaped fields so older carts still load
        '_id': id,
        'images': image == null ? [] : [image],
        'description': '',
      };

  factory CartItem.fromJson(Map<String, dynamic> j) {
    if (j['type'] == 'combo' || (j['id'] is String && (j['id'] as String).startsWith('combo:'))) {
      return CartItem(
        id: j['id'] ?? 'combo:${j['refId']}',
        type: 'combo',
        refId: j['refId'] ?? (j['id'] as String?)?.replaceFirst('combo:', ''),
        name: j['name'] ?? '',
        price: _num(j['price']),
        compareAtPrice: j['compareAtPrice'] == null ? null : _num(j['compareAtPrice']),
        image: j['image'] ?? ((j['images'] as List?)?.isNotEmpty == true ? j['images'][0] : null),
        brand: j['brand'] ?? 'Combo deal',
        stock: j['stock'] ?? 1,
        quantity: j['quantity'] ?? 1,
        components: List<Map<String, dynamic>>.from(j['components'] ?? []),
      );
    }
    if (j['type'] == 'promo' || (j['id'] is String && (j['id'] as String).startsWith('promo:'))) {
      return CartItem(
        id: j['id'] ?? 'promo:${j['refId']}',
        type: 'promo',
        refId: j['refId'] ?? (j['id'] as String?)?.replaceFirst('promo:', ''),
        name: j['name'] ?? '',
        price: _num(j['price']),
        compareAtPrice: j['compareAtPrice'] == null ? null : _num(j['compareAtPrice']),
        image: j['image'] ?? ((j['images'] as List?)?.isNotEmpty == true ? j['images'][0] : null),
        brand: j['brand'],
        slug: j['slug'],
        stock: j['stock'] ?? 1,
        quantity: j['quantity'] ?? 1,
      );
    }
    // Legacy product carts + current product shape.
    if (j['type'] == 'product' || j.containsKey('slug')) {
      return CartItem(
        id: j['id'] ?? j['_id'],
        type: 'product',
        name: j['name'] ?? '',
        price: _num(j['price']),
        compareAtPrice: j['compareAtPrice'] == null ? null : _num(j['compareAtPrice']),
        image: j['image'] ?? ((j['images'] as List?)?.isNotEmpty == true ? j['images'][0] : null),
        brand: j['brand'],
        slug: j['slug'],
        stock: j['stock'] ?? 1,
        quantity: j['quantity'] ?? 1,
      );
    }
    final p = Product.fromJson(j);
    return CartItem.fromProduct(p, j['quantity'] ?? 1);
  }
}

class HeroBanner {
  final String image;
  final String imageMobile;
  final String? title, subtitle, ctaLabel, link;
  HeroBanner({required this.image, this.imageMobile = '', this.title, this.subtitle, this.ctaLabel, this.link});
  String get phoneImage => imageMobile.isNotEmpty ? imageMobile : image;
  factory HeroBanner.fromJson(Map<String, dynamic> j) => HeroBanner(
        image: '${j['image'] ?? ''}',
        imageMobile: '${j['imageMobile'] ?? ''}',
        title: j['title']?.toString(),
        subtitle: j['subtitle']?.toString(),
        ctaLabel: j['ctaLabel']?.toString(),
        link: j['link']?.toString(),
      );
}

class FlashDealSettings {
  final bool enabled, showCountdown;
  final String title, subtitle, mode;
  final DateTime? startsAt, endsAt;
  FlashDealSettings({
    this.enabled = true,
    this.showCountdown = true,
    this.title = 'Flash deals',
    this.subtitle = 'Limited stock at these prices',
    this.mode = 'end_of_day',
    this.startsAt,
    this.endsAt,
  });
  factory FlashDealSettings.fromJson(Map<String, dynamic>? j) {
    final m = j ?? const {};
    return FlashDealSettings(
      enabled: m['enabled'] != false,
      showCountdown: m['showCountdown'] != false,
      title: '${m['title'] ?? 'Flash deals'}',
      subtitle: '${m['subtitle'] ?? 'Limited stock at these prices'}',
      mode: '${m['mode'] ?? 'end_of_day'}',
      startsAt: m['startsAt'] != null ? DateTime.tryParse('${m['startsAt']}') : null,
      endsAt: m['endsAt'] != null ? DateTime.tryParse('${m['endsAt']}') : null,
    );
  }

  ({String label, Duration left, bool show}) countdown([DateTime? now]) {
    final n = now ?? DateTime.now();
    final manual = mode == 'fixed' || startsAt != null || endsAt != null;
    DateTime? target;
    var label = 'Ends in';
    var ended = false;
    if (manual) {
      if (startsAt != null && n.isBefore(startsAt!)) {
        target = startsAt;
        label = 'Starts in';
      } else if (endsAt != null && n.isBefore(endsAt!)) {
        target = endsAt;
        label = 'Ends in';
      } else if (endsAt != null && !n.isBefore(endsAt!)) {
        ended = true;
        target = endsAt;
        label = 'Ended';
      }
    }
    target ??= DateTime(n.year, n.month, n.day, 23, 59, 59);
    final left = target.difference(n);
    final safe = left.isNegative ? Duration.zero : left;
    return (label: label, left: safe, show: showCountdown && !ended);
  }
}

class StoreSettings {
  final String siteName, tagline;
  final String? logoUrl;
  final double deliveryFee, freeDeliveryThreshold;
  final List<Map<String, String>> announcements;
  final List<Map<String, String>> paymentMethods;
  final String? momoChannel;
  final Map<String, dynamic> footer;
  final bool maintenanceMode;
  final String? maintenanceMessage;
  final List<HeroBanner> banners;
  final double heroHeightPx;
  final int heroIntervalMs;
  final FlashDealSettings flashDeal;
  final double cardImageHeightPx;
  final double cardTitleSizePx;
  final List<Map<String, String>> deliveryZones;
  final List<Map<String, dynamic>> locations;
  final List<Map<String, String>> brands;
  final bool reviewsEnabled;
  final List<Map<String, String>> homePerks;
  final List<Map<String, String>> homePromos;

  StoreSettings({
    required this.siteName,
    required this.tagline,
    this.logoUrl,
    this.deliveryFee = 30,
    this.freeDeliveryThreshold = 1500,
    this.announcements = const [],
    this.paymentMethods = const [],
    this.momoChannel,
    this.footer = const {},
    this.maintenanceMode = false,
    this.maintenanceMessage,
    this.banners = const [],
    this.heroHeightPx = 196,
    this.heroIntervalMs = 5000,
    FlashDealSettings? flashDeal,
    this.cardImageHeightPx = 148,
    this.cardTitleSizePx = 12.5,
    this.deliveryZones = const [],
    this.locations = const [],
    this.brands = const [],
    this.reviewsEnabled = false,
    this.homePerks = const [],
    this.homePromos = const [],
  }) : flashDeal = flashDeal ?? FlashDealSettings();

  factory StoreSettings.fromJson(Map<String, dynamic> j) {
    final branding = Map<String, dynamic>.from(j['branding'] ?? {});
    final content = Map<String, dynamic>.from(j['content'] ?? {});
    final store = Map<String, dynamic>.from(j['store'] ?? {});
    final apps = Map<String, dynamic>.from(j['apps'] ?? {});
    final payments = Map<String, dynamic>.from(j['payments'] ?? {});
    final carousel = Map<String, dynamic>.from(content['heroCarousel'] ?? {});
    final catalog = Map<String, dynamic>.from(store['catalog'] ?? {});
    return StoreSettings(
      siteName: branding['siteName'] ?? 'EBK',
      tagline: branding['tagline'] ?? 'Genuine tech, delivered',
      logoUrl: branding['logoUrl'],
      deliveryFee: _num(store['deliveryFee'] ?? 30),
      freeDeliveryThreshold: _num(store['freeDeliveryThreshold'] ?? 1500),
      announcements: ((content['announcements'] ?? []) as List)
          .map((a) => {'icon': '${a['icon'] ?? 'truck'}', 'text': '${a['text'] ?? ''}'})
          .where((a) => a['text']!.isNotEmpty)
          .toList(),
      momoChannel: payments['momoChannel']?.toString(),
      paymentMethods: ((payments['methods'] ?? []) as List)
          .map((m) => {
                'key': '${m['key']}',
                'label': '${m['label']}',
                'description': '${m['description'] ?? ''}',
              })
          .toList(),
      footer: Map<String, dynamic>.from(content['footer'] ?? {}),
      maintenanceMode: apps['maintenanceMode'] == true,
      maintenanceMessage: apps['maintenanceMessage'],
      banners: ((carousel['banners'] ?? []) as List)
          .map((b) => HeroBanner.fromJson(Map<String, dynamic>.from(b as Map)))
          .where((b) => b.image.isNotEmpty)
          .toList(),
      heroHeightPx: _num(carousel['heightPx'] ?? 196).clamp(160, 420),
      heroIntervalMs: (_num(carousel['intervalMs'] ?? 5000)).round().clamp(2000, 20000),
      flashDeal: FlashDealSettings.fromJson(store['flashDeal'] is Map ? Map<String, dynamic>.from(store['flashDeal']) : null),
      cardImageHeightPx: _num(catalog['cardImageHeightPx'] ?? 148).clamp(100, 260),
      cardTitleSizePx: _num(catalog['cardTitleSizePx'] ?? 12.5).clamp(10, 16),
      deliveryZones: ((store['deliveryZones'] ?? []) as List)
          .map((z) => {'region': '${z['region'] ?? ''}', 'city': '${z['city'] ?? ''}', 'mode': '${z['mode'] ?? 'paid'}'})
          .where((z) => z['city']!.isNotEmpty)
          .toList(),
      locations: ((store['locations'] ?? []) as List)
          .map((r) => {
                'region': '${r['region'] ?? ''}',
                'towns': ((r['towns'] ?? []) as List).map((t) => '$t').toList(),
              })
          .where((r) => (r['region'] as String).isNotEmpty)
          .toList(),
      brands: ((content['brands'] ?? []) as List)
          .map((b) => {'name': '${b['name'] ?? ''}', 'logo': '${b['logo'] ?? ''}'})
          .where((b) => b['name']!.isNotEmpty)
          .toList(),
      reviewsEnabled: store['reviewsEnabled'] == true,
      homePerks: ((content['homePerks'] ?? []) as List)
          .map((p) => {
                'icon': '${p['icon'] ?? 'truck'}',
                'title': '${p['title'] ?? ''}',
                'text': '${p['text'] ?? ''}',
              })
          .where((p) => p['title']!.isNotEmpty)
          .toList(),
      homePromos: ((content['homePromos'] ?? []) as List)
          .where((p) => p is Map && p['enabled'] != false && '${p['title'] ?? ''}'.trim().isNotEmpty)
          .map((p) => {
                'eyebrow': '${p['eyebrow'] ?? ''}',
                'title': '${p['title'] ?? ''}',
                'cta': '${p['cta'] ?? 'Explore'}',
                'link': '${p['link'] ?? '/shop'}',
                'tone': p['tone'] == 'light' ? 'light' : 'blue',
              })
          .toList(),
    );
  }

  double deliveryFeeFor(double subtotal) =>
      subtotal <= 0 || (freeDeliveryThreshold > 0 && subtotal >= freeDeliveryThreshold) ? 0 : deliveryFee;
}

class User {
  final String id, name, email;
  final String? phone;
  final List<Map<String, dynamic>> addresses;
  final List<String> wishlist;

  User({
    required this.id,
    required this.name,
    required this.email,
    this.phone,
    this.addresses = const [],
    this.wishlist = const [],
  });

  factory User.fromJson(Map<String, dynamic> j) => User(
        id: j['_id'],
        name: j['name'],
        email: '${j['email'] ?? ''}',
        phone: j['phone'],
        addresses: List<Map<String, dynamic>>.from(j['addresses'] ?? []),
        wishlist: ((j['wishlist'] as List?) ?? []).map((e) => e is Map ? '${e['_id']}' : '$e').toList(),
      );

  bool wishes(String productId) => wishlist.contains(productId);
}

class OrderItem {
  final String productId, name;
  final String? image;
  final double price;
  final int quantity;
  OrderItem({required this.productId, required this.name, this.image, required this.price, required this.quantity});

  factory OrderItem.fromJson(Map<String, dynamic> j) => OrderItem(
        productId: j['product'] is Map ? j['product']['_id'] : j['product'],
        name: j['name'] ?? '',
        image: j['image'],
        price: _num(j['price']),
        quantity: j['quantity'] ?? 1,
      );
}

class Order {
  final String id, orderNumber, status, paymentMethod, paymentStatus;
  final String? paymentReference;
  final String? paymentChannel;
  final List<OrderItem> items;
  final Map<String, dynamic> shippingAddress;
  final double subtotal, deliveryFee, total;
  final DateTime createdAt;

  Order({
    required this.id,
    required this.orderNumber,
    required this.status,
    required this.paymentMethod,
    required this.paymentStatus,
    this.paymentReference,
    this.paymentChannel,
    required this.items,
    required this.shippingAddress,
    required this.subtotal,
    required this.deliveryFee,
    required this.total,
    required this.createdAt,
  });

  int get itemCount => items.fold(0, (s, i) => s + i.quantity);
  bool get cancellable => status == 'pending' || status == 'confirmed';

  factory Order.fromJson(Map<String, dynamic> j) => Order(
        id: j['_id'],
        orderNumber: j['orderNumber'] ?? '',
        status: j['status'] ?? 'pending',
        paymentMethod: j['paymentMethod'] ?? 'cash_on_delivery',
        paymentStatus: j['paymentStatus'] ?? 'unpaid',
        paymentReference: j['payment'] is Map ? j['payment']['reference']?.toString() : null,
        paymentChannel: j['payment'] is Map ? j['payment']['channel']?.toString() : null,
        items: ((j['items'] ?? []) as List).map((i) => OrderItem.fromJson(i)).toList(),
        shippingAddress: Map<String, dynamic>.from(j['shippingAddress'] ?? {}),
        subtotal: _num(j['subtotal']),
        deliveryFee: _num(j['deliveryFee']),
        total: _num(j['total']),
        createdAt: DateTime.parse(j['createdAt']),
      );
}
