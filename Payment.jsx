import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PAYMENT_METHODS, customerApi } from '../../api/customerApi';
import Notice from '../../components/Notice';
import Loading from '../../components/Loading';

export default function Payment() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [app, setApp] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [method, setMethod] = useState('card');
  const [last4, setLast4] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    customerApi.get(id).then((d) => setApp(d.application)).catch(setLoadError);
  }, [id]);

  if (loadError) return (<><Notice error={loadError} /><Link to="/customer/applications">Back to my applications</Link></>);
  if (!app) return <Loading />;

  const back = `/customer/applications/${id}`;
  if (app.status !== 'draft') {
    return (<><Notice kind="ok">This application is already paid.</Notice><Link to={back}>Back to application</Link></>);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError(null);
    setFieldError('');
    if (method === 'card' && !/^\d{4}$/.test(last4)) return setFieldError('Enter the last 4 digits of your card.');
    setBusy(true);
    try {
      await customerApi.pay(id, method === 'card' ? { method, card_last4: last4 } : { method });
      navigate(back, { state: { notice: 'Payment confirmed. Next: add documents and submit.' } });
    } catch (err) {
      // 402 = declined by the (simulated) payment provider
      setError(err.status === 402 ? new Error('Payment declined. Try a different card or payment method.') : err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link to={back} className="back-link">← {app.title}</Link>
      <section className="card narrow" style={{ marginInline: 0 }}>
        <h1>Pay for your assessment</h1>
        <p className="muted">Payment unlocks the review. This is a simulated payment: we never store full card numbers.</p>
        <form className="form" onSubmit={onSubmit} noValidate>
          <label>
            Payment method
            <select value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
          {method === 'card' && (
            <label>
              Last 4 digits of card
              <input value={last4} onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                inputMode="numeric" maxLength={4} placeholder="1234" aria-invalid={!!fieldError} />
              <span className="hint">Test mode: a card ending in 0002 is declined.</span>
              {fieldError && <span className="field-error">{fieldError}</span>}
            </label>
          )}
          <Notice error={error} />
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Processing…' : 'Pay now'}</button>
        </form>
      </section>
    </>
  );
}
