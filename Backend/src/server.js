import app from './app.js';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { expireUnpaidOrders } from './services/payments/index.js';

async function start() {
  try {
    await connectDB();
    app.listen(env.port, '0.0.0.0', () => console.log(`EBK API running on http://0.0.0.0:${env.port}`));

    const sweep = () =>
      expireUnpaidOrders()
        .then((n) => n && console.log(`Payment sweep: checked ${n} unpaid order(s)`))
        .catch((err) => console.error('Payment sweep failed:', err.message));
    sweep();
    setInterval(sweep, 2 * 60 * 1000);
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
