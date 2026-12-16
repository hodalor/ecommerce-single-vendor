export default function CartIcon({ size = 18, className = '' }) {
  return (
    <svg
      className={`cart-wheels ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="20" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="18" cy="20" r="1.4" fill="currentColor" stroke="none" />
      <path d="M1 1h3.2l2.2 11.2a2 2 0 0 0 2 1.6h9.4a2 2 0 0 0 2-1.5L22 6H6.2" />
    </svg>
  );
}
