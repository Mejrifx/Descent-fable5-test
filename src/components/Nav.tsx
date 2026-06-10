export default function Nav() {
  return (
    <header className="fixed inset-x-0 top-0 z-40 flex items-center justify-between px-6 py-5 md:px-10">
      <a href="/" className="font-mono text-sm tracking-[0.28em] text-white/90 uppercase">
        Descent
      </a>
      <span className="hidden font-mono text-xs text-white/40 tabular-nums md:block">
        0 m to 10,935 m
      </span>
    </header>
  )
}
