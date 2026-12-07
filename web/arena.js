(() => {
  const $ = id => document.getElementById(id);
  let game=null, poller=null, lastCorrect=-1, raceStarted=0, soloStarted=0, raceDone=false, soloDone=false, soloMode="words10";
  async function request(url, data) {
    const options=data?{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams(data)}:{cache:"no-store"};
    const response=await fetch(url,options); const result=await response.json();
    if(!response.ok||result.error)throw new Error(result.error||"The request failed. Please try again.");return result;
  }
  function status(id,message){$(id).textContent=message;}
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
  async function loadBoard(){
    try{const mode=$("board-mode").value;const data=await request(`/api/leaderboard?mode=${mode}`);const list=$("global-board");list.replaceChildren();
      data.scores.forEach((score,i)=>{const row=document.createElement("li");const rank=document.createElement("span");rank.textContent=String(i+1).padStart(2,"0");const name=document.createElement("strong");name.textContent=score.name;const type=document.createElement("span");type.textContent=modeLabel(score.mode);const wpm=document.createElement("b");wpm.textContent=`${score.wpm} WPM`;row.append(rank,name,type,wpm);list.append(row);});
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
      if(progress.correct!==lastCorrect){lastCorrect=progress.correct;request("/api/progress",{code:game.code,player:game.player,correct:progress.correct}).catch(()=>{});}
      drawRacers(data.players,true);
      if(!raceDone&&value.length===data.prompt.length&&progress.correct===data.prompt.length){raceDone=true;input.disabled=true;status("race-status",`Finished at ${wpm} WPM. Your score is on the leaderboard.`);loadBoard();}
    }catch(error){status("lobby-note",error.message);clearInterval(poller);}}
  function drawRacers(players,live=false){const target=$(live?"live-board":"racers");target.replaceChildren();players.forEach((p,i)=>{const li=document.createElement("li"),place=document.createElement("span"),name=document.createElement("strong"),stats=document.createElement("span");place.className="racer-place";place.textContent=String(i+1).padStart(2,"0");name.textContent=p.name;stats.className="racer-score";stats.textContent=`${p.wpm} WPM`;li.append(place,name,stats);target.append(li);});}
  $("start-race").addEventListener("click",async()=>{try{await request("/api/start",{code:game.code,player:game.player});await refresh();}catch(e){status("lobby-note",e.message);}});
  $("race-input").addEventListener("input",()=>{if(game)refresh();});
  $("copy-code").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(game.code);$("copy-code").textContent="Copied";}catch{$("copy-code").textContent=game.code;}});
  $("room-code").addEventListener("input",e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g,"");});
  $("solo-start").addEventListener("click",async()=>{try{soloMode=$("solo-mode").value;const data=await request(`/api/solo?mode=${soloMode}`);$("solo-game").hidden=false;$("solo-input").disabled=false;showPrompt("solo-prompt",data.prompt,$("solo-input"));soloStarted=0;soloDone=false;status("solo-result","");$("solo-input").focus();const key=`kosen-typing-best-${soloMode}`;$("solo-best").textContent=`Best: ${localStorage.getItem(key)||0} WPM`; }catch(e){status("solo-result",e.message);}});
  $("solo-input").addEventListener("input",()=>{if(soloDone)return;const input=$("solo-input"),prompt=[...$("solo-prompt").children].map(c=>c.textContent).join("");if(input.value.length&&!soloStarted)soloStarted=performance.now();const typed=input.value.slice(0,prompt.length),progress=paint("solo-prompt",prompt,typed),wpm=score(progress.correct,soloStarted);$("solo-wpm").textContent=`${wpm} WPM`;$("solo-accuracy").textContent=`${progress.accuracy}%`;$("solo-timer").textContent=soloStarted?`${((performance.now()-soloStarted)/1000).toFixed(1)}s`:"0.0s";if(typed.length===prompt.length&&progress.correct===prompt.length){soloDone=true;input.disabled=true;const key=`kosen-typing-best-${soloMode}`,best=Math.max(Number(localStorage.getItem(key)||0),wpm);localStorage.setItem(key,String(best));$("solo-best").textContent=`Best: ${best} WPM`;status("solo-result",`Nice run — ${wpm} WPM at ${progress.accuracy}% accuracy.`);request("/api/score",{name:$("nickname").value||"Solo player",mode:soloMode,wpm:Math.max(1,Math.min(300,wpm))}).then(loadBoard).catch(()=>{});}});
  $("board-mode").addEventListener("change",loadBoard);
})();
