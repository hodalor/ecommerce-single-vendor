import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { api } from '../lib/api';

export default function PaymentCallback() {
  const [params] = useSearchParams();
  const reference = params.get('reference') || params.get('trxref');
  const momo = params.get('momo') === '1';
  const [state, setState] = useState({ status: 'loading', orderId: null, message: '' });

  useEffect(() => {
    if (!reference) {
      setState({ status: 'error', message: 'No payment reference was returned.' });
      return;
    }
    let tries = 0;
    let timer;
    const limit = momo ? 90 : 12;
    const wait = momo ? 2000 : 1500;
    const poll = async () => {
      try {
        const d = await api(`/payments/verify/${encodeURIComponent(reference)}`);
        if (d.paymentStatus === 'paid') {
          setState({ status: 'paid', orderId: d.orderId, message: d.orderNumber });
          return;
        }
        if (d.paymentFailed) {
          setState({
            status: 'error',
            orderId: d.orderId,
            message: d.failureReason
              ? `MTN MoMo did not complete this payment (${d.failureReason}). You can try again from your order.`
              : 'MTN MoMo did not complete this payment. You can try again from your order.',
          });
          return;
        }
        if (d.status === 'cancelled') {
          setState({ status: 'error', orderId: d.orderId, message: 'Payment was not completed in time. Please try again from your orders.' });
          return;
        }
        if (++tries < limit) timer = setTimeout(poll, wait);
        else {
          setState({
            status: 'pending',
            orderId: d.orderId,
            message: momo
              ? 'Still waiting for the MTN MoMo approval. If you already approved it, open the order in a moment.'
              : 'Payment is still processing. We will update your order shortly.',
          });
        }
      } catch (e) {
        setState({ status: 'error', message: e.message });
      }
    };
    poll();
    return () => clearTimeout(timer);
  }, [reference, momo]);

  return (
    <div className="container empty payment-result">
      {state.status === 'loading' && (
        <>
          <Loader2 size={42} className="spin" />
          <h3>{momo ? 'Waiting for MTN MoMo…' : 'Confirming your payment…'}</h3>
          <p className="muted">
            {momo
              ? 'Approve the prompt on your phone with your MoMo PIN. Do not close this page.'
              : 'Please wait a moment. Do not close this page.'}
          </p>
        </>
      )}
      {state.status === 'paid' && (
        <>
          <CheckCircle2 size={48} color="#12a150" />
          <h3>Payment successful</h3>
          <p className="muted">Order {state.message} is confirmed. We'll start packing it shortly.</p>
          <Link to={`/orders/${state.orderId}?placed=1`} className="btn btn-primary">View order</Link>
        </>
      )}
      {state.status === 'pending' && (
        <>
          <Loader2 size={42} className="spin" />
          <h3>Almost there</h3>
          <p className="muted">{state.message}</p>
          {state.orderId && <Link to={`/orders/${state.orderId}`} className="btn btn-primary">Check order status</Link>}
        </>
      )}
      {state.status === 'error' && (
        <>
          <XCircle size={48} color="#e5484d" />
          <h3>Payment not confirmed</h3>
          <p className="muted">{state.message}</p>
          <div style={{ display: 'flex', gap: 10 }}>
            {state.orderId && <Link to={`/orders/${state.orderId}`} className="btn btn-primary">Open order</Link>}
            <Link to="/account" className="btn btn-outline">My orders</Link>
          </div>
        </>
      )}
    </div>
  );
}
