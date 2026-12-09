const classes = [
  { id: "cyber", label: "Cyber", surface: "bg-cyber-pale" },
  { id: "dev", label: "Dev", surface: "bg-dev-pale" },
] as const;

export default function App() {
  return (
    <div className="min-h-dvh bg-fond text-encre">
      <header className="flex items-center gap-3 border-b-2 border-encre bg-surface px-4 py-3">
        <img src="./favicon.svg" alt="" width={40} height={40} />
        <h1 className="font-titre text-[26px] leading-[1.05]">Créneausaure</h1>
      </header>
      <main className="grid grid-cols-2 gap-1.5 p-4">
        {classes.map((c) => (
          <section
            key={c.id}
            aria-labelledby={`classe-${c.id}`}
            className={`rounded-md border-2 border-encre p-3 ${c.surface}`}
          >
            <h2 id={`classe-${c.id}`} className="font-semibold">
              {c.label}
            </h2>
          </section>
        ))}
      </main>
    </div>
  );
}
