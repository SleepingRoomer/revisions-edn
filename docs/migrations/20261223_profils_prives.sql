-- Profils : lecture réservée au titulaire et à l'équipe (23/12/2026, recette de l'ouverture).
-- Avant : tout compte connecté pouvait lire pseudo, faculté, année et dates de tous les étudiants.
-- Après : chacun lit le sien ; relecteurs et administrateurs lisent tout (écrans de relecture, avis, codes, contributions).
-- Inchangé : le classement et la page des contributeurs passent par des fonctions qui ne montrent que les étudiants d'accord ;
-- l'unicité du pseudo est vérifiée par l'index profils_pseudo_cle_key, sans lecture des autres profils.
-- À appliquer AVANT la mise en ligne des mentions légales du 23/12, qui annoncent cette règle.
-- Retour arrière : alter policy "profils : lire le sien, ou tous si équipe" on public.profils using (true);

drop policy "profils : visibles des étudiants connectés" on public.profils;
create policy "profils : lire le sien, ou tous si équipe" on public.profils
  for select to authenticated
  using (user_id = (select auth.uid()) or (select private.est_relecteur()) or (select private.est_admin()));
