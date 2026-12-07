const CATEGORIES = [
  {name:'Food & dining',icon:'🍜'},{name:'Transport',icon:'🚕'},{name:'Groceries',icon:'🛒'},
  {name:'Bills & utilities',icon:'💡'},{name:'Shopping',icon:'🛍️'},{name:'Health',icon:'🌿'},
  {name:'Entertainment',icon:'🎟️'},{name:'Home',icon:'🏠'},{name:'Other',icon:'✳️'}
];
const STORAGE_KEY='little-ledger-v1';
const DRIVE_FILE_NAME='Little Ledger expenses.json';
let state=loadState();
let accessToken=null;
let driveFileId=null;
let tokenClient=null;
let toastTimer;
const $=(id)=>document.getElementById(id);
const form=$('expenseForm');

function loadState(){try{return {...{transactions:[],currency:'INR',budget:0,clientId:''},...JSON.parse(localStorage.getItem(STORAGE_KEY)||'{}')}}catch{return {transactions:[],currency:'INR',budget:0,clientId:''}}}
function saveState(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));render();$('syncStatus').textContent='Saved on this device';}
function money(value){return new Intl.NumberFormat(undefined,{style:'currency',currency:state.currency,maximumFractionDigits:2}).format(Number(value)||0)}
function monthKey(date){return date.slice(0,7)}
function selectedMonth(){return $('monthPicker').value||new Date().toISOString().slice(0,7)}
function displayMonth(key){return new Date(`${key}-02T12:00:00`).toLocaleDateString(undefined,{month:'long',year:'numeric'})}
function iconFor(name){return CATEGORIES.find(c=>c.name===name)?.icon||'✳️'}
function render(){
  const key=selectedMonth(), entries=state.transactions.filter(t=>monthKey(t.date)===key).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt);
  const total=entries.reduce((sum,t)=>sum+Number(t.amount),0);
  $('monthTitle').textContent=displayMonth(key);$('spentTotal').textContent=money(total);$('budgetTotal').textContent=state.budget?money(state.budget):'Not set';
  $('transactionCount').textContent=`${entries.length} ${entries.length===1?'expense':'expenses'}`;
  $('monthHint').textContent=state.budget?`${money(Math.max(0,state.budget-total))} left in your monthly budget.`:'A clear view of where your money goes.';
  $('categorySymbol');
  const sums={};entries.forEach(t=>sums[t.category]=(sums[t.category]||0)+Number(t.amount));
  const cats=Object.entries(sums).sort((a,b)=>b[1]-a[1]);$('categoryCount').textContent=`${cats.length} ${cats.length===1?'category':'categories'}`;
  $('categoryList').innerHTML=cats.length?cats.map(([name,amount])=>`<div class="category-row"><span class="category-icon">${iconFor(name)}</span><span class="category-name">${escapeHtml(name)}</span><strong class="category-amount">${money(amount)}</strong><span class="category-track"><i style="width:${Math.max(5,Math.round(amount/total*100))}%"></i></span></div>`).join(''):'<div class="empty-inline">Your category breakdown will show here.</div>';
  $('transactionList').innerHTML=entries.length?entries.map(t=>`<div class="transaction-row"><span class="transaction-icon">${iconFor(t.category)}</span><div><div class="transaction-desc">${escapeHtml(t.description)}</div><div class="transaction-meta">${escapeHtml(t.category)}${t.method?' · '+escapeHtml(t.method):''}</div></div><span class="transaction-date">${new Date(`${t.date}T12:00:00`).toLocaleDateString(undefined,{day:'numeric',month:'short'})}</span><strong class="transaction-amount">${money(t.amount)}</strong><button class="delete-button" data-delete="${t.id}" aria-label="Delete ${escapeHtml(t.description)}">×</button></div>`).join(''):'<div class="empty-state">No expenses for this month yet. Add your first one above.</div>';
  $('currencySymbol').textContent=currencySymbol();$('budgetCurrencySymbol').textContent=currencySymbol();
  document.querySelectorAll('[data-delete]').forEach(button=>button.addEventListener('click',()=>{state.transactions=state.transactions.filter(t=>t.id!==button.dataset.delete);state.updatedAt=Date.now();saveState();toast('Expense deleted.');if(accessToken)syncDrive();}));
}
function currencySymbol(){return new Intl.NumberFormat(undefined,{style:'currency',currency:state.currency}).formatToParts(0).find(p=>p.type==='currency')?.value||state.currency}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600)}
function populateCategories(){ $('category').innerHTML=CATEGORIES.map(c=>`<option>${c.name}</option>`).join(''); }
function initializeDriveClient(){if(!state.clientId||!window.google?.accounts?.oauth2)return;tokenClient=google.accounts.oauth2.initTokenClient({client_id:state.clientId,scope:'https://www.googleapis.com/auth/drive.file',callback:async response=>{if(response.error){toast(`Google sign-in failed: ${response.error}`);return}accessToken=response.access_token;$('driveButton').classList.add('connected');$('driveLabel').textContent='Drive connected';await syncDrive();}})}
function connectDrive(){if(!state.clientId){$('settingsDialog').showModal();toast('Add your Google OAuth client ID in Settings first.');return}if(!window.google?.accounts?.oauth2){toast('Google sign-in is still loading. Try again in a moment.');return}initializeDriveClient();tokenClient?.requestAccessToken({prompt:accessToken?'':'consent'});}
async function driveRequest(url,options={}){const response=await fetch(url,{...options,headers:{Authorization:`Bearer ${accessToken}`,...(options.headers||{})}});if(!response.ok)throw new Error(`Google Drive returned ${response.status}`);return response.status===204?null:response.json()}
async function findDriveFile(){const query=encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);const list=await driveRequest(`https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive&fields=files(id,name,modifiedTime)&pageSize=10`);return list.files?.sort((a,b)=>b.modifiedTime.localeCompare(a.modifiedTime))[0]||null}
async function syncDrive(){try{$('syncStatus').textContent='Syncing with Google Drive…';let file=await findDriveFile();if(!file){const meta=await driveRequest('https://www.googleapis.com/drive/v3/files?fields=id,name',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:DRIVE_FILE_NAME,mimeType:'application/json'})});driveFileId=meta.id;await writeDrive();toast('Drive backup created.');}else{driveFileId=file.id;const remote=await fetch(`https://www.googleapis.com/drive/v3/files/${driveFileId}?alt=media`,{headers:{Authorization:`Bearer ${accessToken}`}});if(!remote.ok)throw new Error(`Could not read your Drive file (${remote.status})`);const remoteData=await remote.json();const localTime=state.updatedAt||0,remoteTime=remoteData.updatedAt||0;if(remoteTime>localTime){state={...state,...remoteData};localStorage.setItem(STORAGE_KEY,JSON.stringify(state));render();toast('Loaded the latest expenses from Drive.');}else{await writeDrive();toast('Expenses synced to Google Drive.');}}$('syncStatus').textContent=`Last synced ${new Date().toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}`;}catch(error){$('syncStatus').textContent='Drive sync needs attention';toast(error.message||'Drive sync failed.');}}
async function writeDrive(){const metadata={name:DRIVE_FILE_NAME,mimeType:'application/json'};const boundary='ledger_boundary_'+Date.now();const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(state)}\r\n--${boundary}--`;const response=await fetch(`https://www.googleapis.com/upload/drive/v3/files/${driveFileId}?uploadType=multipart`,{method:'PATCH',headers:{Authorization:`Bearer ${accessToken}`,'Content-Type':`multipart/related; boundary=${boundary}`},body});if(!response.ok)throw new Error(`Could not save to Drive (${response.status})`);}
form.addEventListener('submit',event=>{event.preventDefault();const data=new FormData(form);const date=data.get('date');state.transactions.push({id:crypto.randomUUID(),amount:Number(data.get('amount')),description:String(data.get('description')).trim(),category:String(data.get('category')),date:String(date),method:String(data.get('method')),createdAt:Date.now()});state.updatedAt=Date.now();saveState();form.reset();$('date').value=new Date().toISOString().slice(0,10);$('syncStatus').textContent=accessToken?'Expense saved. Syncing…':'Saved on this device';toast('Expense added.');if(accessToken)syncDrive();});
$('driveButton').addEventListener('click',connectDrive);$('backupButton').addEventListener('click',()=>accessToken?syncDrive():connectDrive());
$('settingsButton').addEventListener('click',()=>{$('currencySelect').value=state.currency;$('clientIdInput').value=state.clientId||'';$('settingsDialog').showModal()});
$('saveSettings').addEventListener('click',()=>{state.currency=$('currencySelect').value;state.clientId=$('clientIdInput').value.trim();state.updatedAt=Date.now();saveState();$('settingsDialog').close();initializeDriveClient();toast('Settings saved.');});
$('budgetButton').addEventListener('click',()=>{$('budgetInput').value=state.budget||'';$('budgetDialog').showModal()});$('saveBudget').addEventListener('click',()=>{state.budget=Number($('budgetInput').value)||0;state.updatedAt=Date.now();saveState();$('budgetDialog').close();toast('Budget saved.');if(accessToken)syncDrive()});
$('monthPickerButton').addEventListener('click',()=>{$('monthPicker').value=selectedMonth();$('monthPicker').showPicker?.();$('monthPicker').click()});$('monthPicker').addEventListener('change',render);
$('exportButton').addEventListener('click',()=>{const rows=[['Date','Description','Category','Payment method','Amount',`Currency (${state.currency})`],...state.transactions.sort((a,b)=>a.date.localeCompare(b.date)).map(t=>[t.date,t.description,t.category,t.method,t.amount,state.currency])];const csv=rows.map(row=>row.map(value=>`"${String(value??'').replaceAll('"','""')}"`).join(',')).join('\r\n');const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));link.download='little-ledger-expenses.csv';link.click();URL.revokeObjectURL(link.href);});
populateCategories();$('date').value=new Date().toISOString().slice(0,10);$('monthPicker').value=new Date().toISOString().slice(0,7);render();initializeDriveClient();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
