import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.90.1/+esm";
const supabase=createClient("https://qtoggqoxggzcxvkocoap.supabase.co","sb_publishable_fPiwo7_vH1pv1j6UJYuVdQ_Hqi-1IkG",{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
const form=document.querySelector("#set-password-form"),message=document.querySelector("#password-message"),button=form.querySelector("button");
const {data:{session}}=await supabase.auth.getSession();
if(!session){message.textContent="Der Einladungslink ist ungültig oder abgelaufen. Bitte fordere eine neue Einladung an.";message.dataset.type="error";button.disabled=true;}
form.addEventListener("submit",async e=>{
 e.preventDefault();const password=document.querySelector("#new-password").value,confirm=document.querySelector("#confirm-password").value;
 if(password.length<10){message.textContent="Das Passwort muss mindestens 10 Zeichen lang sein.";return;}
 if(password!==confirm){message.textContent="Die Passwörter stimmen nicht überein.";message.dataset.type="error";return;}
 button.disabled=true;button.textContent="Wird gespeichert …";
 const {error}=await supabase.auth.updateUser({password});
 if(error){message.textContent="Passwort konnte nicht gespeichert werden: "+error.message;message.dataset.type="error";button.disabled=false;button.textContent="Passwort speichern";return;}
 message.textContent="Passwort gespeichert. Du wirst weitergeleitet …";
 setTimeout(()=>location.replace("./dashboard.html"),700);
});