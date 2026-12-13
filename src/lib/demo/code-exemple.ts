// Exemple de page en code sur mesure, pour l'aperçu interne (/apercu/<angle>?code=1) : ce qu'une IA branchée
// par le serveur MCP peut écrire. Aucune donnée réelle, aucun témoignage.

export const CODE_EXEMPLE = `
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,700&family=Outfit:wght@400;600&display=swap" rel="stylesheet">
<style>
  :root { --ink:#14213d; --acc:#e76f51; --bg:#fbf7f2; }
  * { box-sizing:border-box }
  body { font-family:Outfit,system-ui,sans-serif; color:var(--ink); background:var(--bg); line-height:1.6 }
  .wrap { max-width:960px; margin:0 auto; padding:48px 20px }
  .over { color:var(--acc); font-weight:600; letter-spacing:.08em; text-transform:uppercase; font-size:13px; margin:0 0 12px }
  h1 { font-family:Fraunces,serif; font-size:clamp(34px,7vw,64px); line-height:1.05; margin:0 0 16px }
  .lead { font-size:18px; max-width:560px; margin:0 0 24px }
  .buy { display:inline-flex; gap:10px; align-items:center; background:var(--ink); color:#fff; border:0; border-radius:6px; padding:16px 24px; font:600 16px Outfit,sans-serif; cursor:pointer }
  .price { margin-left:12px; font-weight:600 }
  .days { display:grid; gap:12px; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); margin-top:32px; padding:0; list-style:none }
  .days li { background:#fff; border:1px solid #eadfd3; border-radius:6px; padding:16px }
  .days b { display:block; font-family:Fraunces,serif; font-size:22px; color:var(--acc) }
  .band { background:var(--ink); color:#fff }
  .band h2 { font-family:Fraunces,serif; font-size:32px; margin:0 0 16px }
  .q { border-top:1px solid rgba(255,255,255,.2); padding:12px 0 }
  .q button { all:unset; cursor:pointer; font-weight:600; display:block; width:100% }
  .q p { display:none; margin:8px 0 0; opacity:.85 }
  .q.open p { display:block }
</style>
<section class="wrap">
  <p class="over">{{titre}}</p>
  <h1>Ouvre un fichier Excel et sache quoi faire.</h1>
  <p class="lead">Sept jours, un exercice par jour, sur ordinateur ou sur téléphone. À la fin, tu tiens la caisse de ta boutique et tes dépenses du mois sans demander d'aide.</p>
  <button class="buy" data-maketia="acheter">{{bouton}}</button><span class="price">{{prix}}</span>
  <ul class="days">
    <li><b>Jours 1 et 2</b>Se repérer, saisir, trier et filtrer une liste.</li>
    <li><b>Jours 3 et 4</b>Les formules utiles et un tableau de caisse.</li>
    <li><b>Jours 5 à 7</b>Dépenses du mois, graphique, partage sur WhatsApp.</li>
  </ul>
</section>
<section class="band">
  <div class="wrap">
    <h2>Tes questions</h2>
    <div class="q open"><button type="button">Je n'ai pas d'ordinateur, ça marche ?</button><p>Oui, chaque exercice est aussi montré sur l'application Excel du téléphone.</p></div>
    <div class="q"><button type="button">Comment je reçois le guide ?</button><p>Juste après le paiement, sur la page de confirmation.</p></div>
    <div class="q"><button type="button">Je paie comment ?</button><p>Par Mobile Money ou par carte, dans le formulaire juste en dessous.</p></div>
    <p style="margin-top:24px"><a href="#acheter" style="color:#fff">Je commence maintenant</a></p>
  </div>
</section>
<script>
  document.querySelectorAll(".q button").forEach(function (b) {
    b.addEventListener("click", function () { b.parentElement.classList.toggle("open"); });
  });
</script>
`;

/** Page de contrôle de l'isolation : chaque ligne doit dire « bloqué ». */
export const CODE_DIAGNOSTIC = `
<style>body{font:16px system-ui;padding:20px} li{margin:6px 0}</style>
<h1>Contrôle du cadre isolé</h1>
<ul id="r"></ul>
<button data-maketia="acheter">Acheter</button>
<script>
  var r = document.getElementById("r");
  function line(t){ var li=document.createElement("li"); li.textContent=t; r.appendChild(li); }
  try { line("Cookies de Maketia : " + (document.cookie === "" ? "bloqué" : "LISIBLES")); } catch (e) { line("Cookies de Maketia : bloqué"); }
  try { localStorage.getItem("mk_vid"); line("Stockage de Maketia : LISIBLE"); } catch (e) { line("Stockage de Maketia : bloqué"); }
  try { var x = parent.document.title; line("Page autour : LISIBLE"); } catch (e) { line("Page autour : bloqué"); }
  fetch("/api/track", { method: "POST", body: "{}" }).then(function(){ line("Requête réseau : PASSÉE"); }, function(){ line("Requête réseau : bloqué"); });
  try { top.location.href = "https://example.com"; line("Changer la page du haut : POSSIBLE"); } catch (e) { line("Changer la page du haut : bloqué"); }
</script>
`;
