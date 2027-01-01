const $=s=>document.querySelector(s);
$('.menu').addEventListener('click',()=>{const open=$('#nav').classList.toggle('open');$('.menu').setAttribute('aria-expanded',open)});document.querySelectorAll('#nav a').forEach(a=>a.addEventListener('click',()=>{$('#nav').classList.remove('open');$('.menu').setAttribute('aria-expanded','false')}));
const rooms=[['dining.webp','Dining room'],['kitchen.webp','Kitchen'],['bedroom.webp','Bedroom'],['bath.webp','Bath & wellness']];
document.querySelectorAll('[data-room]').forEach(b=>b.onclick=()=>{const [src,title]=rooms[+b.dataset.room];$('#room-image').src='assets/'+src;$('#room-image').alt=title+' design visualisation';$('#room-caption').textContent=title+' · Concept visualisation';document.querySelectorAll('[data-room]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))});
const grapes=[['Dark-skinned grapes','Deep indigo and plum tones, hanging in tightly clustered bunches among green leaves.','0%'],['Red-skinned grapes','Rich rose and ruby tones bring another expression of the season to the cultivated rows.','50%'],['Green-skinned grapes','Pale green and golden clusters catch the morning light across the productive landscape.','100%']];
document.querySelectorAll('[data-grape]').forEach(b=>b.onclick=()=>{const [title,copy,pos]=grapes[+b.dataset.grape];$('#grape-title').textContent=title;$('#grape-copy').textContent=copy;$('#grape-image').style.setProperty('--focus',pos);document.querySelectorAll('[data-grape]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)))});
const arrival=$('#arrival'),departure=$('#departure'),guests=$('#guests'),experience=$('#visit-type');
const dateString=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const addDay=value=>{const d=new Date(value+'T12:00:00');d.setDate(d.getDate()+1);return dateString(d)};
arrival.min=dateString(new Date());departure.min=addDay(arrival.min);
const extras=()=>Array.from(document.querySelectorAll('[name="extras"]:checked')).map(x=>x.value);
const readable=v=>new Date(v+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
function updateSummary(){
 if(arrival.value){departure.min=addDay(arrival.value);if(departure.value&&departure.value<departure.min)departure.value=departure.min;}
 else departure.min=addDay(arrival.min);
 const valid=arrival.value&&departure.value&&departure.value>arrival.value;
 $('#summary-dates').textContent=valid?readable(arrival.value)+' – '+readable(departure.value)+' · '+Math.round((new Date(departure.value)-new Date(arrival.value))/86400000)+' night(s)':'Choose dates';
 $('#summary-guests').textContent=guests.value+' guest'+(guests.value==='1'?'':'s');$('#summary-type').textContent=experience.value;$('#summary-extras').textContent=extras().join(', ')||'None selected';
}
$('#enquiry').addEventListener('input',updateSummary);$('#enquiry').addEventListener('change',updateSummary);
$('#enquiry').addEventListener('submit',e=>{
 e.preventDefault();updateSummary();if(!$('#enquiry').checkValidity()||departure.value<=arrival.value){$('#enquiry').reportValidity();return}
 $('#draft').value=['The Wine Estate — Visit enquiry (prototype)','Name: '+$('#name').value,'Email: '+$('#email').value,'Preferred arrival: '+arrival.value,'Preferred departure: '+departure.value,'Guests: '+guests.value,'Experience: '+experience.value,'Options: '+(extras().join(', ')||'None selected'),'Additional requests: '+($('#message').value||'None'),'Availability and pricing to be confirmed. This is not a booking confirmation.'].join('\n');
 $('#enquiry-result').hidden=false;$('#draft').focus();$('#copy-status').textContent='';
});
updateSummary();
$('#copy').onclick=async()=>{try{await navigator.clipboard.writeText($('#draft').value);$('#copy-status').textContent='Copied.'}catch{$('#draft').select();$('#copy-status').textContent='Select and copy the message.'}};
