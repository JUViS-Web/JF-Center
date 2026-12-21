const $=s=>document.querySelector(s);
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const releaseStatuses={development:"Entwicklung",internal_testing:"Interner Test",beta:"Beta",approved:"Freigegeben",published:"Veröffentlicht",withdrawn:"Zurückgezogen"};
const dateLabel=v=>v?new Date(v+"T00:00:00").toLocaleDateString("de-DE"):"—";
const canWrite=role=>["main_admin","admin","developer"].includes(role);

export function initReleases(supabase,developer,session){
 const state={releases:[],programs:[],developers:[]},canEdit=canWrite(developer.role);
 const notice=(message,type="info")=>{const el=$("#release-notice");el.textContent=message;el.dataset.type=type;el.hidden=!message;};
 const programName=id=>state.programs.find(p=>p.id===id)?.name||"Unbekannt";
 const developerName=id=>{const d=state.developers.find(x=>x.id===id);return d?([d.first_name,d.last_name].filter(Boolean).join(" ")||d.username||d.email):"Nicht zugewiesen";};
 function render(){
  const term=$("#release-search").value.trim().toLowerCase(),program=$("#release-program-filter").value,status=$("#release-status-filter").value;
  const rows=state.releases.filter(r=>(!term||(r.version+" "+(r.description||"")+" "+(r.changelog||"")).toLowerCase().includes(term))&&(!program||r.program_id===program)&&(!status||r.status===status));
  const body=$("#release-table-body");
  if(!rows.length)body.innerHTML='<tr><td colspan="6" class="table-empty">Keine passenden Releases vorhanden.</td></tr>';
  else body.innerHTML=rows.map(r=>'<tr><td><div class="release-version-cell"><strong>'+safe(r.version)+'</strong><small>'+(r.description?safe(r.description):"Keine Beschreibung")+'</small></div></td><td>'+safe(programName(r.program_id))+'</td><td><span class="release-tag status-'+safe(r.status)+'">'+safe(releaseStatuses[r.status]||r.status)+'</span></td><td>'+dateLabel(r.release_date)+'</td><td>'+safe(developerName(r.responsible_developer_id))+'</td><td>'+(canEdit?'<button class="row-action" data-edit-release="'+r.id+'">Bearbeiten</button>':'—')+'</td></tr>').join("");
  $("#release-summary").innerHTML='<span><strong>'+state.releases.length+'</strong> Versionen gesamt</span><span><strong>'+state.releases.filter(r=>r.status==="published").length+'</strong> veröffentlicht</span><span><strong>'+state.releases.filter(r=>r.status==="beta").length+'</strong> Beta</span><span><strong>'+state.releases.filter(r=>["development","internal_testing"].includes(r.status)).length+'</strong> in Entwicklung / Test</span>';
  $("#release-count").textContent=rows.length+" Releases angezeigt";
 }
 async function load(){
  notice("");
  const [releases,programs,developers]=await Promise.all([
   supabase.from("jfc_releases").select("id,program_id,version,release_date,status,description,changelog,download_url,update_info,responsible_developer_id,created_at,updated_at").order("release_date",{ascending:false,nullsFirst:false}).order("created_at",{ascending:false}),
   supabase.from("jfc_programs").select("id,name").order("name"),
   supabase.from("jfc_developers").select("id,first_name,last_name,username,email").eq("status","active").order("first_name")
  ]);
  const error=releases.error||programs.error||developers.error;
  if(error){notice("Die Releases konnten nicht geladen werden: "+error.message,"error");$("#release-table-body").innerHTML='<tr><td colspan="6" class="table-empty">Fehler beim Laden der Releaseverwaltung.</td></tr>';return;}
  state.releases=releases.data||[];state.programs=programs.data||[];state.developers=developers.data||[];
  $("#release-program-filter").innerHTML='<option value="">Alle Programme</option>'+state.programs.map(p=>'<option value="'+p.id+'">'+safe(p.name)+'</option>').join("");
  render();
 }
 function openEditor(release=null){
  if(!canEdit)return;
  const overlay=document.createElement("div");overlay.className="modal-backdrop";
  overlay.innerHTML='<section class="release-modal" role="dialog" aria-modal="true" aria-labelledby="release-modal-title"><div class="modal-heading"><h2 id="release-modal-title">'+(release?"Release bearbeiten":"Neues Release anlegen")+'</h2><button class="modal-close" type="button" data-close>×</button></div><form id="release-form"><div class="release-form-grid"><label>Programm *<select name="program_id" required><option value="">Programm auswählen</option>'+state.programs.map(p=>'<option value="'+p.id+'" '+(release?.program_id===p.id?'selected':'')+'>'+safe(p.name)+'</option>').join("")+'</select></label><label>Versionsnummer *<input name="version" maxlength="60" required value="'+safe(release?.version||"")+'" placeholder="z. B. 1.0.0"></label><label>Status<select name="status">'+Object.entries(releaseStatuses).map(([v,l])=>'<option value="'+v+'" '+((release?.status||"development")===v?'selected':'')+'>'+l+'</option>').join("")+'</select></label><label>Veröffentlichungsdatum<input name="release_date" type="date" value="'+safe(release?.release_date||"")+'"></label><label class="wide">Verantwortlicher Entwickler<select name="responsible_developer_id"><option value="">Nicht zugewiesen</option>'+state.developers.map(d=>'<option value="'+d.id+'" '+(release?.responsible_developer_id===d.id?'selected':'')+'>'+safe([d.first_name,d.last_name].filter(Boolean).join(" ")||d.username||d.email)+'</option>').join("")+'</select></label><label class="wide">Beschreibung<textarea name="description" maxlength="4000" placeholder="Worum handelt es sich bei diesem Release?">'+safe(release?.description||"")+'</textarea></label><label class="wide">Changelog<textarea name="changelog" maxlength="12000" placeholder="Änderungen, neue Funktionen, Fehlerbehebungen …">'+safe(release?.changelog||"")+'</textarea></label><label class="wide">Download-URL<input name="download_url" type="url" maxlength="2000" value="'+safe(release?.download_url||"")+'" placeholder="https://…"></label><label class="wide">Update-Informationen<textarea name="update_info" maxlength="5000" placeholder="Hinweise zur Aktualisierung, Voraussetzungen oder Installationsschritte …">'+safe(release?.update_info||"")+'</textarea></label></div><div class="modal-actions"><button type="button" class="secondary-button" data-close>Abbrechen</button><button type="submit" class="primary-button compact-button">Speichern</button></div></form></section>';
  document.body.append(overlay);
  const close=()=>overlay.remove();overlay.querySelectorAll("[data-close]").forEach(x=>x.addEventListener("click",close));overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
  const form=overlay.querySelector("#release-form");
  form.addEventListener("submit",async e=>{
   e.preventDefault();const d=Object.fromEntries(new FormData(form).entries());
   const payload={program_id:d.program_id,version:d.version.trim(),status:d.status,release_date:d.release_date||null,responsible_developer_id:d.responsible_developer_id||null,description:d.description.trim()||null,changelog:d.changelog.trim()||null,download_url:d.download_url.trim()||null,update_info:d.update_info.trim()||null,updated_at:new Date().toISOString()};
   const button=form.querySelector('[type="submit"]');button.disabled=true;button.textContent="Speichert …";
   const result=release?await supabase.from("jfc_releases").update(payload).eq("id",release.id):await supabase.from("jfc_releases").insert(payload);
   if(result.error){notice("Speichern fehlgeschlagen: "+result.error.message,"error");button.disabled=false;button.textContent="Erneut versuchen";return;}
   close();notice(release?"Release wurde aktualisiert.":"Release wurde angelegt.","success");await load();
  });
 }
 $("#new-release-button").hidden=!canEdit;
 $("#new-release-button").addEventListener("click",()=>openEditor());
 ["#release-search","#release-program-filter","#release-status-filter"].forEach(s=>$(s).addEventListener(s==="#release-search"?"input":"change",render));
 $("#release-table-body").addEventListener("click",e=>{const b=e.target.closest("[data-edit-release]");if(b)openEditor(state.releases.find(x=>x.id===b.dataset.editRelease));});
 load();
}
