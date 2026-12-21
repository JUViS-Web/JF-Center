const form=document.querySelector("#report-form");
const notice=document.querySelector("#report-notice");
const programSelect=document.querySelector("#report-program");
const success=document.querySelector("#report-success");
const endpoint="https://qtoggqoxggzcxvkocoap.supabase.co/functions/v1/jfc-ticket-public";
const apiKey="sb_publishable_fPiwo7_vH1pv1j6UJYuVdQ_Hqi-1IkG";
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const started=Date.now();
document.querySelector("#form-started").value=String(started);
function showNotice(message,type="error"){notice.hidden=false;notice.dataset.type=type;notice.textContent=message;}
async function call(action,data={}) {
 const response=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json","apikey":apiKey},body:JSON.stringify({action,...data})});
 const payload=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(payload.error||"Die Anfrage konnte nicht verarbeitet werden.");
 return payload;
}
async function loadPrograms(){
 try{
  const payload=await call("programs");
  programSelect.innerHTML='<option value="">Bitte auswählen</option>'+(payload.programs||[]).map(p=>'<option value="'+safe(p.id)+'">'+safe(p.name)+'</option>').join("");
  if(!payload.programs?.length)showNotice("Derzeit sind keine Programme für Meldungen freigeschaltet.");
 }catch(e){programSelect.innerHTML='<option value="">Programme konnten nicht geladen werden</option>';showNotice(e.message);}
}
form.addEventListener("submit",async e=>{
 e.preventDefault();
 const d=Object.fromEntries(new FormData(form).entries());
 if(d.website){showNotice("Die Meldung konnte nicht verarbeitet werden.");return;}
 if(Date.now()-started<2500){showNotice("Bitte prüfe deine Angaben und versuche es erneut.");return;}
 const button=form.querySelector('[type="submit"]');
 button.disabled=true;button.textContent="Wird übermittelt …";notice.hidden=true;
 try{
  const payload=await call("create",{
   report_type:d.report_type,program_id:d.program_id,title:d.title.trim(),
   description:d.description.trim(),reporter_label:d.reporter_label.trim(),
   reporter_email:d.reporter_email.trim(),program_version:d.program_version.trim(),
   error_code:d.error_code.trim(),website:d.website,form_age_ms:Date.now()-started
  });
  form.hidden=true;success.hidden=false;
  success.innerHTML='<div class="panel-header"><h2>Meldung erfolgreich übermittelt</h2></div><p>Deine Meldung wurde im JF Center angelegt. Bewahre die folgenden Zugangsdaten auf. Der Zugriffscode wird nur jetzt angezeigt.</p><div class="ticket-detail-grid"><div><small>Ticketnummer</small><strong>#'+safe(payload.ticket_number)+'</strong></div><div><small>Persönlicher Zugriffscode</small><strong style="overflow-wrap:anywhere">'+safe(payload.access_code)+'</strong></div></div><p>Mit diesen Angaben kannst du den Bearbeitungsstand jederzeit abrufen.</p><div class="modal-actions"><a class="primary-button compact-button" href="./track-ticket.html">Ticketstatus verfolgen</a><button class="secondary-button" id="copy-credentials" type="button">Zugangsdaten kopieren</button></div>';
  success.querySelector("#copy-credentials").addEventListener("click",async()=>{try{await navigator.clipboard.writeText("JF Center Meldung\nTicketnummer: "+payload.ticket_number+"\nZugriffscode: "+payload.access_code+"\nhttps://juvis-web.github.io/JF-Center/track-ticket.html");showNotice("Zugangsdaten kopiert.","success");}catch{showNotice("Kopieren nicht möglich. Bitte Zugangsdaten manuell sichern.");}});
 }catch(err){showNotice(err.message||"Meldung fehlgeschlagen.");button.disabled=false;button.textContent="Erneut versuchen";}
});
loadPrograms();