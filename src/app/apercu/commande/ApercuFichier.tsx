"use client";
import { OrderFile } from "@/components/MadeToOrder.tsx";

/** Le champ « fichier » tel que l'acheteur le voit (l'envoi échoue ici : aucun produit réel derrière). */
export function ApercuFichier() {
  return <OrderFile productId="apercu" label="Le plan de ta maison (PDF ou image)" onToken={() => {}} />;
}
