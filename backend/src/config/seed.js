const bcrypt = require('bcryptjs');

// ILLUSTRATIVE seed data for development and demo only.
// Requirement values are simplified approximations, NOT official immigration criteria.
// Ahsan (T-A2) owns the real destination/criteria content; edit this file or use the score config page.
const CRITERIA = [
  { key: 'age', label: 'Age', weight: 15 },
  { key: 'education', label: 'Education', weight: 20 },
  { key: 'experience', label: 'Work experience', weight: 20 },
  { key: 'language', label: 'Language', weight: 20 },
  { key: 'funds', label: 'Settlement funds', weight: 10 },
  { key: 'occupation', label: 'Occupation in demand', weight: 15 },
];

const mk = (country, name, description, r) => ({ country, name, description, requirements: r });
const PATHWAYS = [
  mk('Canada', 'Express Entry (Skilled Worker)', 'Points-based permanent residence for skilled workers.',
    { ideal_age: [20, 35], education: 'bachelor', experience_years: 3, language: 'advanced', funds_usd: 14000,
      in_demand: ['software', 'engineer', 'nurse', 'physician', 'electrician', 'data', 'accountant'] }),
  mk('Australia', 'Skilled Independent Visa', 'Points-tested permanent visa for skilled occupations.',
    { ideal_age: [25, 32], education: 'bachelor', experience_years: 3, language: 'advanced', funds_usd: 15000,
      in_demand: ['engineer', 'nurse', 'software', 'it', 'teacher', 'accountant', 'electrician'] }),
  mk('Germany', 'Skilled Worker / Opportunity Card', 'Residence for qualified professionals and job seekers.',
    { ideal_age: [21, 40], education: 'diploma', experience_years: 2, language: 'intermediate', funds_usd: 12000,
      in_demand: ['engineer', 'it', 'software', 'nurse', 'electrician', 'mechanic'] }),
  mk('United Kingdom', 'Skilled Worker Visa', 'Employer-sponsored route for eligible occupations.',
    { ideal_age: [20, 45], education: 'bachelor', experience_years: 2, language: 'advanced', funds_usd: 2000,
      in_demand: ['software', 'nurse', 'engineer', 'doctor', 'teacher', 'chef'] }),
  mk('Netherlands', 'Highly Skilled Migrant', 'Sponsored residence for highly skilled professionals.',
    { ideal_age: [25, 45], education: 'bachelor', experience_years: 3, language: 'intermediate', funds_usd: 8000,
      in_demand: ['software', 'engineer', 'data', 'researcher', 'finance'] }),
  mk('New Zealand', 'Skilled Migrant Category', 'Points-based residence for skilled workers.',
    { ideal_age: [25, 45], education: 'bachelor', experience_years: 3, language: 'advanced', funds_usd: 10000,
      in_demand: ['engineer', 'nurse', 'teacher', 'software', 'electrician'] }),
  mk('Ireland', 'Critical Skills Employment Permit', 'Work permit for roles on the critical skills list.',
    { ideal_age: [25, 45], education: 'bachelor', experience_years: 2, language: 'advanced', funds_usd: 5000,
      in_demand: ['software', 'engineer', 'data', 'doctor', 'nurse', 'finance'] }),
  mk('United Arab Emirates', 'Skilled Residence (Green Visa)', 'Self-sponsored residence for skilled professionals.',
    { ideal_age: [25, 50], education: 'bachelor', experience_years: 5, language: 'intermediate', funds_usd: 20000,
      in_demand: ['engineer', 'software', 'doctor', 'executive', 'entrepreneur'] }),
];

const DEMO_USERS = [
  { name: 'Demo Customer', email: 'customer@demo.com', role: 'customer' },
  { name: 'Demo Reviewer', email: 'reviewer@demo.com', role: 'reviewer' },
  { name: 'Demo Owner', email: 'owner@demo.com', role: 'business_owner' },
];
const DEMO_PASSWORD = 'Password123!';

function seedDefaults(db, config) {
  const count = (t) => db.prepare(`SELECT COUNT(*) c FROM ${t}`).get().c;
  if (count('score_criteria') === 0) {
    const ins = db.prepare('INSERT INTO score_criteria(key,label,weight) VALUES (?,?,?)');
    for (const c of CRITERIA) ins.run(c.key, c.label, c.weight);
  }
  if (count('pathways') === 0) {
    const ins = db.prepare('INSERT INTO pathways(country,name,description,requirements_json) VALUES (?,?,?,?)');
    for (const p of PATHWAYS) ins.run(p.country, p.name, p.description, JSON.stringify(p.requirements));
  }
  if (config.seedDemo && count('users') === 0) {
    const hash = bcrypt.hashSync(DEMO_PASSWORD, 10);
    const ins = db.prepare('INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,?)');
    for (const u of DEMO_USERS) ins.run(u.name, u.email, hash, u.role);
  }
}

module.exports = { seedDefaults, DEMO_USERS, DEMO_PASSWORD };
