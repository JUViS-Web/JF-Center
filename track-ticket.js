const form=document.querySelector("#tracker-form"),notice=document.querySelector("#tracker-notice"),result=document.querySelector("#tracker-result");
const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const statuses={received:"Eingegangen",open:"Offen",in_progress:"In Bearbeitung",waiting:"Wartet auf Rückmeldung",solved:"Gelöst",closed:"Geschlossen"};
const priorities={critical:"Kritisch",high:"Hoch",medium:"Mittel",low:"Niedrig"};
const date=v=>v?new Date(v).toLocaleString("de-DE",{dateStyle:"medium",timeStyle:"short"}):"—";
function showNotice(message,type="error"){notice.hidden=false;notice.dataset.type=type;notice.textContent=message;}
form.addEventListener("submit",async e=>{
 e.preventDefault();const d=Object.fromEntries(new FormData(form).entries()),button=form.querySelector("button");button.disabled=true;button.textContent="Wird gesucht …";result.hidden=true;notice.hidden=true;
 try{
  const response=await fetch("https://qtoggqoxggzcxvkocoap.supabase.co/functions/v1/jfc-ticket-public",{method:"POST",headers:{"Content-Type":"application/json","apikey":"sb_publishable_fPiwo7_vH1pv1j6UJYuVdQ_Hqi-1IkG"},body:JSON.stringify({ticket_number:d.ticket_number.trim(),access_code:d.access_code.trim()})});
  const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Ticket nicht gefunden. Bitte Angaben prüfen.");
  const t=payload.ticket,messages=payload.messages||[];
  result.innerHTML='<div class="panel-header"><h2>Ticket #'+safe(t.ticket_number)+' · '+safe(t.title)+'</h2><span class="ticket-tag status-'+safe(t.status)+'">'+safe(statuses[t.status]||t.status)+'</span></div><div class="ticket-detail-grid"><div><small>Programm</small><strong>'+safe(t.program_name)+'</strong></div><div><small>Priorität</small><strong>'+safe(priorities[t.priority]||t.priority)+'</strong></div><div><small>Eingegangen</small><strong>'+safe(date(t.created_at))+'</strong></div><div><small>Letzte Änderung</small><strong>'+safe(date(t.updated_at))+'</strong></div></div><div class="ticket-message-area"><h3>Beschreibung</h3><p style="white-space:pre-wrap;color:#485c72;font-size:12px;line-height:1.6">'+safe(t.description)+'</p><h3>Antworten und Verlauf</h3><div class="ticket-messages">'+(messages.length?messages.map(m=>'<article class="ticket-message"><header><strong>'+(m.sender_type==="reporter"?"Deine Nachricht":"JF Support")+'</strong><time>'+safe(date(m.created_at))+'</time></header><p>'+safe(m.message).replace(/\n/g,"<br>")+'</p></article>').join(""):'<p class="empty-note">Noch keine öffentlichen Antworten vorhanden.</p>')+'</div></div>';
  result.hidden=false;showNotice("Ticket wurde gefunden.", "success");
 }catch(err){showNotice(err.message||"Ticketabfrage fehlgeschlagen.");}
 finally{button.disabled=false;button.textContent="Ticketstatus anzeigen";}
});