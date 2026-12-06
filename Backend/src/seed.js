import mongoose from 'mongoose';
import { connectDB } from './config/db.js';
import User from './models/User.js';
import Category from './models/Category.js';
import Product from './models/Product.js';

const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

const categories = [
  { name: 'Phones & Tablets', icon: 'smartphone', sortOrder: 1, image: img('photo-1511707171634-5f897ff02aa9') },
  { name: 'Laptops & Computers', icon: 'laptop', sortOrder: 2, image: img('photo-1496181133206-80ce9b88a853') },
  { name: 'TVs & Audio', icon: 'tv', sortOrder: 3, image: img('photo-1593359677879-a4bb92f829d1') },
  { name: 'Smart Watches', icon: 'watch', sortOrder: 4, image: img('photo-1546868871-7041f2a55e12') },
  { name: 'Gaming', icon: 'gamepad', sortOrder: 5, image: img('photo-1606144042614-b2417e99c4e3') },
  { name: 'Accessories', icon: 'headphones', sortOrder: 6, image: img('photo-1505740420928-5e560c06d30e') },
  { name: 'Cameras', icon: 'camera', sortOrder: 7, image: img('photo-1516035069371-29a1b244cc32') },
];

const products = (c) => [
  {
    name: 'Apple iPhone 15 Pro Max 256GB',
    brand: 'Apple',
    category: c['Phones & Tablets'],
    price: 17999,
    compareAtPrice: 19500,
    costPrice: 15200,
    stock: 14,
    images: [img('photo-1592750475338-74b7b21085ab')],
    isFeatured: true,
    isFlashDeal: true,
    rating: 4.8,
    reviewCount: 126,
    warranty: '1 year Apple warranty',
    highlights: ['A17 Pro chip', '6.7" Super Retina XDR', '48MP Pro camera system', 'Titanium design'],
    specs: [
      { key: 'Storage', value: '256GB' },
      { key: 'Display', value: '6.7-inch OLED, 120Hz' },
      { key: 'Battery', value: 'Up to 29 hrs video playback' },
    ],
    description: 'The most powerful iPhone yet, forged in titanium with the A17 Pro chip and a pro camera system.',
  },
  {
    name: 'Samsung Galaxy S24 Ultra 512GB',
    brand: 'Samsung',
    category: c['Phones & Tablets'],
    price: 16499,
    compareAtPrice: 17999,
    costPrice: 13900,
    stock: 9,
    images: [img('photo-1610945265064-0e34e5519bbf')],
    isFeatured: true,
    rating: 4.7,
    reviewCount: 88,
    warranty: '1 year Samsung warranty',
    highlights: ['Galaxy AI', '200MP camera', 'Built-in S Pen', '5000mAh battery'],
    description: 'Epic power with Galaxy AI, a 200MP camera and the built-in S Pen.',
  },
  {
    name: 'Google Pixel 8 Pro 128GB',
    brand: 'Google',
    category: c['Phones & Tablets'],
    price: 11250,
    compareAtPrice: 12400,
    costPrice: 9400,
    stock: 6,
    images: [img('photo-1598327105666-5b89351aff97')],
    rating: 4.6,
    reviewCount: 41,
    description: 'The all-pro Google phone with the best of Google AI and a pro-level camera.',
  },
  {
    name: 'Apple iPad Air 11" M2 Wi-Fi',
    brand: 'Apple',
    category: c['Phones & Tablets'],
    price: 9800,
    costPrice: 8200,
    stock: 11,
    images: [img('photo-1544244015-0df4b3ffc6b0')],
    isFeatured: true,
    rating: 4.8,
    reviewCount: 57,
    description: 'Serious performance in a thin and light design with the M2 chip.',
  },
  {
    name: 'MacBook Pro 14" M3 Pro 18GB/512GB',
    brand: 'Apple',
    category: c['Laptops & Computers'],
    price: 31500,
    compareAtPrice: 33900,
    costPrice: 27000,
    stock: 5,
    images: [img('photo-1517336714731-489689fd1ca8')],
    isFeatured: true,
    isFlashDeal: true,
    rating: 4.9,
    reviewCount: 73,
    highlights: ['M3 Pro chip', 'Liquid Retina XDR', 'Up to 18 hrs battery'],
    description: 'Mind-blowing performance for pros, with the M3 Pro chip and a stunning XDR display.',
  },
  {
    name: 'Dell XPS 13 Plus Core i7 16GB/512GB',
    brand: 'Dell',
    category: c['Laptops & Computers'],
    price: 18900,
    costPrice: 16000,
    stock: 7,
    images: [img('photo-1593642702821-c8da6771f0c6')],
    rating: 4.5,
    reviewCount: 29,
    description: 'A minimalist, premium ultrabook with a 13.4" InfinityEdge display.',
  },
  {
    name: 'HP EliteBook 840 G10 Core i5',
    brand: 'HP',
    category: c['Laptops & Computers'],
    price: 12600,
    compareAtPrice: 13800,
    costPrice: 10500,
    stock: 3,
    condition: 'refurbished',
    images: [img('photo-1588872657578-7efd1f1555ed')],
    rating: 4.4,
    reviewCount: 18,
    description: 'Business-class reliability and security in a sleek aluminium chassis.',
  },
  {
    name: 'Samsung 65" Crystal UHD 4K Smart TV',
    brand: 'Samsung',
    category: c['TVs & Audio'],
    price: 10999,
    compareAtPrice: 12999,
    costPrice: 9000,
    stock: 8,
    images: [img('photo-1593359677879-a4bb92f829d1')],
    isFlashDeal: true,
    rating: 4.6,
    reviewCount: 64,
    description: 'Crystal-clear 4K picture, smart features and a slim AirSlim design.',
  },
  {
    name: 'JBL Charge 5 Portable Bluetooth Speaker',
    brand: 'JBL',
    category: c['TVs & Audio'],
    price: 2150,
    compareAtPrice: 2600,
    costPrice: 1600,
    stock: 25,
    images: [img('photo-1608043152269-423dbba4e7e1')],
    isFlashDeal: true,
    rating: 4.7,
    reviewCount: 211,
    description: 'Bold JBL Pro Sound, 20 hours of playtime and IP67 waterproof.',
  },
  {
    name: 'Apple Watch Series 9 GPS 45mm',
    brand: 'Apple',
    category: c['Smart Watches'],
    price: 6200,
    costPrice: 5100,
    stock: 12,
    images: [img('photo-1546868871-7041f2a55e12')],
    isFeatured: true,
    rating: 4.8,
    reviewCount: 94,
    description: 'Smarter, brighter, mightier. With the S9 chip and double-tap gesture.',
  },
  {
    name: 'Sony PlayStation 5 Slim Disc Edition',
    brand: 'Sony',
    category: c['Gaming'],
    price: 8900,
    compareAtPrice: 9500,
    costPrice: 7600,
    stock: 4,
    images: [img('photo-1606144042614-b2417e99c4e3')],
    isFeatured: true,
    rating: 4.9,
    reviewCount: 150,
    description: 'Lightning-fast loading, haptic feedback and breathtaking immersion.',
  },
  {
    name: 'Sony WH-1000XM5 Noise Cancelling Headphones',
    brand: 'Sony',
    category: c['Accessories'],
    price: 4650,
    compareAtPrice: 5200,
    costPrice: 3700,
    stock: 15,
    images: [img('photo-1505740420928-5e560c06d30e')],
    isFlashDeal: true,
    rating: 4.8,
    reviewCount: 132,
    description: 'Industry-leading noise cancellation with crystal-clear calls.',
  },
  {
    name: 'Apple AirPods Pro (2nd Gen) USB-C',
    brand: 'Apple',
    category: c['Accessories'],
    price: 3200,
    costPrice: 2550,
    stock: 30,
    images: [img('photo-1606220588913-b3aacb4d2f46')],
    rating: 4.7,
    reviewCount: 305,
    description: 'Up to 2x more Active Noise Cancellation and Adaptive Audio.',
  },
  {
    name: 'Canon EOS R50 Mirrorless Camera + 18-45mm',
    brand: 'Canon',
    category: c['Cameras'],
    price: 9450,
    costPrice: 7900,
    stock: 2,
    images: [img('photo-1516035069371-29a1b244cc32')],
    rating: 4.6,
    reviewCount: 22,
    description: 'Compact, light and creator-ready, with 4K video and fast autofocus.',
  },
];

async function seed() {
  await connectDB();

  const email = process.env.ADMIN_EMAIL || 'admin@ebk.com';
  let admin = await User.findOne({ email });
  if (!admin) {
    admin = await User.create({
      name: process.env.ADMIN_NAME || 'EBK Admin',
      email,
      password: process.env.ADMIN_PASSWORD || 'Admin@12345',
      role: 'admin',
    });
    console.log(`Created admin: ${email}`);
  } else {
    console.log(`Admin already exists: ${email}`);
  }

  if ((await Product.countDocuments()) > 0) {
    console.log('Products already exist, skipping catalog seed.');
  } else {
    const catMap = {};
    for (const data of categories) {
      const cat = await Category.findOneAndUpdate({ name: data.name }, data, {
        upsert: true,
        returnDocument: 'after',
        runValidators: true,
      });
      if (!cat.slug) await cat.save();
      catMap[data.name] = cat._id;
    }
    for (const p of products(catMap)) await Product.create(p);
    console.log(`Seeded ${categories.length} categories and ${products(catMap).length} products.`);
  }

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
