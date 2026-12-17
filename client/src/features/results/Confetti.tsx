const COLORS = ['#E8483B', '#F59E2B', '#F7C631', '#3DAE6B', '#3B7DD8', '#8A5CD1', '#EC6FA9'];

/**
 * Papel picado caindo, só de enfeite. Some por completo quando o aparelho
 * pede para reduzir movimento.
 */
export function Confetti({ pieces = 36 }: { pieces?: number }) {
  return (
    <div
      aria-hidden="true"
      className="confetti pointer-events-none absolute inset-0 overflow-hidden"
    >
      {Array.from({ length: pieces }, (_, index) => {
        // Posições "aleatórias", mas fixas: o mesmo enfeite em toda renderização.
        const left = (index * 37) % 100;
        const delay = (index * 173) % 1400;
        const duration = 2600 + ((index * 97) % 1600);
        return (
          <span
            key={index}
            className="confetti-piece"
            style={{
              left: `${left}%`,
              background: COLORS[index % COLORS.length],
              animationDelay: `${delay}ms`,
              animationDuration: `${duration}ms`,
              rotate: `${(index * 47) % 180}deg`,
            }}
          />
        );
      })}
    </div>
  );
}
