export const PRIVACY = {
  title: 'Privacy policy',
  paragraphs: [
    'EBK collects only what we need to sell and deliver genuine phones, laptops and electronics.',
    'When you create an account we store your name, phone number or email, password, and the delivery address you give us. When you place an order we store the items, the amount, the payment method, and the delivery details on that order.',
    'Payments by card or mobile money are handled by Paystack. We do not store your full card number. Text messages, including verification codes, are sent through our SMS provider. We use those messages only to run your account and your orders.',
    'We do not sell your personal information. We share it only with the people who deliver your order, the payment provider, and the SMS provider, and only so they can do that job.',
    'You can ask us what we hold, correct your address in your account, or delete the account. Deleting the account removes your login, saved addresses and wishlist. Orders already placed are kept, including the name and phone on those orders, so we can finish delivery and keep our sales records.',
    'The website and the app talk to our server over an encrypted connection. Keep your password private.',
  ],
};

export const TERMS = {
  title: 'Terms and conditions',
  paragraphs: [
    'These terms cover shopping with EBK on the website and in the Android app.',
    'You need an account to place an order. You confirm that the name, phone or email, and delivery address you give us are yours, or that you have permission to use them when you check out for another person.',
    'Prices are shown in Ghana cedis. Delivery is available to every town unless we have marked that town as unavailable. Some towns qualify for free delivery once the order reaches the amount shown in the store. Other towns pay the delivery fee shown at checkout.',
    'An order is confirmed when you place it and, for card or mobile money, when payment succeeds. We may cancel an order if payment fails, the item is out of stock, or we cannot deliver to the address. If you already paid, we refund that payment.',
    'Products are genuine and carry the warranty described on the product and on our warranty page. Contact the shop if something arrives damaged or is not as described.',
    'You can delete your account from the Account page or from the delete-account page. That closes the login. It does not cancel an order that is already on the way.',
  ],
};

export function isPlaceholder(body) {
  const text = String(body || '').trim();
  return text.length < 40 || /write your .+ here/i.test(text);
}
