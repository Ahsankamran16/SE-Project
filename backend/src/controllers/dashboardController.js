function get(req, res) {
  const { models, config } = req.app.locals;
  const { role, id } = req.user;
  const data = role === 'customer' ? models.dashboard.customer(id)
    : role === 'reviewer' ? models.dashboard.reviewer(id)
    : models.dashboard.owner(config.assessmentFeeCents);
  res.json({ role, dashboard: data });
}

module.exports = { get };
