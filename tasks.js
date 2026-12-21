const $ = s => document.querySelector(s);
const safe = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statuses = {open:"Offen",in_progress:"In Bearbeitung",waiting:"Wartend",review:"Prüfung",done:"Erledigt"};
const priorities = {low:"Niedrig",medium:"Mittel",high:"Hoch",critical:"Kritisch"};
const writable = role => ["main_admin","admin","developer"].includes(role);
const dateLabel = v => v ? new Date(v).toLocaleDateString("de-DE") : "—";
const localDateTime = v => { if(!v)return ""; const d=new Date(v); return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16); };

export function initTasks(supabase, developer, session) {
  const canEdit = writable(developer.role);
  const state = {tasks:[],programs:[],developers:[]};
  const notice = (message,type="info") => { const el=$("#task-notice"); el.textContent=message; el.dataset.type=type; el.hidden=!message; };
  const programName = id => state.programs.find(p=>p.id===id)?.name || "Unbekannt";
  const developerName = id => { const d=state.developers.find(x=>x.id===id); return d ? ([d.first_name,d.last_name].filter(Boolean).join(" ")||d.username||d.email) : "Nicht zugewiesen"; };
  const descendants = id => { const out=new Set(); const visit=parent=>state.tasks.filter(t=>t.parent_task_id===parent).forEach(t=>{out.add(t.id);visit(t.id);}); visit(id); return out; };

  function render() {
    const term=$("#task-search").value.trim().toLowerCase(), program=$("#task-program-filter").value, status=$("#task-status-filter").value, priority=$("#task-priority-filter").value;
    const visible=state.tasks.filter(t=>(!term||(t.title+" "+(t.description||"")).toLowerCase().includes(term))&&(!program||t.program_id===program)&&(!status||t.status===status)&&(!priority||t.priority===priority));
    const ids=new Set(visible.map(t=>t.id)), children=new Map();
    visible.forEach(t=>{const key=t.parent_task_id&&ids.has(t.parent_task_id)?t.parent_task_id:"root";if(!children.has(key))children.set(key,[]);children.get(key).push(t);});
    const ordered=[]; const walk=(parent,depth)=>{(children.get(parent)||[]).sort((a,b)=>new Date(a.created_at)-new Date(b.created_at)).forEach(t=>{ordered.push({task:t,depth});walk(t.id,depth+1);});}; walk("root",0);
    const body=$("#task-table-body");
    if(!ordered.length) body.innerHTML='<tr><td colspan="7" class="table-empty">Keine passenden Aufgaben vorhanden.</td></tr>';
    else body.innerHTML=ordered.map(({task:t,depth})=>{
      const subCount=state.tasks.filter(x=>x.parent_task_id===t.id).length;
      return '<tr><td><div class="task-title-cell"><span class="task-indent" style="width:'+Math.min(depth,8)*17+'px"></span><span class="task-tree-mark">'+(depth?'↳':(subCount?'⌄':'•'))+'</span><div class="task-title-copy"><strong>'+safe(t.title)+'</strong><small>'+(depth?'Unteraufgabe':(subCount?subCount+' Unteraufgabe(n)':'Hauptaufgabe'))+'</small></div></div></td><td>'+safe(programName(t.program_id))+'</td><td>'+safe(developerName(t.assigned_developer_id))+'</td><td><span class="task-priority priority-'+safe(t.priority)+'">'+safe(priorities[t.priority]||t.priority)+'</span></td><td><span class="task-status status-'+safe(t.status)+'">'+safe(statuses[t.status]||t.status)+'</span></td><td>'+dateLabel(t.due_at)+'</td><td><div class="task-actions">'+(canEdit?'<button class="row-action" data-add-child="'+t.id+'">＋ Unteraufgabe</button><button class="row-action" data-edit-task="'+t.id+'">Bearbeiten</button><button class="row-action" data-delete-task="'+t.id+'">Löschen</button>':'—')+'</div></td></tr>';
    }).join("");
    const open=state.tasks.filter(t=>t.status!=="done").length, done=state.tasks.length-open;
    $("#task-summary").innerHTML='<span><strong>'+state.tasks.length+'</strong> Aufgaben gesamt</span><span><strong>'+open+'</strong> offen / in Arbeit</span><span><strong>'+done+'</strong> erledigt</span><span><strong>'+state.tasks.filter(t=>!t.parent_task_id).length+'</strong> Hauptaufgaben</span>';
    $("#task-count").textContent=visible.length+" Aufgaben angezeigt";
  }

  async function load() {
    notice("");
    const [tasks,programs,developers]=await Promise.all([
      supabase.from("jfc_tasks").select("id,program_id,parent_task_id,title,description,status,priority,assigned_developer_id,due_at,created_at,updated_at").order("created_at",{ascending:false}),
      supabase.from("jfc_programs").select("id,name").order("name"),
      supabase.from("jfc_developers").select("id,first_name,last_name,username,email").eq("status","active").order("first_name")
    ]);
    const error=tasks.error||programs.error||developers.error;
    if(error){notice("Die Aufgaben konnten nicht geladen werden: "+error.message,"error");return;}
    state.tasks=tasks.data||[]; state.programs=programs.data||[]; state.developers=developers.data||[];
    $("#task-program-filter").innerHTML='<option value="">Alle Programme</option>'+state.programs.map(p=>'<option value="'+p.id+'">'+safe(p.name)+'</option>').join("");
    render();
  }

  function openEditor(task=null,parent=null) {
    if(!canEdit)return;
    const excluded=task?new Set([task.id,...descendants(task.id)]):new Set();
    const initialProgram=task?.program_id||parent?.program_id||"";
    const initialParent=task?.parent_task_id||parent?.id||"";
    const optionsFor=programId=>state.tasks.filter(t=>t.program_id===programId&&!excluded.has(t.id)&&t.id!==task?.id);
    const overlay=document.createElement("div"); overlay.className="modal-backdrop";
    overlay.innerHTML='<section class="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title"><div class="modal-heading"><h2 id="task-modal-title">'+(task?"Aufgabe bearbeiten":"Aufgabe erstellen")+'</h2><button class="modal-close" type="button" data-close>×</button></div><form id="task-form"><div class="task-form-grid"><label class="wide">Titel *<input name="title" maxlength="180" required value="'+safe(task?.title||"")+'" placeholder="Aufgabe benennen"></label><label>Programm *<select name="program_id" required><option value="">Programm auswählen</option>'+state.programs.map(p=>'<option value="'+p.id+'" '+(initialProgram===p.id?'selected':'')+'>'+safe(p.name)+'</option>').join("")+'</select></label><label>Übergeordnete Aufgabe<select name="parent_task_id"><option value="">Keine – Hauptaufgabe</option>'+optionsFor(initialProgram).map(p=>'<option value="'+p.id+'" '+(initialParent===p.id?'selected':'')+'>'+safe(p.title)+'</option>').join("")+'</select></label><label>Zuständiger Entwickler<select name="assigned_developer_id"><option value="">Nicht zugewiesen</option>'+state.developers.map(d=>'<option value="'+d.id+'" '+(task?.assigned_developer_id===d.id?'selected':'')+'>'+safe([d.first_name,d.last_name].filter(Boolean).join(" ")||d.username||d.email)+'</option>').join("")+'</select></label><label>Priorität<select name="priority">'+Object.entries(priorities).map(([v,l])=>'<option value="'+v+'" '+((task?.priority||"medium")===v?'selected':'')+'>'+l+'</option>').join("")+'</select></label><label>Status<select name="status">'+Object.entries(statuses).map(([v,l])=>'<option value="'+v+'" '+((task?.status||"open")===v?'selected':'')+'>'+l+'</option>').join("")+'</select></label><label>Fällig am<input name="due_at" type="datetime-local" value="'+localDateTime(task?.due_at)+'"></label><label class="wide">Beschreibung<textarea name="description" maxlength="5000" placeholder="Ziel, Details und Hinweise …">'+safe(task?.description||"")+'</textarea></label></div><div class="modal-actions"><button type="button" class="secondary-button" data-close>Abbrechen</button><button type="submit" class="primary-button compact-button">Speichern</button></div></form></section>';
    document.body.append(overlay);
    const close=()=>overlay.remove();
    overlay.querySelectorAll("[data-close]").forEach(b=>b.addEventListener("click",close));
    overlay.addEventListener("click",e=>{if(e.target===overlay)close();});
    const form=overlay.querySelector("#task-form"), programSelect=form.elements.program_id, parentSelect=form.elements.parent_task_id;
    programSelect.addEventListener("change",()=>{const old=parentSelect.value;const opts=optionsFor(programSelect.value);parentSelect.innerHTML='<option value="">Keine – Hauptaufgabe</option>'+opts.map(p=>'<option value="'+p.id+'">'+safe(p.title)+'</option>').join("");if(opts.some(t=>t.id===old))parentSelect.value=old;});
    form.addEventListener("submit",async e=>{
      e.preventDefault(); const data=Object.fromEntries(new FormData(form).entries());
      const payload={title:data.title.trim(),program_id:data.program_id,parent_task_id:data.parent_task_id||null,description:data.description.trim()||null,assigned_developer_id:data.assigned_developer_id||null,priority:data.priority,status:data.status,due_at:data.due_at?new Date(data.due_at).toISOString():null,updated_at:new Date().toISOString()};
      const button=form.querySelector('[type="submit"]');button.disabled=true;button.textContent="Speichert …";
      const result=task?await supabase.from("jfc_tasks").update(payload).eq("id",task.id):await supabase.from("jfc_tasks").insert({...payload,created_by:session.user.id});
      if(result.error){notice("Speichern fehlgeschlagen: "+result.error.message,"error");button.disabled=false;button.textContent="Erneut versuchen";return;}
      close();notice(task?"Aufgabe wurde aktualisiert.":"Aufgabe wurde angelegt.","success");await load();
    });
  }

  async function deleteTask(id) {
    const task=state.tasks.find(t=>t.id===id); if(!task)return;
    const count=descendants(id).size, overlay=document.createElement("div");overlay.className="modal-backdrop";
    overlay.innerHTML='<section class="task-modal" role="dialog" aria-modal="true"><div class="modal-heading"><h2>Aufgabe löschen?</h2></div><div class="panel-body"><p>„'+safe(task.title)+'“ wirklich löschen? '+(count?'Die '+count+' Unteraufgabe(n) bleiben erhalten und werden zu Hauptaufgaben.':'')+'</p></div><div class="modal-actions"><button class="secondary-button" data-cancel>Abbrechen</button><button class="primary-button compact-button" data-confirm>Löschen</button></div></section>';
    document.body.append(overlay);
    overlay.querySelector("[data-cancel]").onclick=()=>overlay.remove();
    overlay.querySelector("[data-confirm]").onclick=async()=>{const b=overlay.querySelector("[data-confirm]");b.disabled=true;const {error}=await supabase.from("jfc_tasks").delete().eq("id",id);overlay.remove();if(error)notice("Löschen fehlgeschlagen: "+error.message,"error");else{notice("Aufgabe wurde gelöscht.","success");await load();}};
  }

  $("#new-task-button").hidden=!canEdit;
  $("#new-task-button").addEventListener("click",()=>openEditor());
  ["#task-search","#task-program-filter","#task-status-filter","#task-priority-filter"].forEach(sel=>$(sel).addEventListener(sel==="#task-search"?"input":"change",render));
  $("#task-table-body").addEventListener("click",e=>{const edit=e.target.closest("[data-edit-task]"),del=e.target.closest("[data-delete-task]"),child=e.target.closest("[data-add-child]");if(edit)openEditor(state.tasks.find(t=>t.id===edit.dataset.editTask));if(del)deleteTask(del.dataset.deleteTask);if(child)openEditor(null,state.tasks.find(t=>t.id===child.dataset.addChild));});
  load();
}
