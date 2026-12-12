import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="footer">
      <div className="container row" style={{ justifyContent: "space-between" }}>
        <span>© {new Date().getFullYear()} Maketia · Abidjan</span>
        <span className="row">
          <Link href="/conditions">Conditions</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <Link href="/mes-achats">Mes achats</Link>
        </span>
      </div>
    </footer>
  );
}
