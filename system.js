const $=s=>document.querySelector(s);
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=v=>v?new Date(v).toLocaleString("de-DE",{dateStyle:"short",timeStyle:"short"}):"—";
const bytes=v=>v==null?"—":v<1024?v+" B":v<1048576?(v/1024).toFixed(1)+" KB":v<1073741824?(v/1048576).toFixed(1)+" MB":(v/1073741824).toFixed(2)+" GB";
const statusLabel={pending:"Ausstehend",running:"Läuft",completed:"Abgeschlossen",failed:"Fehlgeschlagen",restored:"Wiederhergestellt"};
const levelLabel={info:"Information",warning:"Warnung",critical:"Kritisch"};
let db,developer,programs=[],backups=[],logs=[],monitorBusy=false;
function notice(id,message,type="info"){const el=$(id);if(!el)return;el.hidden=!message;el.dataset.type=type;el.textContent=message||"";}
async function writeLog(level,eventType,message,programId=null,details={}){try{await db.from("jfc_system_logs").insert({program_id:programId,level,source:"JF Center",event_type:eventType,message,details});}catch(e){console.warn("Systemprotokoll konnte nicht ergänzt werden:",e);}}
function programName(id){return programs.find(p=>p.id===id)?.name||"—";}
function fillProgramSelect(selector,includeAll=false){const el=$(selector);if(!el)return;const first=includeAll?'<option value="">Alle Programme</option>':'<option value="">Programm auswählen</option>';el.innerHTML=first+programs.map(p=>'<option value="'+safe(p.id)+'">'+safe(p.name)+'</option>').join("");}
async function loadPrograms(){const {data,error}=await db.from("jfc_programs").select("id,name,slug,status").order("name");if(error)throw error;programs=data||[];fillProgramSelect("#backup-program");fillProgramSelect("#backup-program-filter",true);fillProgramSelect("#logs-program-filter",true);}
async function monitor(){
 if(monitorBusy)return;monitorBusy=true;const btn=$("#monitor-refresh");if(btn)btn.disabled=true;
 $("#monitor-status-grid").innerHTML='<article class="system-status-card"><span class="system-status-dot pending"></span><div><strong>Prüfung läuft</strong><small>Verbindungen und Daten werden geprüft …</small></div></article>';
 const checks=[["Datenbankverbindung",()=>db.from("jfc_programs").select("id",{count:"exact",head:true})],["Aufgabenverwaltung",()=>db.from("jfc_tasks").select("id",{count:"exact",head:true})],["Fehlerverwaltung",()=>db.from("jfc_bugs").select("id",{count:"exact",head:true})],["Supportsystem",()=>db.from("jfc_support_tickets").select("id",{count:"exact",head:true})],["Backup-Verzeichnis",()=>db.from("jfc_backups").select("id",{count:"exact",head:true})],["Systemprotokoll",()=>db.from("jfc_system_logs").select("id",{count:"exact",head:true})]];
 const results=await Promise.all(checks.map(async([label,run])=>{try{const {count,error}=await run();return {label,ok:!error,count,error:error?.message};}catch(e){return {label,ok:false,error:e.message};}}));
 const ok=results.every(x=>x.ok);
 $("#monitor-status-grid").innerHTML=results.map(x=>'<article class="system-status-card"><span class="system-status-dot '+(x.ok?"ok":"error")+'"></span><div><strong>'+safe(x.label)+'</strong><small>'+(x.ok?"Erreichbar · "+(x.count??0)+" Datensätze":"Fehler · "+safe(x.error||"Verbindung fehlgeschlagen"))+'</small></div><span class="system-state">'+(x.ok?"OK":"Fehler")+'</span></article>').join("");
 $("#monitor-last-check").textContent="Letzte Prüfung: "+date(new Date().toISOString());
 const {data:progData,error:progError}=await db.from("jfc_programs").select("id,name,status").order("name");
 if(progError)$("#monitor-program-body").innerHTML='<tr><td colspan="5" class="table-empty">Programmstatus konnte nicht geladen werden: '+safe(progError.message)+'</td></tr>';
 else{
  const rows=await Promise.all((progData||[]).map(async p=>{
   const specs=[db.from("jfc_tasks").select("id",{count:"exact",head:true}).eq("program_id",p.id).neq("status","done"),db.from("jfc_bugs").select("id",{count:"exact",head:true}).eq("program_id",p.id).not("status","in",'("fixed","tested","closed")'),db.from("jfc_support_tickets").select("id",{count:"exact",head:true}).eq("program_id",p.id).not("status","in",'("solved","closed")')];
   const vals=await Promise.all(specs);return '<tr><td><strong>'+safe(p.name)+'</strong></td><td><span class="system-pill">'+safe(p.status||"Unbekannt")+'</span></td>'+vals.map(v=>'<td>'+(v.error?"—":v.count??0)+'</td>').join("")+'</tr>';
  }));
  $("#monitor-program-body").innerHTML=rows.join("")||'<tr><td colspan="5" class="table-empty">Keine Programme registriert.</td></tr>';
 }
 notice("#monitor-notice",ok?"Alle geprüften Datenbankbereiche sind erreichbar.":"Mindestens eine Datenbankabfrage ist fehlgeschlagen.",ok?"success":"error");monitorBusy=false;if(btn)btn.disabled=false;
}
function renderBackups(){
 const filtered=backups.filter(b=>(!$("#backup-program-filter").value||b.program_id===$("#backup-program-filter").value)&&(!$("#backup-status-filter").value||b.status===$("#backup-status-filter").value));
 $("#backup-count").textContent=filtered.length+" Einträge";
 $("#backup-table-body").innerHTML=filtered.map(b=>'<tr><td>'+date(b.created_at)+'</td><td>'+safe(programName(b.program_id))+'</td><td>'+safe(b.backup_type==="scheduled"?"Geplant":"Manuell")+'</td><td><select class="backup-row-status" data-id="'+safe(b.id)+'">'+Object.entries(statusLabel).map(([v,l])=>'<option value="'+v+'" '+(b.status===v?"selected":"")+'>'+l+'</option>').join("")+'</select></td><td><input class="backup-row-reference" data-id="'+safe(b.id)+'" value="'+safe(b.storage_reference||"")+'" placeholder="Speicherreferenz"></td><td>'+bytes(b.size_bytes)+'</td><td>'+safe(b.notes||"—")+'</td><td><button class="row-action backup-save" data-id="'+safe(b.id)+'" type="button">Speichern</button></td></tr>').join("")||'<tr><td colspan="8" class="table-empty">Keine Backup-Einträge vorhanden.</td></tr>';
}
async function loadBackups(){
 if(!["main_admin","admin"].includes(developer.role)){notice("#backup-notice","Für die Backupverwaltung ist eine Administratorrolle erforderlich.","error");$("#new-backup-button").hidden=true;return;}
 const {data,error}=await db.from("jfc_backups").select("id,program_id,backup_type,status,storage_reference,size_bytes,checksum,started_at,completed_at,created_at,notes").order("created_at",{ascending:false});
 if(error){notice("#backup-notice","Backups konnten nicht geladen werden: "+error.message,"error");return;}backups=data||[];renderBackups();
}
async function createBackup(e){
 e.preventDefault();const programId=$("#backup-program").value;if(!programId){notice("#backup-notice","Bitte ein Programm auswählen.","error");return;}
 const payload={program_id:programId,backup_type:$("#backup-type").value,status:"pending",storage_reference:$("#backup-reference").value.trim()||null,notes:$("#backup-notes").value.trim()||null,created_by:developer.id};
 const {data,error}=await db.from("jfc_backups").insert(payload).select().single();
 if(error){notice("#backup-notice","Backup-Eintrag konnte nicht gespeichert werden: "+error.message,"error");return;}
 await writeLog("info","backup_entry_created","Backup-Eintrag dokumentiert.",programId,{backup_id:data.id,backup_type:payload.backup_type});
 $("#backup-create-form").reset();$("#backup-create-panel").hidden=true;notice("#backup-notice","Backup-Eintrag wurde angelegt.","success");await loadBackups();
}
async function saveBackup(id){
 const status=$('.backup-row-status[data-id="'+id+'"]').value,reference=$('.backup-row-reference[data-id="'+id+'"]').value.trim();
 if(status==="completed"&&!reference){notice("#backup-notice","Für ein abgeschlossenes Backup muss eine Speicherreferenz hinterlegt sein.","error");return;}
 const old=backups.find(b=>b.id===id);
 const {error}=await db.from("jfc_backups").update({status,storage_reference:reference||null,completed_at:status==="completed"?new Date().toISOString():null}).eq("id",id);
 if(error){notice("#backup-notice","Änderung fehlgeschlagen: "+error.message,"error");return;}
 await writeLog("info","backup_entry_updated","Backup-Eintrag aktualisiert: "+(statusLabel[status]||status),old?.program_id||null,{backup_id:id,status});
 notice("#backup-notice","Backup-Eintrag aktualisiert.","success");await loadBackups();
}
function renderLogs(){
 const term=$("#logs-search").value.trim().toLowerCase(),level=$("#logs-level-filter").value,program=$("#logs-program-filter").value;
 const rows=logs.filter(l=>(!level||l.level===level)&&(!program||l.program_id===program)&&(!term||[l.source,l.event_type,l.message,JSON.stringify(l.details||{})].join(" ").toLowerCase().includes(term)));
 const counts={critical:rows.filter(x=>x.level==="critical").length,warning:rows.filter(x=>x.level==="warning").length,info:rows.filter(x=>x.level==="info").length};
 $("#logs-summary").innerHTML='<span><strong>'+rows.length+'</strong> Einträge</span><span><strong>'+counts.critical+'</strong> kritisch</span><span><strong>'+counts.warning+'</strong> Warnungen</span><span><strong>'+counts.info+'</strong> Informationen</span>';
 $("#logs-count").textContent=rows.length+" Einträge";
 $("#logs-table-body").innerHTML=rows.map(l=>'<tr><td>'+date(l.created_at)+'</td><td><span class="log-level log-'+safe(l.level)+'">'+safe(levelLabel[l.level]||l.level)+'</span></td><td>'+safe(programName(l.program_id))+'</td><td>'+safe(l.source)+'</td><td>'+safe(l.event_type)+'</td><td class="log-message">'+safe(l.message)+'</td></tr>').join("")||'<tr><td colspan="6" class="table-empty">Keine passenden Protokolleinträge vorhanden.</td></tr>';
}
async function loadLogs(){const {data,error}=await db.from("jfc_system_logs").select("id,program_id,level,source,event_type,message,details,created_at").order("created_at",{ascending:false}).limit(500);if(error){notice("#logs-notice","Systemprotokoll konnte nicht geladen werden: "+error.message,"error");return;}logs=data||[];renderLogs();}
export function initSystem(client,dev){
 db=client;developer=dev;
 loadPrograms().then(async()=>{await Promise.all([loadBackups(),loadLogs()]);}).catch(e=>{notice("#logs-notice","Systembereiche konnten nicht initialisiert werden: "+e.message,"error");});
 $("#monitor-refresh")?.addEventListener("click",monitor);
 $("#new-backup-button")?.addEventListener("click",()=>{$("#backup-create-panel").hidden=false;});
 $("#backup-cancel")?.addEventListener("click",()=>{$("#backup-create-panel").hidden=true;});
 $("#backup-create-form")?.addEventListener("submit",createBackup);
 $("#backup-program-filter")?.addEventListener("change",renderBackups);$("#backup-status-filter")?.addEventListener("change",renderBackups);
 $("#backup-table-body")?.addEventListener("click",e=>{const b=e.target.closest(".backup-save");if(b)saveBackup(b.dataset.id);});
 $("#logs-refresh")?.addEventListener("click",loadLogs);
 ["#logs-search","#logs-level-filter","#logs-program-filter"].forEach(s=>$(s)?.addEventListener("input",renderLogs));
 $("#logs-level-filter")?.addEventListener("change",renderLogs);$("#logs-program-filter")?.addEventListener("change",renderLogs);
 monitor();
}