# Consignes de traduction Lago (es, it, pt, de, nl)
Outils : i18n/outils/traduction/ (work.json, show.py, merge.py, status.py) ; lots « id|traduction » dans /tmp/i18nwork/L/<langue>/NNN.txt ; liste ordonnée work.json (6 146 textes, pages publiques d'abord, puis alphabétique).
- `python3 show.py N` affiche le lot N (200 textes, format `id|texte français`).
- On écrit les traductions dans /tmp/i18nwork/L/<langue>/NNN.txt (une ligne `id|traduction`, 1re barre verticale = séparateur).
- `python3 merge.py <langue>` valide (variables {n}) et écrit i18n/<langue>.json ; `python3 status.py` = avancement.
Règles : adresse de politesse (vous → usted / Sie / Lei / você ou impersonnel / u) ; garder {0},{1}… tels quels (ordre libre) ;
pluriel : si le marqueur `x{1}` (« s ») ne fonctionne pas dans la langue, écrire `{1|singulier|pluriel}` (ex. it : `{0} giorn{1|o|i}`) ;
un marqueur d'accord après adjectif/participe se supprime ; garder Lago, Stripe, WalletWallet, EmailJS, Firebase, Odoo, SIRET, NF 525 ;
garder « · », « → », « … », « € », « % », la ponctuation de fin ; apostrophe ’ ; ne jamais traduire ce qui est entre {…}.
Glossaire (fr → es / it / pt-PT / de / nl) :
caisse → caja / cassa / caixa / Kasse / kassa ; ticket → ticket / scontrino / talão / Beleg / bon ; clôture → cierre / chiusura / fecho / Abschluss / afsluiting ;
avoir → abono / nota di credito / nota de crédito / Gutschrift / creditnota ; séance → sesión / sessione / sessão / Session / sessie ;
créneau → franja / fascia oraria / período / Zeitfenster / tijdslot ; sauteur → saltador / saltatore / saltador / Springer / springer ;
bracelet → pulsera / braccialetto / pulseira / Armband / polsbandje ; carnet (de séances) → bono / tessera / caderneta / Mehrfachkarte / strippenkaart ;
planning → planning / planning / planeamento / Dienstplan (équipe) · Kalender (réservations) / planning ; équipe → equipo / squadra / equipa / Team / team ;
employé → empleado / dipendente / colaborador / Mitarbeiter / medewerker ; réservation → reserva / prenotazione / reserva / Reservierung / reservering ;
acompte → anticipo / acconto / sinal / Anzahlung / aanbetaling ; fidélité → fidelización / fedeltà / fidelização / Treue / loyaliteit ; congés payés → vacaciones / ferie / férias / Urlaub / verlof ;
parc → parque / parco / parque / Park / park ; carte cadeau → tarjeta regalo / carta regalo / cartão-presente / Geschenkkarte / cadeaukaart ; code promo → código promocional / codice promozionale / código promocional / Aktionscode / actiecode ;
devis → presupuesto / preventivo / orçamento / Angebot / offerte ; contrôle quotidien → control diario / controllo giornaliero / controlo diário / Tageskontrolle / dagelijkse controle ; maintenance → mantenimiento / manutenzione / manutenção / Wartung / onderhoud ;
établissement → establecimiento / esercizio / estabelecimento / Betrieb / bedrijf ; administrateur → administrador / amministratore / administrador / Administrator / beheerder ; opérateur → operador / operatore / operador / Bediener / medewerker ;
Paramètres → Ajustes / Impostazioni / Definições / Einstellungen / Instellingen ; Statistiques → Estadísticas / Statistiche / Estatísticas / Statistiken / Statistieken ; Clients → Clientes / Clienti / Clientes / Kunden / Klanten.
