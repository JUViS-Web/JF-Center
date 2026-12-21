import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.90.1/+esm";
const supabase = createClient("https://qtoggqoxggzcxvkocoap.supabase.co", "sb_publishable_fPiwo7_vH1pv1j6UJYuVdQ_Hqi-1IkG", { auth: { persistSession: true, autoRefreshToken: true } });
const $ = s => document.querySelector(s);
const safe = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function load() {
 const {data:{session},error:authError}=await supabase.auth.getSession();
 if(authError || !session){location.replace("./index.html");return;}
 const {data:dev,error:devError}=await supabase.from("jfc_developers").select("first_name,last_name,username,email,role,status").eq("auth_user_id",session.user.id).maybeSingle();
 if(devError || !dev || dev.status!=="active"){await supabase.auth.signOut();location.replace("./index.html");return;}
 $("#welcome-name").textContent=[dev.first_name,dev.last_name].filter(Boolean).join(" ")||dev.username||dev.email;
 $("#user-email").textContent=dev.email;
 $("#user-role").textContent=({main_admin:"Hauptadministrator",admin:"Administrator",developer:"Entwickler",support:"Support",observer:"Beobachter"})[dev.role]||"Entwickler";
 const specs=[
  ["programs",supabase.from("jfc_programs").select("id",{count:"exact",head:true})],
  ["tasks",supabase.from("jfc_tasks").select("id",{count:"exact",head:true}).neq("status","Done")],
  ["bugs",supabase.from("jfc_bugs").select("id",{count:"exact",head:true}).neq("status","Closed")],
  ["tickets",supabase.from("jfc_support_tickets").select("id",{count:"exact",head:true}).not("status","in",'("Solved","Closed")')]
 ];
 await Promise.all(specs.map(async ([key,q])=>{const {count,error}=await q; if(error){console.error(key,error);$('[data-count="'+key+'"]').textContent="—";}else $('[data-count="'+key+'"]').textContent=count??0;}));
 const {data:programs,error}=await supabase.from("jfc_programs").select("name,slug,status,description").order("name");
 const list=$("#program-list");
 if(error) list.innerHTML='<p class="muted">Programme konnten nicht geladen werden.</p>';
 else if(!programs?.length) list.innerHTML='<p class="muted">Noch keine Programme angelegt.</p>';
 else list.innerHTML=programs.map(p=>'<article class="program-row"><div class="program-symbol">'+safe(p.name.slice(0,2).toUpperCase())+'</div><div class="program-copy"><strong>'+safe(p.name)+'</strong><span>'+safe(p.description||"JF Softwareprogramm")+'</span></div><span class="status-pill status-'+safe(p.status)+'">'+safe(p.status)+'</span></article>').join("");
 $("#dashboard-content").hidden=false;
}
$("#logout-button")?.addEventListener("click",async()=>{await supabase.auth.signOut();location.replace("./index.html");});
load().catch(e=>{console.error("Dashboard:",e);location.replace("./index.html");});
