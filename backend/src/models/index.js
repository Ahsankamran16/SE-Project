module.exports = function createModels(db) {
  return {
    users: require('./users')(db),
    applications: require('./applications')(db),
    documents: require('./documents')(db),
    payments: require('./payments')(db),
    scoring: require('./scoring')(db),
    reports: require('./reports')(db),
    assessments: require('./assessments')(db),
    aiDrafts: require('./aiDrafts')(db),
    dashboard: require('./dashboard')(db),
    db,
  };
};
