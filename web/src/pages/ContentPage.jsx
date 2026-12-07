import { Link, useParams } from 'react-router-dom';
import { useSettings } from '../context/SettingsContext';

export function FaqPage() {
  const { settings } = useSettings();
  const faqs = settings.content.faqs || [];

  return (
    <div className="container content-page">
      <h1>Frequently asked questions</h1>
      {faqs.length === 0 ? (
        <p className="muted">No FAQs have been published yet.</p>
      ) : (
        <div className="faq-list">
          {faqs.map((f, i) => (
            <details key={i} className="card faq-item" open={i === 0}>
              <summary>{f.question}</summary>
              <p>{f.answer}</p>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}

export function PolicyPage() {
  const { slug } = useParams();
  const { settings } = useSettings();
  const page = settings.content.pages?.find((p) => p.slug === slug);

  if (!page) {
    return (
      <div className="container empty">
        <h3>Page not found</h3>
        <Link to="/" className="btn btn-primary">Go home</Link>
      </div>
    );
  }

  return (
    <div className="container content-page">
      <h1>{page.title}</h1>
      <div className="policy-body">
        {(page.body || '').split(/\n+/).map((para, i) => (
          <p key={i}>{para}</p>
        ))}
      </div>
    </div>
  );
}
