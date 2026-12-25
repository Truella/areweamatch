const main=document.querySelector('main'), art='<img src="/hearts.svg" alt="Two smiling hearts holding hands">'
const questions=[
['What’s your ideal Friday night?','Movie night at home','Dinner with friends','Dancing until late'],
['How do you plan a trip?','A detailed itinerary','A few must-see spots','Figure it out on arrival'],
['How often do you like to text?','Throughout the day','A check-in or two','Only to make plans'],
['What helps after a tough day?','A listening ear','Practical advice','Some time alone'],
['What’s your perfect getaway?','A quiet beach','A bustling city','A mountain cabin'],
['How do you handle a disagreement?','Talk immediately','Cool off first','Write down my thoughts'],
['You get a surprise bonus. What comes first?','Save it','Plan an experience','Buy something special'],
['How do you show you care?','Thoughtful words','Quality time','Small acts of service'],
['When do you feel most alive?','Early morning','Midday','Late at night'],
['What matters most in a relationship?','Shared adventures','Emotional security','Making each other laugh']]
let id=location.hash.slice(1), answers=[],timer
function show(html){main.innerHTML='<article>'+art+html+'</article>';window.scrollTo(0,0)}
function home(){
 main.innerHTML=art+'<h1>How <i>compatible</i><br>are you two?</h1><p>Answer 10 fun questions, share a link, and see how well you and your person match.</p><button class="primary" onclick="ask(0)">Start the quiz　→</button><small>Free · 2 minutes · No sign-up</small><p><a href="/" style="font:600 16px Arial;letter-spacing:normal;color:#ab2046">Explore dating, friendship and bestie templates →</a></p><section>'+['Answer questions','Share your link','See your match'].map((s,i)=>'<div><b><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="'+['M4 16L17 3L21 7L8 20L3 21Z M14 6L18 10','M10 14L14 10M8 11L5 14A4 4 0 0 0 11 20L14 17M16 13L19 10A4 4 0 0 0 13 4L10 7','M12 21L3 12C-2 5 7 0 12 7C17 0 26 5 21 12Z'][i]+'"/></svg></b>'+s+'</div>').join('')+'</section>'
}
function ask(n){
 const [q,...opts]=questions[n]
 show('<small>Question '+(n+1)+' of 10</small><progress max="10" value="'+(n+1)+'"></progress><h2>'+q+'</h2>'+opts.map((s,i)=>'<button class="choice '+(answers[n]===i?'selected':'')+'" onclick="choose('+n+','+i+')">'+s+'</button>').join('')+'<button onclick="'+(n?'ask('+(n-1)+')':id?'invite()':'home()')+'">← Back</button>')
}
function choose(n,i){answers[n]=i;n===9?sync(true):ask(n+1)}
function invite(){show('<h2>It’s your turn!</h2><p>Answer the same 10 questions to reveal your match. Anyone with this link can see both sets of answers once you finish.</p><button class="primary" onclick="ask(0)">Start the quiz →</button>')}
async function sync(post=false,poll=false){
 clearTimeout(timer)
 if(!poll)show('<p role="status">'+(post?'Saving your answers…':'Checking your invitation…')+'</p>')
 try{
 const r=await fetch('/api/social?op=classic'+(id?'&pair='+id:''),{signal:AbortSignal.timeout(20000),...(post?{method:'POST',body:JSON.stringify(answers)}:{})})
 if(r.status===409)return sync()
 if(r.status===404||r.status===400)return show('<p>This link is invalid or has expired.</p><a href="/classic.html">Start over</a>')
 if(!r.ok)throw Error()
 const data=await r.json()
 if(data.id){id=data.id;history.replaceState(null,'','#'+id);localStorage.setItem(id,'creator')}
 if(data.a)return results(data.a,data.b)
 if(!localStorage.getItem(id))return invite()
 if(!poll){
 show('<h2>Send your link</h2><p>Share with one person. Keep this link to see your results when they finish.</p><input readonly aria-label="Quiz link" onclick="this.select()"><button class="primary" onclick="copyLink(this)">Copy link</button><small>Waiting for their answers…</small><small>Anyone with the link can see both sets of answers. Expires in 7 days.</small>')
 document.querySelector('input').value=location.href}
 timer=setTimeout(()=>sync(false,true),4000)
 }catch{show('<p>We couldn’t load your quiz. Check your connection and try again.</p><button onclick="sync('+post+')">Try again</button>')}
}
async function copyLink(b){try{await navigator.clipboard.writeText(location.href);b.textContent='Copied!'}catch{document.querySelector('input').select();b.textContent='Link selected — copy manually'}}
function results(a,b){
 show('<h2>You’re a <i>'+a.filter((v,i)=>v===b[i]).length*10+'% match!</i></h2><p>Every shared answer counts for 10%. Just for fun, of course.</p><a href="/classic.html" style="font: bold 17px Arial;letter-spacing:0">Take another quiz →</a>'+questions.map(([q,...opts],i)=>'<details><summary>'+(a[i]===b[i]?'❤️ ':'')+q+'</summary>Creator · '+opts[a[i]]+'<br>Guest · '+opts[b[i]]+'</details>').join(''))
}
onhashchange=()=>location.reload()
id?sync():home()
