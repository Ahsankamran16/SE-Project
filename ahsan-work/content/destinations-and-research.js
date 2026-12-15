// REFERENCE COPY from Ahsan's WayPoint app (Ahsankamranworking/app/server.js, lines 7-8, 10 and 17).
// Task T-A2: destinations, scoring factors, default weights, official research links and steps.
// Not wired into our backend. It uses a different scoring model (5 factors) from backend/src/config/seed.js.
// Illustrative data only, not immigration advice.

// DEST row format: [name, cost, jobs, language, safety, visa, minExperienceYears, minSavingsUSD]
// Illustrative data only, not immigration advice. Factors are 0-100 (higher is better).
const DEST=[['Canada (Express Entry)',45,75,95,85,60,2,12000],['Germany (Skilled Worker)',60,80,45,80,70,2,11000],['Australia (Skilled Visa)',40,78,95,85,50,3,15000],['UAE (Work Visa)',55,75,80,82,75,1,5000],['Portugal (Job Seeker)',75,50,40,88,65,0,6000],['Malaysia (Employment Pass)',90,55,75,70,70,3,4000]]
.map(([name,cost,jobs,language,safety,visa,minExp,minSavings])=>({name,f:{cost,jobs,language,safety,visa},minExp,minSavings}));
const FACTORS=['cost','jobs','language','safety','visa'];
// Default weights: taken from his server.js line 11 (the initial db object), written here as a constant.
const DEFAULT_WEIGHTS={cost:20,jobs:30,language:15,safety:15,visa:20};

// Official starting points for the reviewer to verify current rules.
// RESEARCH row format: Destination: [official URL, step 1, step 2, step 3]
const RESEARCH={Canada:['https://www.canada.ca/en/immigration-refugees-citizenship.html','Check eligibility','Language test and credential assessment','Create profile and await invitation'],Germany:['https://www.make-it-in-germany.com/en/','Check qualification recognition','Secure a job offer or job-search route','Apply for the visa'],Australia:['https://immi.homeaffairs.gov.au/','Check occupation list','Skills assessment and language test','Submit expression of interest'],UAE:['https://u.ae/en','Secure an employer offer','Attest qualifications','Employer requests work permit'],Portugal:['https://vistos.mne.gov.pt/en/','Check visa category','Show funds and accommodation','Apply at consulate'],Malaysia:['https://esd.imi.gov.my/','Secure an employer offer','Employer registers and applies','Collect pass']};
