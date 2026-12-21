let supabase;
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const roleLabels={main_admin:"Hauptadministrator",admin:"Administrator",developer:"Entwickler",support:"Support",observer:"Beobachter"};
const statusLabels={active:"Aktiv",blocked:"Gesperrt",disabled:"Deaktiviert",archived:"Archiviert"};
let developers=[],programs=[],modalMode="create",editingId=null,currentUserId=null;
function notice(message,type="info"){
 let el=$("#developer-notice");if(!el){el=document.createElement("div");el.id="developer-notice";el.className="inline-notice";$("#page-developers").prepend(el);}
 el.textContent=message;el.dataset.type=type;el.hidden=false;
}
function render(){
 const q=($("#developer-search")?.value||"").toLowerCase().trim(),status=$("#developer-filter")?.value||"";
 const rows=developers.filter(d=>(!status||d.status===status)&&(!q||[d.first_name,d.last_name,d.username,d.email].join(" ").toLowerCase().includes(q)));
 $("#developer-count").textContent=rows.length+" von "+developers.length+" Entwicklern";
 $("#developer-table-body").innerHTML=rows.length?rows.map(d=>{
  const assigned=(d.programs||[]).map(p=>p.name).filter(Boolean);
  const initials=((d.first_name||"")[0]||"") + ((d.last_name||"")[0]||"");
  return '<tr><td><div class="dev-person"><span class="dev-avatar">'+esc(initials.toUpperCase()||"JF")+'</span><span><strong>'+esc([d.first_name,d.last_name].filter(Boolean).join(" ")||"Ohne Namen")+'</strong><small>'+esc(d.last_login_at?"Zuletzt aktiv: "+new Date(d.last_login_at).toLocaleDateString("de-DE"):"Noch keine Anmeldung")+'</small></span></div></td><td>'+esc(d.username||"–")+'</td><td>'+esc(d.email)+'</td><td>'+esc(roleLabels[d.role]||d.role)+'</td><td><span class="developer-status status-'+esc(d.status)+'">'+esc(statusLabels[d.status]||d.status)+'</span></td><td><span class="assigned-programs">'+(assigned.length?esc(assigned.join(", ")):"Keine Zuweisung")+'</span></td><td class="table-actions"><button type="button" class="row-action" data-edit="'+d.id+'" '+(d.auth_user_id===currentUserId?'disabled title="Das aktuell angemeldete Hauptadministratorkonto ist hier geschützt." ':'')+'>Bearbeiten</button></td></tr>';
 }).join(""):'<tr><td colspan="7" class="table-empty">Keine passenden Entwickler gefunden.</td></tr>';
}
async function loadDevelopers(){
 $("#developer-table-body").innerHTML='<tr><td colspan="7" class="table-empty">Daten werden geladen …</td></tr>';
 const [{data:devs,error:devError},{data:progs,error:progError}] = await Promise.all([
  supabase.from("jfc_developers").select("id,auth_user_id,email,first_name,last_name,username,role,status,created_at,last_login_at").order("created_at"),
  supabase.from("jfc_programs").select("id,name,slug").order("name")
 ]);
 if(devError||progError){notice("Die Entwicklerdaten konnten nicht geladen werden: "+(devError?.message||progError?.message),"error");return;}
 developers=devs||[];programs=progs||[];
 const {data:assignments,error:assignError}=await supabase.from("jfc_developer_programs").select("developer_id,program_id");
 if(assignError){notice("Programmzuweisungen konnten nicht geladen werden.","error");return;}
 developers.forEach(d=>d.programs=(assignments||[]).filter(a=>a.developer_id===d.id).map(a=>programs.find(p=>p.id===a.program_id)).filter(Boolean));
 render();
}
function programChecks(selected=[]){
 return '<div class="program-check-grid">'+programs.map(p=>'<label class="program-check"><input type="checkbox" name="program_ids" value="'+p.id+'" '+(selected.includes(p.id)?"checked":"")+'><span>'+esc(p.name)+'</span></label>').join("")+'</div>';
}
function closeModal(){document.querySelector("#developer-modal")?.remove();editingId=null;}
function openModal(mode,developer=null){
 modalMode=mode;editingId=developer?.id||null;
 const selected=(developer?.programs||[]).map(p=>p.id);
 const isSelf=mode==="edit"&&developer?.auth_user_id===currentUserId;
 const roleField=mode==="edit"&&!isSelf
  ? '<label>Rolle<select name="role">'+["admin","developer","support","observer"].map(r=>'<option value="'+r+'" '+((developer?.role||"developer")===r?"selected":"")+'>'+roleLabels[r]+'</option>').join("")+'</select></label>'
  : (mode==="edit"?'<label>Rolle<input value="Hauptadministrator (geschützt)" disabled></label>':'<label>Rolle<select name="role">'+["admin","developer","support","observer"].map(r=>'<option value="'+r+'" '+(r==="developer"?"selected":"")+'>'+roleLabels[r]+'</option>').join("")+'</select></label>');
 const statusField=mode==="edit"&&!isSelf
  ? '<label>Status<select name="status">'+["active","blocked","disabled","archived"].map(s=>'<option value="'+s+'" '+(developer.status===s?"selected":"")+'>'+statusLabels[s]+'</option>').join("")+'</select></label>'
  : (mode==="edit"?'<label>Status<input value="Aktiv (geschützt)" disabled></label>':'');
 const modal=document.createElement("div");modal.id="developer-modal";modal.className="modal-backdrop";
 modal.innerHTML='<section class="developer-modal" role="dialog" aria-modal="true" aria-labelledby="developer-modal-title"><header class="modal-heading"><div><div class="eyebrow">ENTWICKLERKONTO</div><h2 id="developer-modal-title">'+(mode==="create"?"Neuen Entwickler anlegen":"Entwickler bearbeiten")+'</h2></div><button type="button" class="modal-close" aria-label="Schließen">×</button></header><form id="developer-form"><div class="modal-fields"><label>Vorname<input name="first_name" required maxlength="80" value="'+esc(developer?.first_name||"")+'"></label><label>Nachname<input name="last_name" required maxlength="80" value="'+esc(developer?.last_name||"")+'"></label><label>Benutzername<input name="username" maxlength="40" value="'+esc(developer?.username||"")+'" placeholder="Optional"></label><label>E-Mail-Adresse<input name="email" type="email" required '+(mode==="edit"?"disabled":"")+' value="'+esc(developer?.email||"")+'"></label>'+roleField+statusField+'</div><div class="modal-section-title">Programmzuweisungen</div>'+programChecks(selected)+'<p class="modal-hint">'+(mode==="create"?"Der Entwickler erhält eine Einladungs-E-Mail und legt darüber sein eigenes Passwort fest.":(isSelf?"Du kannst deine Profildaten und Programmzuweisungen bearbeiten. Hauptadministrator-Rolle und Kontostatus bleiben geschützt.":"Die Änderungen werden direkt im Entwicklerprofil gespeichert."))+'</p><div class="modal-actions"><button type="button" class="secondary-button" data-cancel>Abbrechen</button><button type="submit" class="primary-button compact-button">'+(mode==="create"?"Einladung senden":"Änderungen speichern")+'</button></div><p id="developer-form-message" class="form-message"></p></form></section>';
 document.body.append(modal);
 modal.querySelector(".modal-close").addEventListener("click",closeModal);
 modal.querySelector("[data-cancel]").addEventListener("click",closeModal);
 modal.addEventListener("click",e=>{if(e.target===modal)closeModal();});
 modal.querySelector("#developer-form").addEventListener("submit",submitDeveloper);
}
async function submitDeveloper(e){
 e.preventDefault();
 const form=e.currentTarget,button=form.querySelector('button[type="submit"]'),msg=$("#developer-form-message");
 const fd=new FormData(form),program_ids=[...form.querySelectorAll('input[name="program_ids"]:checked')].map(x=>x.value);
 const editing=modalMode==="edit"?developers.find(d=>d.id===editingId):null;
 const isSelf=!!editing&&editing.auth_user_id===currentUserId;
 const payload={first_name:String(fd.get("first_name")||"").trim(),last_name:String(fd.get("last_name")||"").trim(),username:String(fd.get("username")||"").trim()||null,role:String(fd.get("role")||editing?.role||"developer"),program_ids};
 button.disabled=true;button.textContent="Speichern …";msg.textContent="Änderungen werden verarbeitet …";
 try{
  if(modalMode==="create"){
   payload.email=String(fd.get("email")||"").trim().toLowerCase();
   const {data:{session}}=await supabase.auth.getSession();
   const {data,error}=await supabase.functions.invoke("jfc-create-developer",{body:payload,headers:{Authorization:"Bearer "+session.access_token}});
   if(error)throw error;
   if(data?.error)throw new Error(data.error);
   msg.textContent="Einladung wurde versendet.";notice("Entwicklerkonto angelegt. Die Einladung wurde versendet.","success");
  }else{
   const status=String(fd.get("status")||editing.status);
   const changes={first_name:payload.first_name,last_name:payload.last_name,username:payload.username,updated_at:new Date().toISOString()};
   if(!isSelf){changes.role=payload.role;changes.status=status;}
   const {error:updateError}=await supabase.from("jfc_developers").update(changes).eq("id",editingId);
   if(updateError)throw updateError;
   const {error:deleteError}=await supabase.from("jfc_developer_programs").delete().eq("developer_id",editingId);
   if(deleteError)throw deleteError;
   if(program_ids.length){const {error:insertError}=await supabase.from("jfc_developer_programs").insert(program_ids.map(program_id=>({developer_id:editingId,program_id})));if(insertError)throw insertError;}
   notice(isSelf?"Dein Profil und deine Programmzuweisungen wurden aktualisiert.":"Entwicklerprofil wurde aktualisiert.","success");
  }
  await loadDevelopers();closeModal();
 }catch(error){console.error(error);msg.textContent=error.message||"Speichern fehlgeschlagen.";msg.dataset.type="error";}
 finally{button.disabled=false;button.textContent=modalMode==="create"?"Einladung senden":"Änderungen speichern";}
}
export function initDevelopers(client,developer,session){
 supabase=client;
 currentUserId=session.user.id;
 $("#new-developer-button")?.addEventListener("click",()=>openModal("create"));
 $("#developer-search")?.addEventListener("input",render);
 $("#developer-filter")?.addEventListener("change",render);
 $("#developer-table-body")?.addEventListener("click",e=>{
  const btn=e.target.closest("[data-edit]");if(!btn)return;
  const dev=developers.find(d=>d.id===btn.dataset.edit);if(dev)openModal("edit",dev);
 });
 loadDevelopers();
}