import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.90.1/+esm";
const supabase=createClient("https://qtoggqoxggzcxvkocoap.supabase.co","sb_publishable_fPiwo7_vH1pv1j6UJYuVdQ_Hqi-1IkG",{auth:{persistSession:true,autoRefreshToken:true}});
const $=s=>document.querySelector(s);
let currentRole = null;
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nav={
 start:{label:"Start",items:[["overview","Übersicht","⌂"],["programs","Programme","▦"],["developers","Entwickler","♙"]]},
 programs:{label:"Programme",items:[["programs","Programmübersicht","▦"]]},
 development:{label:"Entwicklung",items:[["development-tasks","Aufgaben","☷"],["development-bugs","Fehlerverwaltung","⚠"],["development-releases","Versionen & Releases","◷"]]},
 support:{label:"Support",items:[["support-tickets","Supporttickets","✉"]]},
 system:{label:"System",items:[["system-monitoring","Systemüberwachung","◉"],["system-backups","Backups","▣"],["system-logs","Systemprotokoll","≡"]]},
 file:{label:"Datei",items:[["overview","Zur Übersicht","⌂"],["account","Konto","♙"]]}
};
const pages={
 overview:["Übersicht","ENTWICKLERZENTRALE","Systemstatus und aktuelle Vorgänge der JF Softwarefamilie."],
 programs:["Programme","JF SOFTWAREFAMILIE","Registrierte Anwendungen und ihre aktuellen Entwicklungsstände."],
 developers:["Entwickler","BENUTZERVERWALTUNG","Entwicklerkonten, Rollen und Programmzuweisungen verwalten."],
 "development-tasks":["Aufgaben","ENTWICKLUNG","Zentrale Aufgabenplanung für alle JF Programme."],
 "development-bugs":["Fehlerverwaltung","QUALITÄTSSICHERUNG","Gemeldete Fehler erfassen, priorisieren und nachverfolgen."],
 "development-releases":["Versionen & Releases","VERÖFFENTLICHUNGEN","Versionen, Änderungen und Freigaben verwalten."],
 "support-tickets":["Supporttickets","SUPPORT","Anfragen aus den JF Anwendungen bearbeiten."],
 "system-monitoring":["Systemüberwachung","SYSTEMBETRIEB","Verfügbarkeit, Schnittstellen und technische Ereignisse überwachen."],
 "system-backups":["Backups","DATENSICHERUNG","Sicherungen und Wiederherstellungen verwalten."],
 "system-logs":["Systemprotokoll","DIAGNOSE","Technische Ereignisse und Systemmeldungen einsehen."],
 account:["Konto","ENTWICKLERKONTO","Angemeldetes Entwicklerkonto."]
};
function showPage(id){
 const p=pages[id]||pages.overview;
 $("#page-overview").hidden=id!=="overview";
 $("#page-programs").hidden=id!=="programs";
 $("#page-developers").hidden=id!=="developers";
 $("#page-tasks").hidden=id!=="development-tasks";
 $("#page-bugs").hidden=id!=="development-bugs";
 $("#page-releases").hidden=id!=="development-releases";
 $("#page-support").hidden=id!=="support-tickets";
 $("#page-system-monitoring").hidden=id!=="system-monitoring";
 $("#page-system-backups").hidden=id!=="system-backups";
 $("#page-system-logs").hidden=id!=="system-logs";
 $("#page-placeholder").hidden=["overview","programs","developers","development-tasks","development-bugs","development-releases","support-tickets","system-monitoring","system-backups","system-logs"].includes(id);
 if(id!=="overview"&&id!=="programs"&&id!=="developers"){
  $("#placeholder-title").textContent=p[0];$("#placeholder-eyebrow").textContent=p[1];$("#placeholder-description").textContent=p[2];
 }
 $("#breadcrumb").textContent=p[0];
 document.querySelectorAll(".ribbon-button").forEach(b=>b.classList.toggle("active",b.dataset.page===id));
}
function renderRibbon(tab){
 const groups={start:"Allgemein",programs:"Programmverwaltung",development:"Entwicklungsverwaltung",support:"Supportverwaltung",system:"Systemwerkzeuge",file:"Datei"};
 const items=nav[tab].items.filter(([id])=>id!=="developers"||currentRole==="main_admin");
 $("#ribbon").innerHTML='<div class="ribbon-group">'+items.map(([id,label,symbol])=>'<button type="button" class="ribbon-button '+(id==="developers"||id.includes("bugs")?"accent":"")+'" data-page="'+id+'"><span class="ribbon-symbol">'+symbol+'</span><span>'+label+'</span></button>').join("")+'<small>'+groups[tab]+'</small></div>';
}
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{
 const tab=b.dataset.tab;
 document.querySelectorAll(".tabbar .nav-item").forEach(x=>x.classList.toggle("active",x===b));
 renderRibbon(tab);showPage(nav[tab].items[0][0]);
}));
document.addEventListener("click",e=>{
 const b=e.target.closest("[data-page]");if(!b)return;
 const id=b.dataset.page;if(!pages[id])return;
 document.querySelectorAll(".ribbon-button").forEach(x=>x.classList.toggle("active",x.dataset.page===id));
 showPage(id);
});
async function load(){
 const {data:{session},error:authError}=await supabase.auth.getSession();
 if(authError||!session){location.replace("./index.html");return;}
 const {data:dev,error:devError}=await supabase.from("jfc_developers").select("id,first_name,last_name,username,email,role,status").eq("auth_user_id",session.user.id).maybeSingle();
 if(devError||!dev||dev.status!=="active"){await supabase.auth.signOut();location.replace("./index.html");return;}
 currentRole=dev.role;
 $("#user-email").textContent=dev.email;
 $("#user-role").textContent=({main_admin:"Hauptadministrator",admin:"Administrator",developer:"Entwickler",support:"Support",observer:"Beobachter"})[dev.role]||"Entwickler";
 $("#dashboard-content").hidden=false;
 try {
  if(dev.role==="main_admin") {
   const {initDevelopers}=await import("./developers.js?v=8");
   initDevelopers(supabase,dev,session);
  } else {
   const devButton=document.querySelector("#new-developer-button");
   if(devButton) devButton.hidden=true;
  }
 } catch(e) {
  console.error("Entwicklerverwaltung konnte nicht initialisiert werden:",e);
  showStartupError("Entwicklerverwaltung",e);
 }
 try {
  const {initTasks}=await import("./tasks.js?v=9");
  initTasks(supabase,dev,session);
 } catch(e) {
  console.error("Aufgabenverwaltung konnte nicht initialisiert werden:",e);
  showStartupError("Aufgabenverwaltung",e);
 }
 try {
  const {initBugs}=await import("./bugs.js?v=1");
  initBugs(supabase,dev,session);
 } catch(e) {
  console.error("Fehlerverwaltung konnte nicht initialisiert werden:",e);
  showStartupError("Fehlerverwaltung",e);
 }
 try {
  const {initSupport}=await import("./support.js?v=2");
  initSupport(supabase,dev,session);
 } catch(e) {
  console.error("Supportverwaltung konnte nicht initialisiert werden:",e);
  showStartupError("Supportverwaltung",e);
 }
 try {
  const {initSystem}=await import("./system.js?v=1");
  initSystem(supabase,dev,session);
 } catch(e) {
  console.error("Systemverwaltung konnte nicht initialisiert werden:",e);
  showStartupError("Systemverwaltung",e);
 }
 try {
  const {initReleases}=await import("./releases.js?v=1");
  initReleases(supabase,dev,session);
 } catch(e) {
  console.error("Versions- und Releaseverwaltung konnte nicht initialisiert werden:",e);
  showStartupError("Versions- und Releaseverwaltung",e);
 }
 const specs=[
  ["programs",supabase.from("jfc_programs").select("id",{count:"exact",head:true})],
  ["tasks",supabase.from("jfc_tasks").select("id",{count:"exact",head:true}).neq("status","done")],
  ["bugs",supabase.from("jfc_bugs").select("id",{count:"exact",head:true}).neq("status","closed")],
  ["tickets",supabase.from("jfc_support_tickets").select("id",{count:"exact",head:true}).not("status","in",'("solved","closed")')]
 ];
 await Promise.all(specs.map(async([key,q])=>{const {count,error}=await q;$('[data-count="'+key+'"]').textContent=error?"—":count??0;}));
 const {data:programs,error}=await supabase.from("jfc_programs").select("name,slug,status,description").order("name");
 const renderPrograms=target=>{
  const list=$(target);if(error){list.innerHTML='<p class="empty-note">Programme konnten nicht geladen werden.</p>';return;}
  if(!programs?.length){list.innerHTML='<p class="empty-note">Noch keine Programme angelegt.</p>';return;}
  list.innerHTML=programs.map(p=>'<article class="program-row"><div class="program-symbol">'+safe(p.name.slice(0,2).toUpperCase())+'</div><div class="program-copy"><strong>'+safe(p.name)+'</strong><span>'+safe(p.description||"JF Softwareprogramm")+'</span></div><span class="status-pill status-'+safe(p.status)+'">'+safe(p.status)+'</span></article>').join("");
 };
 renderPrograms("#program-list");renderPrograms("#program-list-full");
 renderRibbon("start");showPage("overview");
 $("#dashboard-content").hidden=false;
}
function showStartupError(area,error){
 const content=document.querySelector(".content");
 if(!content)return;
 let box=document.querySelector("#startup-error");
 if(!box){box=document.createElement("section");box.id="startup-error";box.className="inline-notice";content.prepend(box);}
 box.hidden=false;
 box.dataset.type="error";
 box.textContent=area+" konnte nicht geladen werden: "+(error?.message||String(error));
}
$("#logout-button")?.addEventListener("click",async()=>{await supabase.auth.signOut();location.replace("./index.html");});
load().catch(e=>{
 console.error("Dashboard-Start:",e);
 $("#dashboard-content").hidden=false;
 showStartupError("Dashboard",e);
});
