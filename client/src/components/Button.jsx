function Button({
  children,
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}) {
  const baseClasses =
    'inline-flex items-center justify-center rounded-gym border px-6 py-3 text-sm font-semibold uppercase tracking-strong transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent disabled:cursor-not-allowed disabled:opacity-50'

  const variantClasses =
    variant === 'secondary'
      ? 'border-brand-primary bg-brand-background text-brand-primary hover:bg-brand-primary hover:text-brand-background'
      : variant === 'accent'
        ? 'border-brand-accent bg-brand-accent text-brand-primary shadow-gym hover:-translate-y-0.5 hover:shadow-gym-strong'
        : 'border-brand-primary bg-brand-primary text-brand-background shadow-gym hover:-translate-y-0.5 hover:shadow-gym-strong'

  return (
    <button
      type={type}
      className={`${baseClasses} ${variantClasses} ${className}`.trim()}
      {...props}
    >
      {children}
    </button>
  )
}

export default Button
