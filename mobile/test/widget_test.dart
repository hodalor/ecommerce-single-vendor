import 'package:ebk/models/models.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('Product parses API json', () {
    final p = Product.fromJson({
      '_id': 'abc',
      'name': 'iPhone 15',
      'slug': 'iphone-15',
      'price': 17999,
      'compareAtPrice': 19500,
      'stock': 3,
      'discountPercent': 8,
      'category': {'name': 'Phones', 'slug': 'phones'},
    });
    expect(p.price, 17999.0);
    expect(p.categoryName, 'Phones');
    expect(p.lowStock, isTrue);
  });
}
