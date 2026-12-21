// Écran : activites.
import * as S from '../store.js';
import { aujourdhui } from '../calc.js';
import { route } from '../navigation.js';
import { choixRessenti, confirmerDeux, couche, esc, fermer, majuscule, num, ouvrirFenetre, toast } from '../ui.js';

// --- Activités libres et dates --------------------------------------------------------

const SUGGESTIONS = ['Rando', 'Vélo', 'Course', 'Balade', 'Natation', 'Cardio'];

export function fenetreActivite(a) {
  const nouvelle = !a;
  a = a || { nom: '', date: aujourdhui() };
  ouvrirFenetre(`
    <form>
      <h2>${nouvelle ? 'Activité libre' : esc(a.nom)}</h2>
      <label class="champ"><span>Activité</span><input name="nom" value="${esc(a.nom)}" required autocomplete="off" autocapitalize="sentences" placeholder="Rando"></label>
      <div class="choix suggestions">${SUGGESTIONS.map((x) => `<button type="button" class="puce" data-suggestion="${x}">${x}</button>`).join('')}</div>
      <label class="champ"><span>Date</span><input type="date" name="date" value="${a.date}" required></label>
      <div class="deux">
        <label class="champ"><span>Départ</span><input type="time" name="heureDebut" value="${a.heureDebut || ''}"></label>
        <label class="champ"><span>Arrivée</span><input type="time" name="heureFin" value="${a.heureFin || ''}"></label>
      </div>
      <div class="deux">
        <label class="champ"><span>Distance (km)</span><input name="distance" inputmode="decimal" value="${a.distance != null ? String(a.distance).replace('.', ',') : ''}"></label>
        <label class="champ"><span>Dénivelé + (m)</span><input name="deplus" inputmode="numeric" value="${a.deplus ?? ''}"></label>
      </div>
      <div class="deux">
        <label class="champ"><span>Allure (min/km)</span><input name="allure" autocomplete="off" value="${a.allure ? S.texteAllure(a.allure) : ''}" placeholder="${S.allureCalculee(a) ? S.texteAllure(S.allureCalculee(a)) : '12:30'}" pattern="\\d{1,2}([:h,.]\\d{1,2})?"></label>
        <label class="champ"><span>Pas</span><input name="pas" inputmode="numeric" value="${a.pas ?? ''}"></label>
      </div>
      <p class="aide" data-allure></p>
      <label class="champ"><span>Lieu</span><input name="lieu" value="${esc(a.lieu || '')}" autocapitalize="sentences"></label>
      <label class="champ"><span>Lien vers la trace</span><input type="url" name="lien" value="${esc(a.lien || '')}" placeholder="https://"></label>
      ${a.lien ? `<a class="lien petit" href="${esc(a.lien)}" target="_blank" rel="noopener">Ouvrir la trace</a>` : ''}
      <p class="titre-choix">Ressenti</p>
      ${choixRessenti(a.ressenti)}
      <label class="champ"><span>Note</span><textarea name="note" rows="3">${esc(a.note || '')}</textarea></label>
      <button class="btn btn-principal btn-large">Enregistrer</button>
      ${nouvelle ? '' : '<div class="actions-sec"><button type="button" class="lien danger" data-f="supprimer">Supprimer cette activité</button></div>'}
    </form>`, (fd) => {
    const n = (k) => { const v = String(fd.get(k) || '').trim(); return v ? num(v) : null; };
    Object.assign(a, {
      nom: majuscule(fd.get('nom')), date: fd.get('date'),
      heureDebut: fd.get('heureDebut') || null, heureFin: fd.get('heureFin') || null,
      distance: n('distance'), allure: S.lireAllure(fd.get('allure')), pas: n('pas') != null ? Math.round(n('pas')) : null, deplus: n('deplus') != null ? Math.round(n('deplus')) : null,
      lieu: fd.get('lieu').trim(), lien: fd.get('lien').trim(),
      ressenti: parseInt(fd.get('ressenti'), 10) || null, note: fd.get('note').trim(),
    });
    const libere = S.enregistrerActivite(a);
    fermer(); route();
    const pc = S.programmeEnCours();
    toast(pc?.debut && a.date < pc.debut ? `Enregistrée, avant le début de ${pc.nom} : visible dans le programme précédent` : libere ? `Enregistrée, et retirée du calendrier (${libere})` : nouvelle ? 'Activité ajoutée' : 'Activité enregistrée');
  });
  const form = couche.querySelector('form');
  form.querySelectorAll('[data-suggestion]').forEach((b) => { b.onclick = () => { form.elements.nom.value = b.dataset.suggestion; }; });
  // Allure calculée en direct quand la distance et les heures sont là, tant qu'on n'en tape pas une.
  const montrer = () => {
    const f = form.elements, c = S.allureCalculee({ distance: num(f.distance.value) || null, heureDebut: f.heureDebut.value, heureFin: f.heureFin.value });
    f.allure.placeholder = c ? S.texteAllure(c) : '12:30';
    form.querySelector('[data-allure]').textContent = c && !f.allure.value.trim() ? `Allure calculée : ${S.texteAllure(c)} par km.` : '';
  };
  ['distance', 'heureDebut', 'heureFin', 'allure'].forEach((k) => form.elements[k].addEventListener('input', montrer));
  montrer();
  const sup = form.querySelector('[data-f="supprimer"]');
  if (sup) sup.onclick = () => { if (confirmerDeux(sup)) { S.supprimerActivite(a.id); fermer(); route(); toast('Activité supprimée'); } };
}

export function fenetreDate(s, apres) {
  const terminee = !!s.fin && S.get().encours !== s.id;
  ouvrirFenetre(`
    <form>
      <h2>Date de la séance</h2>
      <p class="aide">${terminee ? 'La séance se range à cette date dans la chronologie.' : 'Pour saisir une séance faite un autre jour : choisis sa date, et ses heures si tu les connais.'}</p>
      <label class="champ"><span>Date</span><input type="date" name="date" value="${s.date}" max="${aujourdhui()}" required></label>
      <div class="deux">
        <label class="champ"><span>Début</span><input type="time" name="debut" value="${s.passee || terminee ? S.heure(s.debut) : ''}"></label>
        <label class="champ"><span>Fin</span><input type="time" name="fin" value="${(s.passee || terminee) && s.fin ? S.heure(s.fin) : ''}"></label>
      </div>
      <button class="btn btn-principal btn-large">Enregistrer</button>
    </form>`, (fd) => {
    S.dater(s, fd.get('date'), fd.get('debut') || null, fd.get('fin') || null);
    fermer(); apres();
  });
}
