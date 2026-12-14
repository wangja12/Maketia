import { AuthCard } from "@/components/AuthCard.tsx";

export const metadata = {
  title: "Créer un compte",
  description: "Crée ton compte Maketia gratuitement avec ton e-mail ou ton compte Google.",
  alternates: { canonical: "/inscription" },
};

export default async function InscriptionPage({ searchParams }: { searchParams: Promise<{ next?: string; erreur?: string; email?: string }> }) {
  return <AuthCard mode="inscription" sp={await searchParams} />;
}
