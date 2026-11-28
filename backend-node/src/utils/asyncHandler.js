// Express 4 ne capte pas automatiquement le rejet d'une promesse dans un
// handler async : sans ce wrapper, une erreur (ex. DB indisponible) fait
// planter tout le process Node au lieu de renvoyer une réponse 500 propre.
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

module.exports = { asyncHandler };
