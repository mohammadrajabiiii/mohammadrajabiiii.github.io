import {createClient} from "https://esm.sh/@supabase/supabase-js@2";
const URL="YOUR_SUPABASE_PROJECT_URL",KEY="YOUR_SUPABASE_ANON_KEY";
const ready=URL.startsWith("https://")&&!URL.includes("YOUR_")&&!KEY.includes("YOUR_");
const db=ready?createClient(URL,KEY):null,$=id=>document.getElementById(id);
const S={books:[],sessions:[],filter:"all",goal:20,editing:null,progress:null};
const statuses={reading:"Reading",want:"Want to read",finished:"Finished",paused:"Paused / DNF"};
const today=()=>new Date().toISOString().slice(0,10),year=new Date().getFullYear();
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function notify(t){$("toast").textContent=t;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200)}
async function init(){
 $("signout").onclick=()=>db.auth.signOut();
 if(!ready){$("auth-message").textContent="Cloud storage is not connected. Follow reading/SETUP.md in the repository to connect it.";return}
 $("login-form").onsubmit=async e=>{e.preventDefault();$("auth-message").textContent="Sending…";const {error}=await db.auth.signInWithOtp({email:$("email").value.trim(),options:{emailRedirectTo:location.href}});$("auth-message").textContent=error?error.message:"Check your email for the sign-in link."};
 const {data:{session}}=await db.auth.getSession();if(session)await enter(session.user);
 db.auth.onAuthStateChange(async(_,session)=>{if(session)await enter(session.user);else{$("auth-view").hidden=false;$("app-view").hidden=true;$("signout").hidden=true}});
 bind();
}
function bind(){
 $("add-book").onclick=()=>editBook();$("first-add").onclick=()=>editBook();
 document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
 document.querySelectorAll("dialog").forEach(d=>d.onclick=e=>{if(e.target===d)d.close()});
 $("book-form").onsubmit=saveBook;$("lookup-btn").onclick=lookup;$("lookup").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();lookup()}};
 $("search").oninput=renderBooks;$("sort").onchange=renderBooks;
 document.querySelectorAll("[data-filter]").forEach(b=>b.onclick=()=>{S.filter=b.dataset.filter;document.querySelectorAll("[data-filter]").forEach(x=>x.classList.toggle("active",x===b));renderBooks()});
 $("progress-form").onsubmit=saveProgress;$("edit-goal").onclick=()=>{$("goal-input").value=S.goal;$("goal-dialog").showModal()};
 $("goal-form").onsubmit=saveGoal;$("export").onclick=exportCSV;$("privacy").onclick=()=>$("privacy-dialog").showModal();$("backup").onclick=exportJSON;
}
async function enter(user){$("auth-view").hidden=true;$("app-view").hidden=false;$("signout").hidden=false;await load()}
async function load(){
 const [b,s,p]=await Promise.all([db.from("books").select("*").order("updated_at",{ascending:false}),db.from("reading_sessions").select("*").order("read_on"),db.from("reading_profiles").select("annual_goal").maybeSingle()]);
 if(b.error||s.error){notify("Could not load your library");return}
 S.books=b.data||[];S.sessions=s.data||[];S.goal=p.data?.annual_goal||20;render()
}
function editBook(b=null){
 S.editing=b?.id||null;$("book-form").reset();$("results").innerHTML="";$("dialog-title").textContent=b?"Edit book":"Add a book";
 $("title").value=b?.title||"";$("author").value=b?.author||"";$("total").value=b?.total_pages||"";$("page").value=b?.current_page||"";$("status").value=b?.status||"want";$("rating").value=b?.rating||"";$("note").value=b?.note||"";$("book-dialog").showModal()
}
async function lookup(){
 const q=$("lookup").value.trim();if(!q)return;$("results").textContent="Searching…";
 try{const r=await fetch("https://openlibrary.org/search.json?"+new URLSearchParams({q,limit:"6",fields:"key,title,author_name,number_of_pages_median,cover_i"}));const data=await r.json();$("results").innerHTML="";
 (data.docs||[]).forEach(x=>{const row=document.createElement("div");row.className="result";const info=document.createElement("div");info.innerHTML="<strong>"+safe(x.title)+"</strong>"+safe((x.author_name||[]).slice(0,2).join(", "));const use=document.createElement("button");use.type="button";use.textContent="Use";use.onclick=()=>{$("title").value=x.title||"";$("author").value=(x.author_name||[]).join(", ");$("total").value=x.number_of_pages_median||"";$("book-form").dataset.cover=x.cover_i?"https://covers.openlibrary.org/b/id/"+x.cover_i+"-M.jpg":"";$("book-form").dataset.key=x.key||""};row.append(info,use);$("results").append(row)});
 if(!data.docs?.length)$("results").textContent="No matches. Enter the details manually."
 }catch{$("results").textContent="Search unavailable. Enter details manually."}
}
async function saveBook(e){
 e.preventDefault();const total=Number($("total").value)||null,page=Number($("page").value)||0;
 const payload={title:$("title").value.trim(),author:$("author").value.trim(),total_pages:total,current_page:total?Math.min(page,total):page,status:$("status").value,rating:$("rating").value?Number($("rating").value):null,note:$("note").value.trim(),cover_url:$("book-form").dataset.cover||null,openlibrary_key:$("book-form").dataset.key||null};
 if(payload.status==="finished"){payload.finished_on=today();if(total)payload.current_page=total}
 const query=S.editing?db.from("books").update(payload).eq("id",S.editing):db.from("books").insert(payload);
 const {error}=await query;if(error){$("book-error").textContent=error.message;return}
 $("book-dialog").close();await load();notify("Book saved")
}
function render(){
 const reading=S.books.filter(b=>b.status==="reading"),finished=S.books.filter(b=>b.status==="finished"&&b.finished_on?.startsWith(String(year))),pages=S.sessions.filter(s=>s.read_on?.startsWith(String(year))).reduce((n,s)=>n+Number(s.pages_read||0),0);
 $("stat-reading").textContent=reading.length;$("stat-finished").textContent=finished.length;$("stat-pages").textContent=pages.toLocaleString();$("goal-count").textContent=finished.length+" / "+S.goal;$("goal-fill").style.width=Math.min(100,finished.length/S.goal*100)+"%";
 $("current-section").hidden=!reading.length;$("current-list").innerHTML=reading.map(b=>'<article class="current-row"><img class="cover" src="'+safe(b.cover_url||"")+'" onerror="this.style.visibility=\'hidden\'"><div><span class="book-title">'+safe(b.title)+'</span><span class="book-author">'+safe(b.author)+'</span><div class="track"><i style="width:'+(b.total_pages?Math.min(100,100*b.current_page/b.total_pages):0)+'%"></i></div></div><button data-progress="'+b.id+'">Log pages</button></article>').join("");
 const counts={all:S.books.length,reading:0,want:0,finished:0,paused:0};S.books.forEach(b=>counts[b.status]++);Object.keys(counts).forEach(k=>{const el=$("n-"+k);if(el)el.textContent=counts[k]});
 renderBooks();renderMonths()
}
function renderBooks(){
 const q=$("search").value.toLowerCase();let list=S.books.filter(b=>(S.filter==="all"||b.status===S.filter)&&((b.title+" "+(b.author||"")).toLowerCase().includes(q)));
 const sort=$("sort").value;list.sort((a,b)=>sort==="title"?a.title.localeCompare(b.title):sort==="rating"?(b.rating||0)-(a.rating||0):new Date(b.updated_at)-new Date(a.updated_at));
 $("books").innerHTML=list.map(b=>'<article class="book-row"><img class="cover" src="'+safe(b.cover_url||"")+'" onerror="this.style.visibility=\'hidden\'"><div><button class="book-title" data-edit="'+b.id+'">'+safe(b.title)+'</button><div class="book-author">'+safe(b.author||"Unknown author")+'</div><div class="book-meta">'+(b.rating?"★ "+b.rating+" · ":"")+(b.total_pages?(b.current_page||0)+" / "+b.total_pages+" pages · ":"")+statuses[b.status]+'</div></div><div class="row-tools">'+(b.status==="reading"?'<button data-progress="'+b.id+'">Log pages</button>':"")+'<button data-actions="'+b.id+'">···</button></div></article>').join("");
 $("empty").hidden=!!list.length||!!q||S.books.length>0;
 $("books").querySelectorAll("[data-edit]").forEach(x=>x.onclick=()=>editBook(S.books.find(b=>b.id===x.dataset.edit)));
 $("books").querySelectorAll("[data-progress]").forEach(x=>x.onclick=()=>openProgress(S.books.find(b=>b.id===x.dataset.progress)));
 $("books").querySelectorAll("[data-actions]").forEach(x=>x.onclick=()=>actions(S.books.find(b=>b.id===x.dataset.actions)));
 $("current-list").querySelectorAll("[data-progress]").forEach(x=>x.onclick=()=>openProgress(S.books.find(b=>b.id===x.dataset.progress)))
}
function renderMonths(){
 const names=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 $("months").className="activity-grid";$("months").innerHTML=names.map((m,i)=>{const n=S.sessions.filter(s=>{const d=new Date(s.read_on+"T12:00:00");return d.getFullYear()===year&&d.getMonth()===i}).reduce((a,s)=>a+Number(s.pages_read||0),0),level=n===0?0:n<40?1:n<120?2:3;return '<div class="month"><i data-level="'+level+'" title="'+m+": "+n+' pages"></i>'+m+'</div>'}).join("")
}
function openProgress(b){S.progress=b;$("progress-name").textContent=b.title;$("progress-page").value=b.current_page||0;$("progress-page").max=b.total_pages||"";$("session-note").value="";$("progress-dialog").showModal()}
async function saveProgress(e){
 e.preventDefault();const b=S.progress,p=Number($("progress-page").value);if(p<Number(b.current_page||0)||p<0||(b.total_pages&&p>b.total_pages)){notify("Enter a valid page after your previous progress.");return}
 const {error}=await db.from("reading_sessions").insert({book_id:b.id,pages_read:p-Number(b.current_page||0),current_page:p,note:$("session-note").value.trim(),read_on:today()});if(error){notify("Session could not be saved");return}
 const patch={current_page:p};if(b.total_pages&&p>=b.total_pages){patch.status="finished";patch.finished_on=today()}
 const u=await db.from("books").update(patch).eq("id",b.id);if(u.error){notify("Progress update failed");return}
 $("progress-dialog").close();await load();notify("Session saved")
}
async function actions(b){
 const a=prompt("Type edit, finished, paused, want, or delete","edit");if(!a)return;if(a==="edit"){editBook(b);return}
 if(a==="delete"&&!confirm("Delete this book and its sessions?"))return;
 if(a==="delete"){const {error}=await db.from("books").delete().eq("id",b.id);if(error){notify(error.message);return}}
 else if(["finished","paused","want"].includes(a)){const patch={status:a};if(a==="finished"){patch.finished_on=today();if(b.total_pages)patch.current_page=b.total_pages}const {error}=await db.from("books").update(patch).eq("id",b.id);if(error){notify(error.message);return}}
 else{notify("Action not recognized");return}await load();notify("Library updated")
}
async function saveGoal(e){e.preventDefault();const goal=Math.max(1,Math.min(500,Number($("goal-input").value)||20));const {error}=await db.from("reading_profiles").upsert({user_id:(await db.auth.getUser()).data.user.id,annual_goal:goal});if(error){notify(error.message);return}S.goal=goal;$("goal-dialog").close();render();notify("Goal saved")}
function download(name,type,data){const u=URL.createObjectURL(new Blob([data],{type})),a=document.createElement("a");a.href=u;a.download=name;a.click();URL.revokeObjectURL(u)}
function exportJSON(){download("reading-backup-"+today()+".json","application/json",JSON.stringify({exported_at:new Date().toISOString(),books:S.books,sessions:S.sessions,annual_goal:S.goal},null,2))}
function exportCSV(){const cols=["title","author","status","current_page","total_pages","rating","finished_on","note"];const csv=[cols.join(","),...S.books.map(b=>cols.map(k=>'"'+String(b[k]??"").replace(/"/g,'""')+'"').join(","))].join("\n");download("reading-library-"+today()+".csv","text/csv",csv)}
init();