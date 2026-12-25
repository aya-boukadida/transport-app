const jwt = require('jsonwebtoken');

// N'autorise que les utilisateurs connectés.
// Si aucun rôle n'est passé, tout utilisateur authentifié est accepté ;
// sinon, le rôle du jeton doit figurer dans `roles`.
module.exports = (...roles) => (req, res, next) => {
  const authHeader = String(req.headers.authorization || '').trim();
  const match = authHeader.match(/^Bearer\s+(.+)$/i);

  if (!match || !match[1]) {
    return res.status(401).json({ erreur: 'Connexion requise' });
  }

  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET manquant dans la configuration');
    return res.status(500).json({ erreur: 'Configuration JWT manquante sur le serveur' });
  }

  try {
    req.user = jwt.verify(match[1].trim(), process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ erreur: 'Jeton invalide ou expiré' });
  }

  const roleUtilisateur = req.user?.role;
  if (roles.length > 0 && !roles.includes(roleUtilisateur)) {
    return res.status(403).json({ erreur: 'Accès refusé' });
  }

  return next();
};