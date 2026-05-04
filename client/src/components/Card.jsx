function Card({ children, className = '' }) {
  return (
    <article
      className={`rounded-gym border border-black/10 bg-white p-6 shadow-gym ${className}`.trim()}
    >
      {children}
    </article>
  )
}

export default Card
