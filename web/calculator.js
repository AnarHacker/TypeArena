(() => {
  const dialog=document.getElementById("calculator"), display=document.getElementById("calc-display");
  let current="0", stored=null, operator=null, resetNext=false, previousFocus=null;
  function show(){display.value=current;display.textContent=current;}
  function open(){if(dialog.open)return;previousFocus=document.activeElement;dialog.showModal();show();document.getElementById("calc-keys").querySelector("button").focus();}
  function close(){if(dialog.open)dialog.close();}
  document.getElementById("calc-open").addEventListener("click",open);
  document.getElementById("calc-close").addEventListener("click",close);
  dialog.addEventListener("close",()=>previousFocus?.focus());
  dialog.addEventListener("click",event=>{if(event.target===dialog)close();});
  function calculate(){if(stored===null||!operator)return;const a=stored,b=Number(current);let value;
    if(operator==="+")value=a+b;else if(operator==="-")value=a-b;else if(operator==="*")value=a*b;else if(b===0){current="Cannot divide by zero";stored=null;operator=null;resetNext=true;show();return;}else value=a/b;
    current=String(Number(value.toPrecision(11)));stored=null;operator=null;resetNext=true;show();}
  function press(action,value){
    if(action==="digit"){if(resetNext||current==="0"||current==="Cannot divide by zero"){current=value;resetNext=false;}else if(current.length<14)current+=value;}
    else if(action==="decimal"){if(resetNext){current="0.";resetNext=false;}else if(!current.includes("."))current+=".";}
    else if(action==="clear"){current="0";stored=null;operator=null;resetNext=false;}
    else if(action==="back"){if(resetNext||current.length<2)current="0";else current=current.slice(0,-1);resetNext=false;}
    else if(action==="operator"){if(operator&&!resetNext)calculate();stored=Number(current);operator=value;resetNext=true;}
    else if(action==="equals")calculate();show();
  }
  document.getElementById("calc-keys").addEventListener("click",event=>{const button=event.target.closest("button[data-calc]");if(button)press(button.dataset.calc,button.dataset.value);});
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"){event.preventDefault();if(dialog.open)close();else open();return;}
    if(!dialog.open)return;
    if(/^[0-9]$/.test(event.key)){press("digit",event.key);event.preventDefault();}
    else if(event.key==="."){press("decimal");event.preventDefault();}
    else if(["+","-","*","/"].includes(event.key)){press("operator",event.key);event.preventDefault();}
    else if(event.key==="Enter"||event.key==="="){press("equals");event.preventDefault();}
    else if(event.key==="Backspace"){press("back");event.preventDefault();}
    else if(event.key==="Delete"){press("clear");event.preventDefault();}
  });
})();
