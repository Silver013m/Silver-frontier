export const missions = [
["THE FALL","First Contact","Secure the entry street and eliminate nearby hostiles."],
["THE FALL","Broken Streets","Cross the damaged avenue and secure the route."],
["THE FALL","Evacuation","Protect civilians and clear the evacuation corridor."],
["THE FALL","Last Signal","Restore the field transmitter and recover its signal."],
["SILENT CITY","Dark District","Search the residential district for survivors."],
["SILENT CITY","Underground","Explore the underground access tunnels."],
["SILENT CITY","Hostage","Reach the hostages and secure their safe exit."],
["SILENT CITY","Dead Frequency","Locate the source of the hostile transmission."],
["ENEMY LINES","Industrial Zone","Search the industrial complex for evidence."],
["ENEMY LINES","Convoy","Intercept the hostile convoy and recover its cargo."],
["ENEMY LINES","The Informant","Meet the informant and secure the intelligence."],
["ENEMY LINES","No Way Back","Reach the extraction point under pressure."],
["THE TRUTH","Black Archive","Recover records from the classified archive."],
["THE TRUTH","False Flag","Uncover evidence behind the attack."],
["THE TRUTH","Betrayal","Identify the compromised command contact."],
["THE TRUTH","Extraction Point","Choose between rescuing a teammate and securing evidence."],
["COLLAPSE","Red Storm","Defend the allied position."],
["COLLAPSE","Last Fortress","Secure the command fortress."],
["COLLAPSE","Broken Alliance","Choose which faction will support the final operation."],
["COLLAPSE","Final Countdown","Stop the BLACK VEIL operation."],
["RED ZONE","Into the Zone","Enter the restricted command district."],
["RED ZONE","The Last Order","Confront General Victor Kane."],
["RED ZONE","Point of No Return","Make the final strategic decision."],
["RED ZONE","Red Zone","Determine the fate of VANTAGE."]
].map((m,i)=>({id:i+1,chapter:m[0],title:m[1],objective:m[2]}));

const KEY="silver-frontier-red-zone-v1";
const defaults=()=>({unlocked:1,completed:[],decisions:{},civilians:0,intel:0,squadAlive:3,alliance:"undecided"});
function read(){try{return {...defaults(),...JSON.parse(localStorage.getItem(KEY)||"{}")}}catch{return defaults()}}
let state=read(),active=missions[Math.min(state.unlocked-1,23)];
function save(){try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){console.warn("Progress save unavailable",e)}}
function ensurePanel(){
 let p=document.querySelector("#campaign-panel");
 if(p)return p;
 p=document.createElement("section");p.id="campaign-panel";
 p.innerHTML='<div class="campaign-card"><div class="campaign-kicker">SILVER FRONTIER // RED ZONE</div><h2 id="campaign-heading">MISSION COMPLETE</h2><p id="campaign-copy"></p><div class="campaign-meta" id="campaign-meta"></div><div class="campaign-actions"><button id="campaign-next">NEXT MISSION</button><button id="campaign-close">RETURN TO COMBAT</button></div><div class="campaign-choice" id="campaign-choice"></div></div>';
 document.body.appendChild(p);
 p.querySelector("#campaign-close").onclick=()=>p.classList.remove("visible");
 return p;
}
export function currentMission(){return active}
export function updateHud(){
 const el=document.querySelector("#objective");
 if(el)el.textContent="OPERATION: "+active.title.toUpperCase()+" · "+active.objective.toUpperCase();
}
export function completeMission(stats={}){
 if(state.completed.includes(active.id))return;
 state.completed.push(active.id);
 state.civilians+=stats.civilians||0;
 state.intel+=stats.intel||0;
 state.unlocked=Math.min(24,Math.max(state.unlocked,active.id+1));
 save();
 const p=ensurePanel();
 p.querySelector("#campaign-heading").textContent=active.id===24?"CAMPAIGN COMPLETE":"MISSION COMPLETE";
 p.querySelector("#campaign-copy").textContent=active.title+" — "+active.objective;
 p.querySelector("#campaign-meta").textContent="MISSION "+active.id+" / 24  •  "+active.chapter+"  •  "+state.completed.length+" COMPLETED";
 const next=p.querySelector("#campaign-next");
 next.textContent=active.id===24?"VIEW ENDING":"NEXT MISSION";
 next.onclick=()=>{if(active.id===24){showEnding(p);return}active=missions[active.id];p.classList.remove("visible");updateHud();document.querySelector("#kills").textContent="0 / 5";window.dispatchEvent(new Event("silver-mission-restart"));};
 p.querySelector("#campaign-choice").innerHTML=active.id===16?'<p>Choose your priority:</p><button data-choice="rescue">RESCUE TEAMMATE</button><button data-choice="intel">SECURE INTELLIGENCE</button>':active.id===19?'<p>Choose an ally:</p><button data-choice="civilians">CIVILIAN COUNCIL</button><button data-choice="command">GOVERNMENT FORCES</button>':'';
 p.querySelectorAll("[data-choice]").forEach(b=>b.onclick=()=>{state.decisions[active.id]=b.dataset.choice;if(active.id===19)state.alliance=b.dataset.choice;save();b.parentElement.querySelectorAll("button").forEach(x=>x.disabled=true);});
 p.classList.add("visible");
}
function showEnding(p){
 const rescue=state.decisions[16]==="rescue",exposed=state.intel>=2||state.decisions[16]==="intel";
 let title,body;
 if(state.alliance==="civilians"&&state.civilians>=2){title="LIBERATION";body="VANTAGE is liberated and its people begin rebuilding."}
 else if(rescue&&state.squadAlive>0){title="SACRIFICE";body="The city is saved, but SILVER UNIT pays a heavy price."}
 else if(!exposed){title="BLACK VEIL";body="BLACK VEIL retains control and the conspiracy remains hidden."}
 else{title="EXPOSURE";body="The conspiracy is exposed internationally. VANTAGE faces an uncertain future."}
 p.querySelector("#campaign-heading").textContent="ENDING: "+title;
 p.querySelector("#campaign-copy").textContent=body;
 p.querySelector("#campaign-meta").textContent="CAMPAIGN RECORD SAVED";
 p.querySelector("#campaign-next").textContent="REPLAY FROM BEGINNING";
 p.querySelector("#campaign-next").onclick=()=>{state=defaults();active=missions[0];save();updateHud();p.classList.remove("visible");location.reload()};
 p.querySelector("#campaign-choice").innerHTML="";
}
export function recordDecision(key,value){state.decisions[key]=value;save()}
export function getCampaignState(){return structuredClone(state)}
export function resetCampaign(){state=defaults();active=missions[0];save();updateHud();return getCampaignState()}
updateHud();
