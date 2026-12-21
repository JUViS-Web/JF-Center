const $ = s => document.querySelector(s);
const safe = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const severities={critical:"Kritisch",high:"Hoch",medium:"Mittel",low:"Niedrig"};
const statuses={reported:"Gemeldet",confirmed:"Bestätigt",in_progress:"In Bearbeitung",fixed:"Behoben",tested:"Getestet",closed:"Geschlossen"};
const dateLabel=v=>v?new Date(v).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"}):"—";
const canWrite=role=>["main_admin","admin","developer"].includes(role);

export function initBugs(supabase,developer,session){
 const state={bugs:[],programs:[],developers:[]};
 const canEdit=canWrite(developer.role);
 const notice=(message,type="info")=>{const el=$("#bug-notice");el.textContent=message;el.dataset.type=type;el.hidden=!message;};
 const programName=id=>state.programs.find(p=>p.id===id)?.name||"Unbekannt";
 const developerName=id=>{const d=state.developers.find(x=>x.id===id);return d?([d.first_name,d.last_name].filter(Boolean).join(" ")||d.username||d.email):"Nicht zugewiesen";};

 function render(){
  const term=$("#bug-search").value.trim().toLowerCase(),program=$("#bug-program-filter").value,severity=$("#bug-severity-filter").value,status=$("#bug-status-filter").value;
  const rows=state.bugs.filter(b=>(!term||(b.title+" "+(b.description||"")+" "+(b.error_code||"")).toLowerCase().includes(term))&&(!program||b.program_id===program)&&(!severity||b.severity===severity)&&(!status||b.status===status));
  const body=$("#bug-table-body");
  if(!rows.length)body.innerHTML='<tr><td colspan="8" class="table-empty">Keine passenden Fehler vorhanden.</td></tr>';
  else body.innerHTML=rows.map(b=>'<tr><td><div class="bug-title-cell"><strong>'+safe(b.title)+'</strong><small>'+(b.error_code?'Fehlercode: '+safe(b.error_code):'')+(b.program_version?' · Version '+safe(b.program_version):'')+'</small></div></td><td>'+safe(programName(b.program_id))+'</td><td><span class="bug-tag severity-'+safe(b.severity)+'">'+safe(severities[b.severity]||b.severity)+'</span></td><td><span class="bug-tag status-'+safe(b.status)+'">'+safe(statuses[b.status]||b.status)+'</span></td><td>'+ (b.source==="automatic"?"Automatisch":"Manuell")+'</td><td>'+Number(b.occurrence_count||1)+'</td><td>'+dateLabel(b.last_seen_at)+'</td><td>'+(canEdit?'<button class="row-action" data-edit-bug="'+b.id+'">Bearbeiten</button>':'—')+'</td></tr>').join("");
  const open=state.bugs.filter(b=>!["fixed","tested","closed"].includes(b.status)).length;
  $("#bug-summary").innerHTML='<span><strong>'+state.bugs.length+'</strong> Fehler gesamt</span><span><strong>'+open+'</strong> offen / aktiv</span><span><strong>'+state.bugs.filter(b=>b.severity==="critical").length+'</strong> kritisch</span><span><strong>'+state.bugs.filter(b=>b.source==="automatic").length+'</strong> automatisch erkannt</span>';
  $("#bug-count").textContent=rows.length+" Fehler angezeigt";
 }
 async function load(){
  notice("");
  const [bugs,programs,developers]=await Promise.all([
   supabase.from("jfc_bugs").select("id,program_id,title,description,error_code,severity,status,source,program_version,fingerprint,occurrence_count,first_seen_at,last_seen_at,assigned_developer_id,created_at,updated_at").order("last_seen_at",{ascending:false}),
   supabase.from("jfc_programs").select("id,name").order("name"),
   supabase.from("jfc_developers").select("id,first_name,last_name,username,email").eq("status","active").order("first_name")
  ]);
  const error=bugs.error||programs.error||developers.error;
  if(error){notice("Die Fehler konnten nicht geladen werden: "+error.message,"error");$("#bug-table-body").innerHTML='<tr><td colspan="8" class="table-empty">Fehler beim Laden der Fehlerverwaltung.</td></tr>';return;}
  state.bugs=bugs.data||[];state.programs=programs.data||[];state.developers=developers.data||[];
  $("#bug-program-filter").innerHTML='<option value="">Alle Programme</option>'+state.programs.map(p=>'<option value="'+p.id+'">'+safe(p.name)+'</option>').join("");
  render();
 }
 function openEditor(bug=null){
  if(!canEdit)return;
  const overlay=document.createElement("div");overlay.className="modal-backdrop";
  overlay.innerHTML='<section class="bug-modal" role="dialog" aria-modal="true" aria-labelledby="bug-modal-title"><div class="modal-heading"><h2 id="bug-modal-title">'+(bug?"Fehler bearbeiten":"Fehler erfassen")+'</h2><button class="modal-close" type="button" data-close>×</button></div><form id="bug-form"><div class="bug-form-grid"><label class="wide">Fehlertitel *<input name="title" maxlength="180" required value="'+safe(bug?.title||'')+'" placeholder="Fehler kurz beschreiben"></label><label>Programm *<select name="program_id" required><option value="">Programm auswählen</option>'+state.programs.map(p=>'<option value="'+p.id+'" '+(bug?.program_id===p.id?'selected':'')+'>'+safe(p.name)+'</option>').join("")+'</select></label><label>Schweregrad<select name="severity">'+Object.entries(severities).map(([v,l])=>'<option value="'+v+'" '+((bug?.severity||"medium")===v?'selected':'')+'>'+l+'</option>').join("")+'</select></label><label>Status<select name="status">'+Object.entries(statuses).map(([v,l])=>'<option value="'+v+'" '+((bug?.status||"reported")===v?'selected':'')+'>'+l+'</option>').join("")+'</select></label><label>Zuständiger Entwickler<select name="assigned_developer_id"><option value="">Nicht zugewiesen</option>'+state.developers.map(d=>'<option value="'+d.id+'" '+(bug?.assigned_developer_id===d.id?'selected':'')+'>'+safe([d.first_name,d.last_name].filter(Boolean).join(" ")||d.username||d.email)+'</option>').join("")+'</select></label><label>Fehlercode<input name="error_code" maxlength="120" value="'+safe(bug?.error_code||'')+'" placeholder="z. B. API_500"></label><label>Programmversion<input name="program_version" maxlength="60" value="'+safe(bug?.program_version||'')+'" placeholder="z. B. 1.2.0"></label><label class="wide">Beschreibung<textarea name="description" maxlength="8000" placeholder="Reproduktionsschritte, erwartetes und tatsächliches Verhalten …">'+safe(bug?.description||'')+'</textarea></label><label>Quelle<select name="source" '+(bug?'disabled':'')+'><option value="manual">Manuell</option><option value="automatic">Automatisch</option></select></label><label>Vorkommen<input name="occurrence_count" type="number" min="1" step="1" value="'+Number(bug?.occurrence_count||1)+'" '+(bug?'':'disabled')+'></label></div><div class="modal-actions"><button type="button" class="secondary-button" data-close>Abbrechen</button><button type="submit" class="primary-button compact-button">Speichern</button></div></form></section>';
  document.body.append(overlay);
  const close=()=>overlay.remove();overlay.querySelectorAll("[data-close]").forEach(x=>x.addEventListener("click",close));overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
  const form=overlay.querySelector("#bug-form");
  form.addEventListener("submit",async e=>{
   e.preventDefault();const d=Object.fromEntries(new FormData(form).entries());
   const payload={title:d.title.trim(),program_id:d.program_id,description:d.description.trim()||null,error_code:d.error_code.trim()||null,severity:d.severity,status:d.status,assigned_developer_id:d.assigned_developer_id||null,program_version:d.program_version.trim()||null,updated_at:new Date().toISOString()};
   if(bug){payload.occurrence_count=Math.max(1,Number(d.occurrence_count)||1);}
   const button=form.querySelector('[type="submit"]');button.disabled=true;button.textContent="Speichert …";
   const result=bug?await supabase.from("jfc_bugs").update(payload).eq("id",bug.id):await supabase.from("jfc_bugs").insert({...payload,source:"manual"});
   if(result.error){notice("Speichern fehlgeschlagen: "+result.error.message,"error");button.disabled=false;button.textContent="Erneut versuchen";return;}
   close();notice(bug?"Fehler wurde aktualisiert.":"Fehler wurde erfasst.","success");await load();
  });
 }
 $("#new-bug-button").hidden=!canEdit;
 $("#new-bug-button").addEventListener("click",()=>openEditor());
 ["#bug-search","#bug-program-filter","#bug-severity-filter","#bug-status-filter"].forEach(s=>$(s).addEventListener(s==="#bug-search"?"input":"change",render));
 $("#bug-table-body").addEventListener("click",e=>{const b=e.target.closest("[data-edit-bug]");if(b)openEditor(state.bugs.find(x=>x.id===b.dataset.editBug));});
 load();
}
