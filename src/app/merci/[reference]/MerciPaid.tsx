// Page de remerciement une fois le paiement confirmé : accès immédiat au produit (fichiers ou formation).
import Link from "next/link";
import { FaCircleCheck, FaDownload, FaPlay, FaWhatsapp } from "react-icons/fa6";
import { waLink } from "@/lib/core/whatsapp.ts";
import { InstallApp } from "@/components/InstallApp.tsx";
import { formatXof } from "@/lib/core/money.ts";
import { AfterPurchaseOffers, type MaketiaOfferView } from "@/components/UpsellOffer.tsx";
import { FileHelp } from "./FileHelp.tsx";
import { ReportFile } from "./ReportFile.tsx";

export interface MerciLink {
  id: string;
  filename: string;
  url: string;
  size: number;
  sha256?: string | null;
  /** false : l'antivirus n'a pas encore fini, le lien est remplacé par un message. */
  ready: boolean;
}

export function MerciPaid(props: {
  reference: string;
  title: string;
  amountXof: number;
  email: string;
  type: "file" | "course";
  ttlHours: number;
  links: MerciLink[];
  upsell: { title: string; pitch: string | null; priceXof: number } | null;
  maketiaOffer?: MaketiaOfferView | null;
  parentReference: string | null;
  pack?: { id: string; title: string; type: "file" | "course"; href: string | null; files: MerciLink[] }[];
  /** Produit fait sur commande : état de la création et fichiers créés. */
  creation?: React.ReactNode;
  /** Message du créateur après achat (texte brut, balises déjà remplacées). */
  instructions?: string | null;
  receiptHref?: string | null;
  siteOrigin?: string;
}) {
  const { reference, links, upsell } = props;
  const siteOrigin = props.siteOrigin ?? "";
  return (
    <main className="container narrow merci">
      <div className="merci-head">
        <FaCircleCheck aria-hidden className="merci-ok" />
        <div>
          <h1>Merci, c'est payé.</h1>
          <p>
            « {props.title} » · {formatXof(props.amountXof)}. Une copie de cet accès est aussi envoyée à {props.email}.
          </p>
        </div>
      </div>
      {props.creation}
      {props.instructions && (
        <div className="card merci-note">
          <h2>Un mot du créateur</h2>
          {props.instructions.split(/\n{2,}/).map((para, i) => <p key={i}>{linkify(para)}</p>)}
        </div>
      )}
      {props.type === "course" && (
        <div className="card merci-access">
          <h2>Ta formation est prête</h2>
          <p>Ouvre-la tout de suite, sans mot de passe. Pour la retrouver sur un autre appareil, connecte-toi avec {props.email}.</p>
          <a className="button merci-btn" href={`/merci/${reference}/formation`}>
            <FaPlay aria-hidden /> Ouvrir ma formation
          </a>
        </div>
      )}
      {links.length > 0 && (
        <div className="card merci-access">
          <h2>{links.length > 1 ? "Tes fichiers" : "Ton fichier"}</h2>
          <ul className="merci-files">
            {links.map((l) => (
              <li key={l.id}>
                <span className="merci-file">
                  <b>{l.filename}</b>
                  {l.size ? <span className="small muted"> · {fileSize(l.size)}</span> : null}
                </span>
                <DownloadButton link={l} />
                <FileHelp filename={l.filename} sha256={l.sha256} />
                <ReportFile reference={reference} fileId={l.id} />
              </li>
            ))}
          </ul>
          <p className="small muted">
            Garde cette page dans tes favoris : elle te redonne des liens neufs à chaque visite. Chaque lien est valable {props.ttlHours} heures.
          </p>
        </div>
      )}
      {props.pack && props.pack.length > 0 && (
        <div className="card merci-access">
          <h2>Inclus dans ton pack</h2>
          <ul className="merci-files">
            {props.pack.map((it) =>
              it.type === "course" ? (
                <li key={it.id}>
                  <span className="merci-file"><b>{it.title}</b><span className="small muted"> · formation</span></span>
                  <a className="button merci-btn" href={it.href ?? "#"}><FaPlay aria-hidden /> Ouvrir</a>
                </li>
              ) : (
                it.files.map((f) => (
                  <li key={f.id}>
                    <span className="merci-file"><b>{f.filename}</b><span className="small muted"> · {it.title}{f.size ? ` · ${fileSize(f.size)}` : ""}</span></span>
                    <DownloadButton link={f} />
                    <FileHelp filename={f.filename} sha256={f.sha256} />
                    <ReportFile reference={reference} fileId={f.id} />
                  </li>
                ))
              ),
            )}
          </ul>
        </div>
      )}
      {props.type === "file" && links.length === 0 && !props.creation && !(props.pack && props.pack.length) && (
        <div className="card">
          <p>Le créateur n'a pas encore ajouté de fichier. Reviens sur cette page un peu plus tard, ou réponds à l'e-mail reçu.</p>
        </div>
      )}
      {(upsell || props.maketiaOffer) && <AfterPurchaseOffers reference={reference} upsell={upsell} maketia={props.maketiaOffer ?? null} />}
      <p className="small muted">
        Tous tes achats restent dans <Link href="/mes-achats">Mes achats</Link> : il suffit de ton e-mail ou de ton numéro.
        {props.receiptHref && <> <a href={props.receiptHref}>Voir ton reçu vérifié</a>.</>}
      </p>
      <p>
        <a className="button secondary wa-btn" href={waLink(`Mon accès à « ${props.title} » sur Maketia : ${siteOrigin}/merci/${reference}`)} target="_blank" rel="noreferrer">
          <FaWhatsapp aria-hidden /> Garder mon accès dans WhatsApp
        </a>
      </p>
      <InstallApp offer />
      <p className="small muted">Choisis ta propre discussion (« Moi » ou « Message à moi-même ») : ce lien ouvre ton achat, ne le donne à personne.</p>
      {props.parentReference && (
        <p><Link href={`/merci/${props.parentReference}`}>Revenir à mon premier achat</Link></p>
      )}
    </main>
  );
}

export function fileSize(n: number): string {
  if (n >= 1024 * 1024 * 1024) return `${(n / 1024 / 1024 / 1024).toFixed(1).replace(".", ",")} Go`;
  if (n >= 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
  return `${Math.max(1, Math.round(n / 1024))} Ko`;
}

function DownloadButton({ link }: { link: MerciLink }) {
  if (!link.ready) return <span className="small muted merci-wait">Analyse antivirus en cours. Recharge la page dans quelques minutes.</span>;
  return (
    <a className="button merci-btn" href={link.url} download>
      <FaDownload aria-hidden /> Télécharger
    </a>
  );
}

/** Les liens https du message du créateur deviennent cliquables (texte brut sinon, jamais de HTML). */
function linkify(text: string): React.ReactNode[] {
  return text.split(/(https:\/\/[^\s<>"]+)/g).map((part, i) =>
    /^https:\/\//.test(part)
      ? <a key={i} href={part} rel="noopener noreferrer nofollow" target="_blank">{part}</a>
      : part,
  );
}
