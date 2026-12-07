(() => {
  const $ = id => document.getElementById(id);
  let game=null, poller=null, lastCorrect=-1,lastRaceWpm=-1,lastRaceAcc=-1,lastSoloWpm=-1,lastSoloAcc=-1, raceStarted=0, soloStarted=0, raceDone=false, soloDone=false, soloMode="words10", soloSamples=[], sampleTime=0, sampleChars=0, sampleCorrect=0;
  async function request(url, data) {
    const options=data?{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(data)}:{cache:"no-store"};
    const response=await fetch(url,options); const result=await response.json();
    if(!response.ok||result.error)throw new Error(result.error||"The request failed. Please try again.");return result;
  }
  function status(id,message){$(id).textContent=message;}  function pulse(id){const node=$(id);node.classList.remove("metric-pop");void node.offsetWidth;node.classList.add("metric-pop");}
  function markTypingError(input,wrong){const stage=input.closest(".type-stage");if(!stage)return;stage.classList.toggle("has-error",wrong);if(wrong){stage.classList.remove("mistake-pulse");void stage.offsetWidth;stage.classList.add("mistake-pulse");}}
  if(matchMedia("(pointer:fine)").matches){document.addEventListener("pointermove",event=>{document.documentElement.style.setProperty("--pointer-x",`${event.clientX}px`);document.documentElement.style.setProperty("--pointer-y",`${event.clientY}px`);const emblem=document.querySelector(".hero-emblem");if(emblem&&!emblem.matches(":hover"))return;const r=emblem?.getBoundingClientRect();if(r){emblem.style.setProperty("--tilt-x",`${((event.clientX-r.left-r.width/2)/r.width*9).toFixed(1)}deg`);emblem.style.setProperty("--tilt-y",`${(-((event.clientY-r.top-r.height/2)/r.height*9)).toFixed(1)}deg`);}});document.querySelector(".hero-emblem")?.addEventListener("pointerleave",e=>{e.currentTarget.style.setProperty("--tilt-x","0deg");e.currentTarget.style.setProperty("--tilt-y","0deg");});}
  function modeLabel(mode){return mode==="sentence"?"Sentence":"10 words";}
  function showPrompt(id,text,input){
    const node=$(id); node.replaceChildren();
    for(const char of text){const span=document.createElement("span");span.className="prompt-char";span.textContent=char;node.append(span);}
    input.value=""; input.disabled=false;
  }
  function paint(id,text,value){
    const chars=$(id).children; let correct=0;
    for(let i=0;i<chars.length;i++){
      chars[i].classList.remove("char-correct","char-error","char-current");
      if(i<value.length){if(value[i]===text[i]){chars[i].classList.add("char-correct");correct++;}else chars[i].classList.add("char-error");}
    }
    if(value.length<chars.length)chars[value.length]?.classList.add("char-current");
    return {correct,accuracy:value.length?Math.round(correct/value.length*100):100};
  }
  function score(correct,started){return started?Math.round(correct/5/((performance.now()-started)/60000)):0;}
  function restartSolo(){
    if($("solo-results").open)$("solo-results").close();
    const input=$("solo-input");if(!input||$("solo-game").hidden)return;
    const prompt=[...$("solo-prompt").children].map(c=>c.textContent).join("");
    input.disabled=false;input.value="";soloStarted=0;soloDone=false;lastSoloWpm=-1;lastSoloAcc=-1;$("solo-progress").style.width="0%";$("solo-progress").parentElement.setAttribute("aria-valuenow","0");lastSoloWpm=-1;lastSoloAcc=-1;$("solo-progress").style.width="0%";$("solo-progress").parentElement.setAttribute("aria-valuenow","0");soloSamples=[];sampleTime=0;sampleChars=0;sampleCorrect=0;
    paint("solo-prompt",prompt,"");$("solo-timer").textContent="0.0s";$("solo-wpm").textContent="0 WPM";$("solo-accuracy").textContent="100%";status("solo-result","");input.focus();
  }
  function drawSoloChart(duration){
    const svg=$("solo-chart"),ns="http://www.w3.org/2000/svg",W=760,H=260,left=48,right=18,top=14,bottom=32;
    svg.replaceChildren();const maxTime=Math.max(1000,duration),maxSpeed=Math.max(40,Math.ceil(Math.max(0,...soloSamples.map(s=>s.raw))/20)*20);
    const add=(tag,attrs,text)=>{const el=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,String(value));if(text)el.textContent=text;svg.append(el);return el;};
    for(let i=0;i<=4;i++){const y=top+(H-top-bottom)*i/4;add("line",{x1:left,y1:y,x2:W-right,y2:y,class:"chart-grid"});add("text",{x:4,y:y+4,class:"chart-label"},String(Math.round(maxSpeed*(4-i)/4)));}
    const points=soloSamples.length?soloSamples:[{time:0,net:0,raw:0},{time:duration,net:0,raw:0}];
    for(const [key,className] of [["raw","chart-raw"],["net","chart-net"]]){const d=points.map((p,i)=>`${i?"L":"M"}${left+(W-left-right)*Math.min(1,p.time/maxTime)} ${top+(H-top-bottom)*(1-Math.min(1,p[key]/maxSpeed))}`).join(" ");add("path",{d,class:className});}
    add("text",{x:left,y:H-6,class:"chart-label"},"0s");add("text",{x:W-right-25,y:H-6,class:"chart-label"},`${(duration/1000).toFixed(1)}s`);
  }
  function finishSolo(prompt,typed,progress,wpm){
    soloDone=true;$("solo-input").disabled=true;const elapsed=Math.max(1,performance.now()-soloStarted),raw=Math.round(typed.length/5/(elapsed/60000));
    const rates=soloSamples.map(s=>s.net),mean=rates.reduce((sum,n)=>sum+n,0)/Math.max(1,rates.length),variance=rates.reduce((sum,n)=>sum+(n-mean)**2,0)/Math.max(1,rates.length),consistency=mean?Math.max(0,Math.round(100-Math.sqrt(variance)/mean*100)):100;
    const key=`kosen-typing-best-${soloMode}`,best=Math.max(Number(localStorage.getItem(key)||0),wpm);localStorage.setItem(key,String(best));$("solo-best").textContent=`Best: ${best} WPM`;
    $("result-prompt").textContent=modeLabel(soloMode);$("result-wpm").textContent=String(wpm);$("result-raw").textContent=String(raw);$("result-accuracy").textContent=`${progress.accuracy}%`;$("result-consistency").textContent=`${consistency}%`;
    $("result-chars").textContent=`${progress.correct} correct characters · ${typed.length-progress.correct} incorrect · ${typed.length} typed`;
    drawSoloChart(elapsed);$("solo-results").showModal();$("results-close").focus();status("solo-result",`Nice run — ${wpm} WPM at ${progress.accuracy}% accuracy.`);
    request("/api/score",{name:$("nickname").value||"Solo player",mode:soloMode,wpm:Math.max(1,Math.min(300,wpm))}).then(loadBoard).catch(()=>{});
  }
  async function loadBoard(){
    try{const mode=$("board-mode").value;const data=await request(`/api/leaderboard?mode=${mode}`);const list=$("global-board");list.replaceChildren();
      data.scores.forEach((score,i)=>{const row=document.createElement("li");const rank=document.createElement("span");rank.textContent=String(i+1).padStart(2,"0");const name=document.createElement("strong");name.textContent=score.name;const type=document.createElement("span");type.textContent=modeLabel(score.mode);const wpm=document.createElement("b");wpm.textContent=`${score.wpm} WPM`;row.append(rank,name,type,wpm);row.style.setProperty("--row-delay",`${Math.min(i*45,360)}ms`);list.append(row);});
      $("board-empty").hidden=data.scores.length>0;
    }catch(error){status("board-empty",error.message);}
  }
  function switchTab(id){for(const tab of document.querySelectorAll(".typing-tabs button")){const active=tab.dataset.tab===id;tab.classList.toggle("active",active);tab.setAttribute("aria-current",active?"page":"false");}for(const view of document.querySelectorAll(".tab-view")){view.hidden=view.id!==id&&!(id==="race-view"&&view.id==="lobby"&&!$("lobby").hidden);}if(id==="leaderboard-view")loadBoard();}
  document.querySelectorAll(".typing-tabs button").forEach(tab=>tab.addEventListener("click",()=>switchTab(tab.dataset.tab)));
  $("create-room").addEventListener("click",async()=>{try{game=await request("/api/create",{name:$("nickname").value,mode:$("race-mode").value});beginLobby(true);}catch(e){status("message",e.message);}});
  $("join-room").addEventListener("click",async()=>{try{game=await request("/api/join",{name:$("nickname").value,code:$("room-code").value});beginLobby(false);}catch(e){status("message",e.message);}});
  function beginLobby(host){$("entry").hidden=true;$("lobby").hidden=false;$("lobby").classList.add("tab-view");$("code-display").textContent=game.code;$("start-race").hidden=!host;switchTab("race-view");clearInterval(poller);poller=setInterval(refresh,800);refresh();}
  async function refresh(){if(!game)return;try{const data=await request(`/api/room?code=${encodeURIComponent(game.code)}&player=${encodeURIComponent(game.player)}`);drawRacers(data.players);$("lobby-note").textContent=data.started?"Race in progress":`${data.players.length}/8 players · waiting for the host`;if(!data.started)return;
      $("race").hidden=false;$("start-race").hidden=true;if(!raceStarted){raceStarted=performance.now();showPrompt("prompt",data.prompt,$("race-input"));$("race-input").focus();}
      const input=$("race-input"),value=input.value.slice(0,data.prompt.length),progress=paint("prompt",data.prompt,value),wpm=score(progress.correct,raceStarted);
      $("clock").textContent=`${Math.floor(data.elapsed/60)}:${String(data.elapsed%60).padStart(2,"0")}`;$("live-wpm").textContent=`${wpm} WPM`;$("accuracy").textContent=`${progress.accuracy}%`;
      const rp=Math.round(value.length/Math.max(1,data.prompt.length)*100),rbar=$("race-progress");rbar.style.width=`${rp}%`;rbar.parentElement.setAttribute("aria-valuenow",String(rp));if(wpm!==lastRaceWpm){lastRaceWpm=wpm;pulse("live-wpm");}if(progress.accuracy!==lastRaceAcc){lastRaceAcc=progress.accuracy;pulse("accuracy");}markTypingError(input,[...value].some((c,i)=>c!==data.prompt[i]));if(progress.correct!==lastCorrect){lastCorrect=progress.correct;request("/api/progress",{code:game.code,player:game.player,correct:progress.correct}).catch(()=>{});}
      drawRacers(data.players,true);
      if(!raceDone&&value.length===data.prompt.length&&progress.correct===data.prompt.length){raceDone=true;input.disabled=true;status("race-status",`Finished at ${wpm} WPM. Your score is on the leaderboard.`);loadBoard();}
    }catch(error){status("lobby-note",error.message);clearInterval(poller);}}
  function drawRacers(players,live=false){const target=$(live?"live-board":"racers");target.replaceChildren();players.forEach((p,i)=>{const li=document.createElement("li"),place=document.createElement("span"),name=document.createElement("strong"),stats=document.createElement("span");place.className="racer-place";place.textContent=String(i+1).padStart(2,"0");name.textContent=p.name;stats.className="racer-score";stats.textContent=`${p.wpm} WPM`;li.append(place,name,stats);target.append(li);});}
  $("start-race").addEventListener("click",async()=>{try{await request("/api/start",{code:game.code,player:game.player});await refresh();}catch(e){status("lobby-note",e.message);}});
  $("race-input").addEventListener("input",()=>{if(game)refresh();});
  $("copy-code").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(game.code);$("copy-code").textContent="Copied";}catch{$("copy-code").textContent=game.code;}});
  $("room-code").addEventListener("input",e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,"");});
  $("solo-start").addEventListener("click",async()=>{try{soloMode=$("solo-mode").value;const data=await request(`/api/solo?mode=${soloMode}`);$("solo-game").hidden=false;showPrompt("solo-prompt",data.prompt,$("solo-input"));soloStarted=0;soloDone=false;lastSoloWpm=-1;lastSoloAcc=-1;$("solo-progress").style.width="0%";$("solo-progress").parentElement.setAttribute("aria-valuenow","0");soloSamples=[];sampleTime=0;sampleChars=0;sampleCorrect=0;status("solo-result","");$("solo-input").focus();const key=`kosen-typing-best-${soloMode}`;$("solo-best").textContent=`Best: ${localStorage.getItem(key)||0} WPM`; }catch(e){status("solo-result",e.message);}});
  $("solo-input").addEventListener("input",()=>{
    if(soloDone)return;const input=$("solo-input"),prompt=[...$("solo-prompt").children].map(c=>c.textContent).join("");
    if(input.value.length&&!soloStarted)soloStarted=performance.now();const typed=input.value.slice(0,prompt.length),progress=paint("solo-prompt",prompt,typed),wpm=score(progress.correct,soloStarted),sp=Math.round(typed.length/Math.max(1,prompt.length)*100),sbar=$("solo-progress");sbar.style.width=`${sp}%`;sbar.parentElement.setAttribute("aria-valuenow",String(sp));if(wpm!==lastSoloWpm){lastSoloWpm=wpm;pulse("solo-wpm");}if(progress.accuracy!==lastSoloAcc){lastSoloAcc=progress.accuracy;pulse("solo-accuracy");}markTypingError(input,[...typed].some((c,i)=>c!==prompt[i]));
    $("solo-wpm").textContent=`${wpm} WPM`;$("solo-accuracy").textContent=`${progress.accuracy}%`;
    $("solo-timer").textContent=soloStarted?`${((performance.now()-soloStarted)/1000).toFixed(1)}s`:"0.0s";
    if(soloStarted){const now=performance.now()-soloStarted;if(now-sampleTime>=100||typed.length===prompt.length){const elapsed=Math.max(100,now-sampleTime),chars=typed.length,deltaChars=Math.max(0,chars-sampleChars),deltaCorrect=Math.max(0,progress.correct-sampleCorrect);soloSamples.push({time:now,net:deltaCorrect*12000/elapsed,raw:deltaChars*12000/elapsed});sampleTime=now;sampleChars=chars;sampleCorrect=progress.correct;}}
    if(typed.length===prompt.length&&progress.correct===prompt.length)finishSolo(prompt,typed,progress,wpm);
  });
  $("solo-restart").addEventListener("click",restartSolo);
  $("result-restart").addEventListener("click",restartSolo);
  $("results-close").addEventListener("click",()=>$("solo-results").close());
  $("solo-results").addEventListener("close",()=>$("solo-restart").focus());
  document.addEventListener("keydown",event=>{
    if(event.key!=="Tab"||$("calculator").open||$("solo-view").hidden||$("solo-game").hidden)return;
    const results=$("solo-results").open,target=event.target;
    if(results||target.id==="solo-input"||target.id==="solo-restart"){event.preventDefault();restartSolo();}
  });  $("board-mode").addEventListener("change",loadBoard);
})();
