/** Champ piège invisible pour les humains (et ignoré des lecteurs d'écran), que les robots remplissent. */
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="hp" aria-hidden="true">
      <label htmlFor="site_web">Ne pas remplir</label>
      <input id="site_web" name="site_web" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}
