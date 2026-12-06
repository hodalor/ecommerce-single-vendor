double _num(dynamic v) => v == null ? 0 : (v as num).toDouble();

class Category {
  final String id, name, slug;
  final String? image, icon;
  final int productCount;

  Category({required this.id, required this.name, required this.slug, this.image, this.icon, this.productCount = 0});

  factory Category.fromJson(Map<String, dynamic> j) => Category(
        id: j['_id'],
        name: j['name'],
        slug: j['slug'] ?? '',
        image: j['image'],
        icon: j['icon'],
        productCount: j['productCount'] ?? 0,
      );
}

class Product {
  final String id, name, slug, description;
  final String? brand, categoryName, categorySlug, warranty, condition;
  final List<String> images, highlights;
  final List<MapEntry<String, String>> specs;
  final double price, rating;
  final double? compareAtPrice;
  final int stock, lowStockThreshold, reviewCount, soldCount, discountPercent;
  final bool isFlashDeal;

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
    );
  }
}

class CartItem {
  final Product product;
  int quantity;
  CartItem(this.product, this.quantity);

  Map<String, dynamic> toJson() => {
        '_id': product.id,
        'name': product.name,
        'slug': product.slug,
        'price': product.price,
        'compareAtPrice': product.compareAtPrice,
        'images': product.images,
        'brand': product.brand,
        'stock': product.stock,
        'description': '',
        'quantity': quantity,
      };

  factory CartItem.fromJson(Map<String, dynamic> j) => CartItem(Product.fromJson(j), j['quantity'] ?? 1);
}

class User {
  final String id, name, email;
  final String? phone;
  final List<Map<String, dynamic>> addresses;

  User({required this.id, required this.name, required this.email, this.phone, this.addresses = const []});

  factory User.fromJson(Map<String, dynamic> j) => User(
        id: j['_id'],
        name: j['name'],
        email: j['email'],
        phone: j['phone'],
        addresses: List<Map<String, dynamic>>.from(j['addresses'] ?? []),
      );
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
        items: ((j['items'] ?? []) as List).map((i) => OrderItem.fromJson(i)).toList(),
        shippingAddress: Map<String, dynamic>.from(j['shippingAddress'] ?? {}),
        subtotal: _num(j['subtotal']),
        deliveryFee: _num(j['deliveryFee']),
        total: _num(j['total']),
        createdAt: DateTime.parse(j['createdAt']),
      );
}
