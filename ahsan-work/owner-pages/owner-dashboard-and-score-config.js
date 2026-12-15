// REFERENCE COPY from Ahsan's WayPoint app. Plain JavaScript (no React), single-file style.
// Task T-A3 (score configuration page) and T-A4 (owner dashboard).
// Not wired into our app. Our version would be React pages calling our Express API.

// ---- Server routes (Ahsankamranworking/app/server.js, lines 44-46) ----
// /api/config   owner only. GET weights, PUT weights (each 0-100, not all zero)
// /api/research owner only. GET/PUT dated research note per destination (note + YYYY-MM-DD required)
// /api/stats    owner only. totals, done, in process, awaiting customer, mock revenue, top picks
 if(url==='/api/config'){need('owner');if(m==='PUT'){const w={};for(const k of FACTORS){w[k]=Number(b[k]);if(!(w[k]>=0&&w[k]<=100))fail(400,'Weights must be 0-100')}if(!Object.values(w).some(Boolean))fail(400,'At least one weight must be above 0');db.weights=w;save()}return db.weights}
 if(url==='/api/research'){need('owner');if(m==='PUT'){const d=DEST.find(z=>z.name===b.name)||fail(400,'Unknown destination'),text=String(b.note||'').trim().slice(0,1000),checked=String(b.checked||'');if(!text||!/^\d{4}-\d{2}-\d{2}$/.test(checked))fail(400,'A note and the date checked are required');db.research[d.name]={note:text,checked};save()}return DEST.map(d=>({name:d.name,...note(d.name)}))}
 if(url==='/api/stats'){need('owner');const by={};db.apps.forEach(a=>by[a.status]=(by[a.status]||0)+1);const top={};db.apps.forEach(a=>a.options&&(top[a.options[0].name]=(top[a.options[0].name]||0)+1));const chosen={};db.apps.forEach(a=>a.choice&&(chosen[a.choice]=(chosen[a.choice]||0)+1));return{chosen,top,by,total:db.apps.length,done:by.APPROVED||0,inProcess:(by.SUBMITTED||0),awaitingCustomer:(by.DRAFT||0)+(by.PAID||0)+(by.RETURNED||0),mockRevenueUSD:db.apps.filter(a=>a.paid).length*49}}

// ---- Browser UI (Ahsankamranworking/app/public/app.js, lines 37-44) ----
  if(me.role==='owner'){const [st,w]=[await api('stats'),await api('config')];v.innerHTML='';
   const tile=(l,n)=>`<div class="tile">${l}<b>${n}</b></div>`;
   el(`<h2>Business dashboard</h2><div class="tiles">${tile('Total',st.total)}${tile('Done',st.done)}${tile('In review',st.inProcess)}${tile('Waiting on customer',st.awaitingCustomer)}${tile('Test revenue (USD)',st.mockRevenueUSD)}</div>`);
   const bars=(title,o)=>el(`<h2>${title}</h2>`+(Object.entries(o).map(([k,n])=>`<label>${esc(k)}: ${n}<meter max="${st.total}" value="${n}"></meter></label>`).join('')||'<p>No data yet. It appears once customers apply.</p>'));
   bars('Applications by status',st.by);bars('Most recommended first choice',st.top);bars('Countries customers chose',st.chosen);
   const s=el('<h2>Score configuration</h2><p>Relative weight of each factor (0-100). Applies to new submissions.</p>'+Object.entries(w).map(([k,n])=>field(k,k,n,'number')).join('')+btn('save','Save weights'));
   form(s,async(_,o)=>{await api('config',o,'PUT');render()});
   for(const n of await api('research')){const r=el(`<h3>Research: ${esc(n.name)}</h3><label>Summary from the official source<textarea name="note">${esc(n.note)}</textarea></label>${field('checked','Date checked',n.checked,'date')}${btn('r','Save research')}`);form(r,async(_,o)=>{await api('research',{name:n.name,...o},'PUT');render()})}return}
