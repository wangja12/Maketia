import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter.tsx";
import { SiteHeader } from "@/components/landing/SiteHeader.tsx";

export const metadata: Metadata = {
  title: "Règles des logiciels",
  description: "Vendre une application ou un logiciel sur Maketia : ce qui est permis, ce qui est interdit, et comment nous protégeons les acheteurs.",
  alternates: { canonical: "/regles-logiciels" },
};

const SECTIONS: { title: string; items: string[] }[] = [
  { title: "Tu peux vendre", items: [
    "Tes propres applications Android (APK), logiciels Windows (EXE, MSI) et Mac (DMG, PKG).",
    "Des logiciels dont tu as acheté le droit de revente, avec une licence qui le dit clairement.",
    "Des modèles, thèmes et fichiers de travail, de préférence dans une archive ZIP sans mot de passe.",
  ] },
  { title: "C'est interdit", items: [
    "Les logiciels piratés, « crackés », les générateurs de clés et les activateurs.",
    "Tout programme qui espionne, vole des comptes ou des mots de passe, affiche de la publicité cachée ou utilise l'appareil sans le dire.",
    "Les scripts et raccourcis (.bat, .cmd, .vbs, .js, .ps1, .scr, .lnk…) : Maketia les refuse à l'envoi.",
    "Les archives protégées par un mot de passe : l'antivirus ne peut pas voir dedans.",
    "Les noms trompeurs, comme « guide.pdf.exe ».",
  ] },
  { title: "Ce que fait Maketia", items: [
    "Chaque fichier passe à l'antivirus avant d'être vendu. Un logiciel n'est téléchargeable qu'une fois analysé et trouvé sain.",
    "Les fichiers déjà en vente sont de nouveau analysés chaque semaine, car l'antivirus apprend chaque jour de nouveaux virus.",
    "Un fichier suspect est mis en quarantaine : plus personne ne peut le télécharger et le produit est retiré de la vente. Tu es prévenu par e-mail.",
    "Les acheteurs peuvent signaler un fichier. Après trois signalements sérieux, il est retiré le temps que nous vérifiions.",
    "Les fichiers ne sont jamais ouverts ni exécutés sur nos serveurs : ils sont seulement stockés, analysés et envoyés.",
  ] },
  { title: "Ce que nous attendons de toi", items: [
    "Certifier à chaque envoi que le logiciel est à toi, ou que tu as le droit de le vendre, et qu'il ne contient rien de dangereux.",
    "Indiquer sur ta page de vente sur quels appareils il fonctionne et ce qu'il fait une fois installé.",
    "Répondre aux signalements de tes acheteurs.",
    "Si tu le peux, signer ton application (certificat de signature Windows, notarisation Apple) : les avertissements à l'installation sont alors plus rares.",
  ] },
];

export default function ReglesLogiciels() {
  return (
    <>
      <div className="header-wrap"><SiteHeader /></div>
      <main className="page-head-wrap">
        <header className="page-head">
          <h1>Règles des logiciels</h1>
          <p>Pour que les acheteurs installent tes applications en confiance. Un manquement grave entraîne le retrait du produit, et peut entraîner la fermeture du compte.</p>
        </header>
        {SECTIONS.map((s) => (
          <section key={s.title} className="tips">
            <h2>{s.title}</h2>
            <ul className="rules-list">{s.items.map((i) => <li key={i}>{i}</li>)}</ul>
          </section>
        ))}
      </main>
      <SiteFooter />
    </>
  );
}
