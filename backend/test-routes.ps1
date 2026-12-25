# Teste les 10 routes restantes avec des donnees temporaires
$u = "http://localhost:3000"
$j = "application/json"
$script:ok = 0
$script:echec = 0

function Envoyer($methode, $chemin, $entetes, $corps) {
    $p = @{ Method = $methode; Uri = "$u$chemin"; ContentType = $j }
    if ($entetes) { $p.Headers = $entetes }
    if ($corps) { $p.Body = ($corps | ConvertTo-Json) }
    Invoke-RestMethod @p
}

function Connexion($email, $mdp) {
    $t = (Envoyer Post "/auth/login" $null @{ email = $email; mot_de_passe = $mdp }).token
    @{ Authorization = "Bearer $t" }
}

function Tester($nom, [scriptblock]$action, [scriptblock]$verifier) {
    try {
        $r = & $action
        if ($verifier -and -not (& $verifier $r)) { throw "reponse inattendue" }
        Write-Host "OK     $nom" -ForegroundColor Green
        $script:ok++
    } catch {
        $detail = $_.ErrorDetails.Message
        if (-not $detail) { $detail = $_.Exception.Message }
        Write-Host "ECHEC  $nom : $detail" -ForegroundColor Red
        $script:echec++
    }
}

$mdpAdmin = Read-Host "Mot de passe de admin@example.com (visible a l'ecran)"
$mdpPassager = Read-Host "Mot de passe de test@example.com (visible a l'ecran)"
$compte = "admin@example.com"
try {
    $h = Connexion $compte $mdpAdmin
    $compte = "test@example.com"
    $hp = Connexion $compte $mdpPassager
} catch {
    Write-Host "Connexion impossible pour $compte : $($_.ErrorDetails.Message) $($_.Exception.Message)" -ForegroundColor Red
    return
}
Clear-Host

$n = Get-Random -Minimum 1000 -Maximum 9999
$v = $null; $l = $null; $t = $null

try {
    # Donnees temporaires (routes deja testees)
    $vehicule = @{ immatriculation = "TMP-$n"; type = "bus"; numero = "TMP"; capacite = 30; statut = "actif" }
    $v = Envoyer Post "/vehicules" $h $vehicule
    $ligne = @{ code = "TMP-$n"; type = "bus"; station_depart_id = 1; station_arrivee_id = 2; tarif = 5; distance_km = 100 }
    $l = Envoyer Post "/lignes" $h $ligne
    $t = Envoyer Post "/horaires" $h @{ ligne_id = $l.id; vehicule_id = $v.id
        date_depart = "2027-01-10T08:00:00+01:00"; date_arrivee = "2027-01-10T10:00:00+01:00" }

    Tester "GET    /health" { Envoyer Get "/health" } { param($r) $r.status -eq "ok" }
    Tester "GET    /lignes" { Envoyer Get "/lignes" } { param($r) @($r).id -contains $l.id }
    Tester "GET    /rapports" { Envoyer Get "/rapports" $h }
    Tester "GET    /reservations/places/:horaireId" { Envoyer Get "/reservations/places/4" $hp } { param($r) $null -ne $r.places_prises }

    $vehicule.capacite = 35
    Tester "PUT    /vehicules/:id" { Envoyer Put "/vehicules/$($v.id)" $h $vehicule } { param($r) $r.capacite -eq 35 }
    $ligne.tarif = 6
    Tester "PUT    /lignes/:id" { Envoyer Put "/lignes/$($l.id)" $h $ligne } { param($r) [decimal]$r.tarif -eq 6 }
    Tester "PUT    /horaires/:id" { Envoyer Put "/horaires/$($t.id)" $h @{ statut = "annule" } } { param($r) $r.statut -eq "annule" }

    # Suppression dans cet ordre : horaire, ligne, vehicule
    Tester "DELETE /horaires/:id" { Envoyer Delete "/horaires/$($t.id)" $h }
    Tester "DELETE /lignes/:id" { Envoyer Delete "/lignes/$($l.id)" $h }
    Tester "DELETE /vehicules/:id" { Envoyer Delete "/vehicules/$($v.id)" $h }
} catch {
    Write-Host "Preparation impossible : $($_.ErrorDetails.Message) $($_.Exception.Message)" -ForegroundColor Red
} finally {
    # Nettoyage si une etape a echoue
    if ($t) { try { Envoyer Delete "/horaires/$($t.id)" $h | Out-Null } catch {} }
    if ($l) { try { Envoyer Delete "/lignes/$($l.id)" $h | Out-Null } catch {} }
    if ($v) { try { Envoyer Delete "/vehicules/$($v.id)" $h | Out-Null } catch {} }
}

Write-Host "`nReussis : $script:ok / 10    Echecs : $script:echec"
