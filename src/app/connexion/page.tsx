import { AuthCard } from "@/components/AuthCard.tsx";

export const metadata = {
  title: "Connexion",
  description: "Connecte-toi à Maketia avec ton e-mail ou ton compte Google.",
  alternates: { canonical: "/connexion" },
};

export default async function ConnexionPage({ searchParams }: { searchParams: Promise<{ next?: string; erreur?: string; email?: string }> }) {
  return <AuthCard mode="connexion" sp={await searchParams} />;
}
