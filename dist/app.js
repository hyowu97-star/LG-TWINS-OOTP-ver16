
const TEAMS = ["키움","두산","한화","NC","KIA","SSG","삼성","롯데","KT","LG"]; // draft order round 1
const TEAM_NAMES = {LG:"LG 트윈스",KT:"KT 위즈",SSG:"SSG 랜더스",삼성:"삼성 라이온즈",롯데:"롯데 자이언츠",KIA:"KIA 타이거즈",NC:"NC 다이노스",두산:"두산 베어스",한화:"한화 이글스",키움:"키움 히어로즈"};
const POS = ["P","C","1B","2B","3B","SS","LF","CF","RF","DH"];
const KBO_SAVE_KEY = "kbo_fm_2026_real_save_v12";
const DRAFT_ROUNDS = 40;

const $ = (s)=>document.querySelector(s);
const el = (tag, cls="", html="")=>{const e=document.createElement(tag); if(cls)e.className=cls; if(html!==undefined)e.innerHTML=html; return e;}
const money = (v)=> (Math.round((Number(v)||0)/10000)/10).toLocaleString()+"억";
const pct = (v)=>Math.max(0,Math.min(99,Math.round(v)))+"%";
const isPitcher = p => p && p.pos==="P";
const isHitter = p => p && p.pos!=="P";
function blankStats(){return {G:0,AB:0,H:0,HR:0,RBI:0,BB:0,SO:0,IP:0,ER:0,W:0,L:0,HLD:0,SV:0};}
function avg(s){return s.AB? (s.H/s.AB).toFixed(3).replace(/^0/,"") : ".000";}
function ops(s){let obp=(s.H+s.BB)/Math.max(1,s.AB+s.BB), slg=(s.H+s.HR*2)/Math.max(1,s.AB); return (obp+slg).toFixed(3).replace(/^0/,"");}
function era(s){return s.IP? (s.ER*9/s.IP).toFixed(2):"-.--";}
function uid(){return Math.random().toString(36).slice(2,9)}
function deepClone(o){return JSON.parse(JSON.stringify(o));}
function pick(arr){return arr[Math.floor(Math.random()*arr.length)]}
function player(id){return game.players.find(p=>String(p.id)===String(id));}
function teamRoster(t){return game.players.filter(p=>p.owner===t);}
function activeRoster(t="LG"){return teamRoster(t).filter(p=>p.level==="1군");}
function farmRoster(t="LG"){return teamRoster(t).filter(p=>p.level==="2군");}
function makeTeams(){return Object.fromEntries(TEAMS.map(t=>[t,{wins:0,losses:0,ties:0,cash:10000000,fans:65,goal:t==="LG"?"5강 진입":"중위권",managerYears:2,coach:"수석코치",revenue:{ticketPrice:22000,seasonTicket:0},infra:{stadium:60,training:60,scouting:55}}]));}
function initGame(){
  const players = PLAYER_DB.map(p=>({...deepClone(p), owner:(p.category==="foreign"||p.category==="asian")?p.originTeam:null, level:null, stats:{season:blankStats(),farm:blankStats()}, history:[], signed:p.category!=="overseasKorean"}));
  return {version:12, startedAt:Date.now(), phase:"draft", day:1, round:1, pickIndex:0, players, teams:makeTeams(), log:["2026시즌 시작. 국내 선수 40라운드 드래프트가 시작됩니다."], draftLog:[], selectedTab:"home", draft:{query:"", pos:"", team:"", view:"board"}, fa:{query:""}, market:{tradeTarget:[], tradeOffer:[], cash:"0", foreignOffer:null}, lineup:{batting:Array.from({length:9},()=>({id:"",pos:""})), rotation:["","","","",""], bullpen:{long:[],setup:[],mopup:[],closer:[]}, bullpenCounts:{long:3,setup:2,mopup:1,closer:1}, pinch:{loadedBases:"",bigLead:"",pinchRunner:""}}, farmLineup:{batting:Array.from({length:9},()=>({id:"",pos:""})), rotation:["","","","",""]}, schedule:buildSchedule(), currentGame:null, editor:{playerId:""}, saveStatus:"자동저장 준비", coach:[], fan:[], awards:[], trades:[], scoutedRookies:[]};
}
function buildSchedule(){
  let s=[]; let id=1; for(let d=1;d<=220;d++){ if(d%7===1) continue; let opp=TEAMS[(d*3)%9]; if(opp==="LG") opp="두산"; let home=d%2?"LG":opp, away=home==="LG"?opp:"LG"; s.push({id:id++, day:d, home, away, played:false, homeScore:null, awayScore:null}); if(s.length>=144)break; } return s;
}
let game = loadLocal() || initGame();

function saveLocal(manual=false){localStorage.setItem(KBO_SAVE_KEY, JSON.stringify(game)); game.saveStatus = manual ? "수동 저장 완료 "+new Date().toLocaleTimeString() : "자동 저장 "+new Date().toLocaleTimeString(); if(manual) toast("저장 완료");}
function loadLocal(){try{let x=localStorage.getItem(KBO_SAVE_KEY);return x?JSON.parse(x):null}catch(e){return null}}
function resetGame(){ if(confirm("새 게임을 시작할까요? 기존 브라우저 저장은 덮어씁니다.")){game=initGame(); saveLocal(true); render();}}
function exportSave(){const blob=new Blob([JSON.stringify(game)],{type:"application/json"}); const a=el("a"); a.href=URL.createObjectURL(blob); a.download="kbo-fm-save.json"; a.click();}
function importSaveText(){let txt=prompt("다른 기기에서 복사한 저장 코드를 붙여넣으세요"); if(!txt)return; try{game=JSON.parse(atob(txt)); saveLocal(true); render();}catch(e){alert("저장 코드가 올바르지 않습니다.");}}
function copySaveCode(){navigator.clipboard?.writeText(btoa(JSON.stringify(game))).then(()=>toast("저장 코드 복사 완료"));}

function toast(msg){let t=el("div","toast",msg); document.body.appendChild(t); setTimeout(()=>t.remove(),1600)}
function addLog(msg){game.log.unshift(msg); game.log=game.log.slice(0,80);}

function draftOrder(){return game.round%2===1?TEAMS:[...TEAMS].reverse();}
function currentDraftTeam(){return draftOrder()[game.pickIndex];}
function draftPool(){return game.players.filter(p=>!p.owner && p.category==="domestic");}
function advanceDraft(){
  if(game.pickIndex>=9){game.pickIndex=0;game.round++} else game.pickIndex++;
  if(game.round>DRAFT_ROUNDS){game.phase="spring"; addLog("40라운드 종료. 스프링캠프 훈련 기간으로 이동합니다.");}
}
function draftPlayer(id){
  const t=currentDraftTeam(); if(t!=="LG"){toast("LG 차례가 아닙니다"); return}
  const p=player(id); if(!p||p.owner)return;
  p.owner="LG"; p.level="2군"; game.draftLog.unshift({round:game.round,pick:game.pickIndex+1,team:t,name:p.name,pos:p.pos});
  addLog(`${game.round}R ${game.pickIndex+1}픽 LG ${p.name} 지명`);
  advanceDraft(); autoDraftUntilLG(); saveLocal(); render();
}
function skipPick(){
  const t=currentDraftTeam();
  game.draftLog.unshift({round:game.round,pick:game.pickIndex+1,team:t,name:"미지명",pos:"-"});
  addLog(`${game.round}R ${game.pickIndex+1}픽 ${t} 미지명`);
  advanceDraft(); if(t==="LG") autoDraftUntilLG(); saveLocal(); render();
}
function aiPickOne(){
  const t=currentDraftTeam(); if(t==="LG")return;
  const pool=draftPool().sort((a,b)=>(b.ca+b.pa*.4)-(a.ca+a.pa*.4));
  let chosen = pool[Math.min(pool.length-1, Math.floor(Math.random()*Math.min(12,pool.length)))];
  if(game.round>32 && Math.random()<0.25){ game.draftLog.unshift({round:game.round,pick:game.pickIndex+1,team:t,name:"미지명",pos:"-"}); advanceDraft(); return; }
  if(chosen){chosen.owner=t; chosen.level="2군"; game.draftLog.unshift({round:game.round,pick:game.pickIndex+1,team:t,name:chosen.name,pos:chosen.pos});}
  advanceDraft();
}
function autoDraftUntilLG(){while(game.phase==="draft" && currentDraftTeam()!=="LG"){aiPickOne();}}

function registerRoster(){
  const lg=teamRoster("LG").sort((a,b)=>b.ca-a.ca);
  const foreign=game.players.filter(p=>p.owner==="LG"&&(p.category==="foreign"||p.category==="asian"));
  const selected=[...foreign,...lg.filter(p=>!foreign.includes(p)).slice(0,29-foreign.length)];
  const ids=new Set(selected.map(p=>p.id));
  game.players.forEach(p=>{if(p.owner==="LG")p.level=ids.has(p.id)?"1군":"2군"});
  addLog(`개막 엔트리 등록: 1군 ${selected.length}명, 나머지 2군`);
  game.phase="season"; saveLocal(); render();
}
function nextDay(){
  game.day++;
  if(game.day>230 || game.schedule.filter(g=>g.played).length>=144){game.phase="postseason"; giveAwards(); addLog("정규시즌 종료. 포스트시즌으로 이동합니다.");}
  simulateFarmDay();
  updateAdvice();
  updateFans();
  saveLocal(); render();
}
function todayGame(){return game.schedule.find(g=>g.day>=game.day && !g.played) || null;}
function teamStrength(t){
  let r=t==="LG"?activeRoster("LG"):game.players.filter(p=>p.owner===t).slice(0,29);
  if(!r.length)return 50;
  return r.reduce((s,p)=>s+p.ca,0)/r.length;
}
function winProbFor(g){
  if(!g)return 50;
  let homeS=teamStrength(g.home)+(g.home==="LG"?lineupBonus():0)+3, awayS=teamStrength(g.away)+(g.away==="LG"?lineupBonus():0);
  let p=50+(homeS-awayS)*1.3; return Math.max(20,Math.min(80,p));
}
function lineupBonus(){
  const ids=game.lineup.batting.map(x=>x.id).filter(Boolean);
  let unique=new Set(ids); if(ids.length!==unique.size)return -10;
  return ids.reduce((s,id)=>s+(player(id)?.ca||0),0)/Math.max(1,ids.length)/20;
}

function defaultOppLineup(team){
  const r=game.players.filter(p=>p.owner===team || p.originTeam===team).filter(isHitter).sort((a,b)=>b.ca-a.ca);
  return r.slice(0,9);
}
function lgBatters(){
  const arr=game.lineup.batting.map(x=>player(x.id)).filter(Boolean);
  if(arr.length<9)return activeRoster("LG").filter(isHitter).sort((a,b)=>b.ca-a.ca).slice(0,9);
  return arr;
}
function lgPitcher(){
  return player(game.lineup.rotation[0]) || activeRoster("LG").filter(isPitcher).sort((a,b)=>b.ca-a.ca)[0];
}
function startGame(mode="live"){
  const g=todayGame(); if(!g){toast("오늘 경기가 없습니다"); return}
  const lgHome=g.home==="LG"; const opp=lgHome?g.away:g.home;
  const state={id:g.id, mode, inning:1, half:"top", outs:0, home:g.home, away:g.away, score:{[g.home]:0,[g.away]:0}, bases:[null,null,null], logs:[], battingIndex:{[g.home]:0,[g.away]:0}, ended:false, opp, homeLineup:lgHome?lgBatters():defaultOppLineup(g.home), awayLineup:lgHome?defaultOppLineup(g.away):lgBatters(), homePitcher:lgHome?lgPitcher():pick(game.players.filter(p=>p.originTeam===g.home&&isPitcher(p))) , awayPitcher:lgHome?pick(game.players.filter(p=>p.originTeam===g.away&&isPitcher(p))):lgPitcher()};
  game.currentGame=state; state.logs.unshift(`${g.away} @ ${g.home} 경기 시작. 선발 ${state.awayPitcher?.name||"-"} vs ${state.homePitcher?.name||"-"}`);
  if(mode==="sim"){while(!state.ended) playPlateAppearance(); finishGame();}
  saveLocal(); render();
}
function currentOffense(st=game.currentGame){return st.half==="top"?st.away:st.home}
function currentDefense(st=game.currentGame){return st.half==="top"?st.home:st.away}
function offenseLineup(st=game.currentGame){return st.half==="top"?st.awayLineup:st.homeLineup}
function currentPitcher(st=game.currentGame){return st.half==="top"?st.homePitcher:st.awayPitcher}
function advanceRunners(hit, batter, st){
  let runs=0;
  if(hit==="HR"){runs=1+st.bases.filter(Boolean).length; st.bases=[null,null,null]; return runs}
  if(hit==="BB"){ if(st.bases[0]&&st.bases[1]&&st.bases[2])runs++; if(st.bases[1]&&st.bases[0])st.bases[2]=st.bases[1]; if(st.bases[0])st.bases[1]=st.bases[0]; st.bases[0]=batter; return runs}
  let bases=hit==="3B"?3:hit==="2B"?2:1; 
  for(let i=2;i>=0;i--){let r=st.bases[i]; if(!r)continue; if(i+bases>=3){runs++; st.bases[i]=null}else{st.bases[i+bases]=r; st.bases[i]=null}}
  st.bases[bases-1]=batter; return runs;
}
function recordHitter(batter,res,rbi=0){
  if(!batter.stats)batter.stats={season:blankStats(),farm:blankStats()};
  let s=batter.stats.season; s.G=1; if(["1B","2B","3B","HR","OUT","SO"].includes(res))s.AB++; if(["1B","2B","3B","HR"].includes(res))s.H++; if(res==="HR")s.HR++; if(res==="BB")s.BB++; if(res==="SO")s.SO++; s.RBI+=rbi;
}
function recordPitcher(p,res,runs=0,out=false){
  if(!p||!p.stats)return; let s=p.stats.season; s.G=1; if(out)s.IP+=1/3; s.ER+=runs;
}
function playPlateAppearance(){
  const st=game.currentGame; if(!st||st.ended)return;
  const off=currentOffense(st), def=currentDefense(st), lineup=offenseLineup(st); 
  const idx=st.battingIndex[off]%lineup.length; const batter=lineup[idx]; const pit=currentPitcher(st);
  st.battingIndex[off]++;
  let skill=(batter?.ca||60)-(pit?.ca||60)+(batter?.hidden?.clutch||50)/20;
  let r=Math.random()*100 + skill*.8;
  let res="OUT"; if(r>95)res="HR"; else if(r>86)res="2B"; else if(r>71)res="1B"; else if(r>62)res="BB"; else if(r<12)res="SO";
  let runs=0, out=false;
  if(res==="OUT"||res==="SO"){st.outs++; out=true;} else {runs=advanceRunners(res,batter,st); st.score[off]+=runs;}
  recordHitter(batter,res,runs); recordPitcher(pit,res,runs,out);
  const baseText=st.bases.map((b,i)=>b?`${i+1}루 ${b.name}`:"").filter(Boolean).join(", ") || "주자 없음";
  const resultText={OUT:"범타",SO:"삼진",BB:"볼넷",HR:"홈런", "1B":"안타","2B":"2루타","3B":"3루타"}[res];
  st.logs.unshift(`${st.inning}회${st.half==="top"?"초":"말"} ${batter?.name||"타자"} ${resultText}${runs?` · ${runs}득점`:""} (${st.outs}아웃, ${baseText})`);
  if(st.outs>=3){st.outs=0; st.bases=[null,null,null]; if(st.half==="top") st.half="bottom"; else {st.half="top"; st.inning++;} st.logs.unshift(`${st.inning}회${st.half==="top"?"초":"말"} 시작`);}
  if(st.inning>9 && st.half==="top" && st.score[st.home]!==st.score[st.away]) finishGame();
  if(st.inning>12) finishGame();
  saveLocal();
  render();
}
function finishGame(){
  const st=game.currentGame; if(!st||st.ended)return;
  st.ended=true;
  const g=game.schedule.find(x=>x.id===st.id); if(g){g.played=true; g.homeScore=st.score[g.home]; g.awayScore=st.score[g.away];}
  const hs=st.score[st.home], as=st.score[st.away];
  let msg=`경기 종료 ${st.away} ${as} - ${hs} ${st.home}`;
  if(hs===as){game.teams[st.home].ties++; game.teams[st.away].ties++; msg+=" · 무승부";}
  else {let w=hs>as?st.home:st.away, l=hs>as?st.away:st.home; game.teams[w].wins++; game.teams[l].losses++; msg+=` · ${w} 승`;}
  st.logs.unshift(msg); addLog(msg); updateAdvice(); updateFans(); saveLocal(); render();
}
function simulateFarmDay(){
  farmRoster("LG").forEach(p=>{let s=p.stats.farm; s.G++; if(isHitter(p)){s.AB+=4; let h=Math.random()<p.ca/120?1:0; s.H+=h; if(Math.random()<p.ca/700)s.HR++; s.RBI+=Math.floor(Math.random()*2);} else {s.IP+=1; s.ER+=Math.random()<.25?1:0;}});
}
function giveAwards(){
  const hitters=game.players.filter(p=>p.owner&&isHitter(p)).sort((a,b)=>(b.stats?.season?.HR||0)-(a.stats?.season?.HR||0));
  const pitchers=game.players.filter(p=>p.owner&&isPitcher(p)).sort((a,b)=>Number(era(a.stats.season))-Number(era(b.stats.season)));
  [hitters[0],pitchers[0]].filter(Boolean).forEach(p=>{p.ca=Math.min(99,p.ca+2);p.pa=Math.min(99,p.pa+1);p.history.push({year:2026,event:"시즌 수상",text:"수상으로 CA/PA 상승"});game.awards.push({name:p.name,award:isPitcher(p)?"최우수투수":"MVP"});});
}
function updateAdvice(){
  const adv=[]; const bad=activeRoster("LG").filter(p=>isHitter(p)&&p.stats.season.AB>20&&Number(avg(p.stats.season))<.220)[0];
  const good=farmRoster("LG").filter(p=>isHitter(p)&&p.stats.farm.AB>20&&Number(avg(p.stats.farm))>.330)[0];
  const tired=activeRoster("LG").filter(p=>p.condition<65)[0];
  if(bad) adv.push(`${bad.name} 최근 타율 ${avg(bad.stats.season)}입니다. 면담 또는 2군 조정을 검토하세요.`);
  if(good) adv.push(`2군 ${good.name} 성적이 좋습니다. 콜업 후보입니다.`);
  if(tired) adv.push(`${tired.name} 체력이 낮습니다. 휴식 권장입니다.`);
  game.coach=adv.length?adv:["현재 큰 이슈는 없습니다. 라인업 안정성이 좋습니다."];
}
function updateFans(){
  const t=game.teams.LG; const winrate=t.wins/(Math.max(1,t.wins+t.losses)); const star=activeRoster("LG").sort((a,b)=>(b.stats?.season?.HR||0)-(a.stats?.season?.HR||0))[0];
  let arr=[]; if(winrate>.62)arr.push("팬 반응: 감독 종신 여론이 커지고 있습니다."); else if(winrate<.42)arr.push("팬 반응: 성적 부진으로 사퇴 요구가 늘고 있습니다."); else arr.push("팬 반응: 관망세입니다.");
  if(star&&star.stats.season.HR>5)arr.push(`${star.name} 활약에 팬 만족도가 상승했습니다.`);
  game.fan=arr;
}
function applyTraining(group,type){
  const cost={normal:3000,focus:7000,special:15000}[type]||3000;
  if(game.teams.LG.cash<cost){toast("운영비 부족");return}
  game.teams.LG.cash-=cost;
  let list= group==="rotation"?game.lineup.rotation.map(player).filter(Boolean):group==="bullpen"?Object.values(game.lineup.bullpen).flat().map(player).filter(Boolean):group==="hitters"?activeRoster("LG").filter(isHitter):farmRoster("LG");
  list.forEach(p=>{if(type==="special"){p.pa=Math.min(99,p.pa+1);p.ca=Math.min(p.pa,p.ca+(Math.random()<.4?1:0));}else p.ca=Math.min(p.pa,p.ca+1); p.condition=Math.max(55,p.condition-4); p.history.push({year:2026,event:"훈련",text:`${group} ${type} 훈련`});});
  addLog(`그룹훈련 완료: ${group} / ${type}, 비용 ${money(cost)}`); saveLocal(); render();
}
function signOverseas(id){
  const p=player(id); if(!p || p.owner)return;
  const salStr=$(`#os-salary-${id}`)?.value || "0"; const years=$(`#os-years-${id}`)?.value || "1"; const role=$(`#os-role-${id}`)?.value || "주전 경쟁";
  const offer=Number(salStr.replace(/[^\d]/g,""));
  let base={ "MLB 주전":20,"MLB/AAA 경쟁":38,"마이너/콜업 후보":55,"FA/마이너 계약 후보":72,"마이너 베테랑":75,"한국인 해외파 복귀 후보":62 }[p.overseasStatus||p.note]||50;
  let prob=base + Math.min(25,offer/10000) + (role.includes("주전")?8:0) + Math.min(8,Number(years)*2);
  if(Math.random()*100<prob){p.owner="LG";p.level="2군";p.salary=offer||p.salary;p.signed=true;p.history.push({year:2026,event:"복귀",text:`LG와 ${years}년 계약`}); addLog(`${p.name} 복귀 협상 성공`);} else addLog(`${p.name} 복귀 설득 실패`);
  saveLocal(); render();
}
function releaseAi(){
  TEAMS.filter(t=>t!=="LG").forEach(t=>{let r=game.players.filter(p=>p.owner===t&&p.category==="domestic").sort((a,b)=>a.ca-b.ca).slice(0,1); r.forEach(p=>{p.owner=null;p.level=null;p.note="방출 FA";});});
  addLog("AI 구단 방출 주기 진행. 일부 선수가 FA 시장에 등록되었습니다."); saveLocal(); render();
}

function toggleTrade(id, side){
  const key=side==="target"?"tradeTarget":"tradeOffer"; const arr=game.market[key]; const s=String(id); const idx=arr.indexOf(s);
  if(idx>=0)arr.splice(idx,1); else arr.push(s); renderMarket();
}
function tradeEstimate(){
  const targets=game.market.tradeTarget.map(player).filter(Boolean), offers=game.market.tradeOffer.map(player).filter(Boolean), cash=Number(String(game.market.cash||"").replace(/[^\d]/g,""))||0;
  if(!targets.length)return {p:0,msg:"목표 선수를 선택하세요"};
  const targetValue=targets.reduce((s,p)=>s+p.ca*1.4+p.pa*.7,0), offerValue=offers.reduce((s,p)=>s+p.ca*1.3+p.pa*.55,0)+cash/10000;
  const nfs=targets.some(p=>p.ca>90||p.name==="김도영");
  if(nfs)return {p:5,msg:"NFS 가능성이 높습니다. 프랜차이즈 핵심 선수입니다."};
  const prob=25+(offerValue-targetValue)*2;
  let msg=prob>70?"조건이 좋습니다.":"선수 1명 추가 또는 현금 보강 필요";
  return {p:Math.max(1,Math.min(90,prob)),msg};
}
function submitTrade(){
  const e=tradeEstimate(); if(Math.random()*100<e.p){game.trades.unshift({date:game.day,targets:game.market.tradeTarget.map(id=>player(id)?.name),offers:game.market.tradeOffer.map(id=>player(id)?.name),cash:game.market.cash}); game.market.tradeTarget.forEach(id=>{let p=player(id); if(p){p.owner="LG";p.level="2군";}}); game.market.tradeOffer.forEach(id=>{let p=player(id); if(p){p.owner="두산";p.level="2군";}}); addLog("트레이드 성사");} else addLog("트레이드 거절: "+e.msg); saveLocal(); render();
}

function updateLineupRow(i, field, val){
  if(field==="id" && game.lineup.batting.some((r,idx)=>idx!==i && String(r.id)===String(val))){toast("라인업 중복 선수입니다");return}
  game.lineup.batting[i][field]=val; saveLocal(); renderLineup();
}
function updateRotation(i,val){ if(game.lineup.rotation.some((x,idx)=>idx!==i&&String(x)===String(val))){toast("중복 투수");return} game.lineup.rotation[i]=val; saveLocal(); renderLineup();}
function toggleBullpen(role,id){ let arr=game.lineup.bullpen[role]; let s=String(id); let i=arr.indexOf(s); if(i>=0)arr.splice(i,1); else arr.push(s); saveLocal(); renderLineup();}

function setPlayerMeta(id,field,val){let p=player(id); if(!p)return; p[field]=val; saveLocal(); renderPlayerDetail(id);}
function editRating(id,key,val){let p=player(id); if(!p)return; p.ratings[key]=Number(val)||0; if(key==="potential")p.pa=Number(val)||p.pa; saveLocal();}

function nav(tab){game.selectedTab=tab; render();}
function render(){
  const root=$("#app"); root.innerHTML=`<header><b>KBO FM 2026</b><span>${game.phase} · Day ${game.day}</span><button onclick="saveLocal(true);render()">저장</button><button onclick="copySaveCode()">저장코드</button><button onclick="importSaveText()">불러오기</button></header><main><aside>${navHtml()}</aside><section id="view"></section></main>`;
  renderTab(); saveLocal(false);
}
function navHtml(){return ["home","draft","lineup","roster","schedule","game","market","training","records","finance","editor"].map(t=>`<button class="${game.selectedTab===t?'on':''}" onclick="nav('${t}')">${({home:"홈",draft:"드래프트",lineup:"라인업",roster:"1/2군",schedule:"일정",game:"중계",market:"시장",training:"훈련",records:"기록",finance:"재정/팬",editor:"에디터"})[t]}</button>`).join("")}
function renderTab(){
  if(game.selectedTab==="draft")return renderDraft();
  if(game.selectedTab==="lineup")return renderLineup();
  if(game.selectedTab==="roster")return renderRoster();
  if(game.selectedTab==="schedule")return renderSchedule();
  if(game.selectedTab==="game")return renderGame();
  if(game.selectedTab==="market")return renderMarket();
  if(game.selectedTab==="training")return renderTraining();
  if(game.selectedTab==="records")return renderRecords();
  if(game.selectedTab==="finance")return renderFinance();
  if(game.selectedTab==="editor")return renderEditor();
  return renderHome();
}
function renderHome(){
  updateAdvice(); updateFans(); const g=todayGame(); const v=$("#view");
  v.innerHTML=`<div class="grid"><div class="card big"><h2>LG 감독실</h2><p>단계: ${game.phase} / 저장: ${game.saveStatus||"-"}</p><p>성적: ${game.teams.LG.wins}승 ${game.teams.LG.losses}패 ${game.teams.LG.ties}무</p><button onclick="saveLocal(true);render()">수동 저장</button><button onclick="resetGame()">새 게임</button></div><div class="card"><h3>다음 일정</h3>${g?`${g.away} @ ${g.home}<br>홈팀 승률 ${pct(winProbFor(g))}<br>LG 승률 ${pct(g.home==="LG"?winProbFor(g):100-winProbFor(g))}`:"정규시즌 종료"}</div><div class="card"><h3>수석코치</h3>${game.coach.map(x=>`<p>${x}</p>`).join("")}</div><div class="card"><h3>팬 반응</h3>${game.fan.map(x=>`<p>${x}</p>`).join("")}</div></div>`;
}
function renderDraft(){
  const v=$("#view"); const q=game.draft.query||"", pos=game.draft.pos||"", tm=game.draft.team||"";
  const pool=draftPool().filter(p=>(!q || (p.name+p.pos+p.originTeam+p.note).includes(q)) && (!pos||p.pos===pos) && (!tm||p.originTeam===tm));
  v.innerHTML=`<div class="card"><h2>드래프트 룸</h2><p>${game.round}R ${game.pickIndex+1}픽 · 현재 ${currentDraftTeam()} · 국내 선수 40라운드</p><div class="controls"><input id="dq" value="${q}" placeholder="이름/포지션/구단 검색"><select id="dpos"><option value="">포지션 전체</option>${["P","C","IF","OF"].map(x=>`<option ${pos===x?'selected':''}>${x}</option>`).join("")}</select><select id="dtm"><option value="">구단 전체</option>${TEAMS.map(x=>`<option ${tm===x?'selected':''}>${x}</option>`).join("")}</select><button onclick="skipPick()">미지명</button><button onclick="autoDraftUntilLG();render()">LG 차례까지</button></div><div class="tabs"><button onclick="game.draft.view='board';renderDraft()">지명 보드</button><button onclick="game.draft.view='status';renderDraft()">팀별 현황</button><button onclick="game.draft.view='log';renderDraft()">로그</button></div><div id="draftContent"></div></div>`;
  $("#dq").addEventListener("input",e=>{game.draft.query=e.target.value; renderDraftContent();});
  $("#dpos").addEventListener("change",e=>{game.draft.pos=e.target.value; renderDraft();});
  $("#dtm").addEventListener("change",e=>{game.draft.team=e.target.value; renderDraft();});
  renderDraftContent();
}
function renderDraftContent(){
  const div=$("#draftContent"); if(!div)return;
  if(game.draft.view==="status"){div.innerHTML=`<div class="grid">${TEAMS.map(t=>{let r=teamRoster(t);return `<div class="card"><b>${t}</b><p>지명 ${r.filter(p=>p.category==='domestic').length}명</p><p>투수 ${r.filter(isPitcher).length} / 야수 ${r.filter(isHitter).length}</p><p>외국인 ${r.filter(p=>p.category==='foreign').length} · 아시아 ${r.filter(p=>p.category==='asian').length}</p></div>`}).join("")}</div>`;return}
  if(game.draft.view==="log"){div.innerHTML=game.draftLog.map(x=>`<p>${x.round}R-${x.pick} ${x.team}: ${x.name} ${x.pos}</p>`).join("");return}
  const q=game.draft.query||"", pos=game.draft.pos||"", tm=game.draft.team||"";
  const pool=draftPool().filter(p=>(!q || (p.name+p.pos+p.originTeam+p.note).includes(q)) && (!pos||p.pos===pos) && (!tm||p.originTeam===tm)).slice(0,120);
  div.innerHTML=`<table><thead><tr><th>선수</th><th>포지션</th><th>원소속</th><th>CA/PA</th><th></th></tr></thead><tbody>${pool.map(p=>`<tr><td>${p.name}</td><td>${p.pos}</td><td>${p.originTeam}</td><td>${p.ca}/${p.pa}</td><td>${currentDraftTeam()==='LG'?`<button onclick="draftPlayer(${p.id})">지명</button>`:"AI 차례"}</td></tr>`).join("")}</tbody></table>`;
}
function playerOptions(list, selected=""){return `<option value="">선수</option>`+list.map(p=>`<option value="${p.id}" ${String(selected)===String(p.id)?"selected":""}>${p.name} ${p.pos} AVG ${avg(p.stats.season)} HR ${p.stats.season.HR} OPS ${ops(p.stats.season)}</option>`).join("")}
function renderLineup(){
  const v=$("#view"); const ar=activeRoster("LG"), hitters=ar.filter(isHitter), pitchers=ar.filter(isPitcher);
  v.innerHTML=`<div class="grid two"><div class="card"><h2>타순/수비 통합</h2>${game.lineup.batting.map((r,i)=>`<div class="row"><b>${i+1}번</b><select onchange="updateLineupRow(${i},'id',this.value)">${playerOptions(hitters,r.id)}</select><select onchange="updateLineupRow(${i},'pos',this.value)"><option value="">수비</option>${POS.filter(x=>x!=="P").map(x=>`<option ${r.pos===x?'selected':''}>${x}</option>`).join("")}</select><small>${r.id?`${avg(player(r.id).stats.season)} / ${player(r.id).stats.season.HR}HR / OPS ${ops(player(r.id).stats.season)}`:""}</small></div>`).join("")}</div><div class="card field"><h2>야구장 수비 위치</h2>${POS.filter(x=>x!=="DH"&&x!=="P").map(pos=>{let row=game.lineup.batting.find(r=>r.pos===pos);return `<div class="pos ${pos}"><b>${pos}</b><br>${row?player(row.id)?.name||"-":"-"}</div>`}).join("")}</div></div><div class="grid two"><div class="card"><h2>선발 로테이션</h2>${game.lineup.rotation.map((id,i)=>`<div class="row"><b>${i+1}선발</b><select onchange="updateRotation(${i},this.value)">${playerOptions(pitchers,id)}</select></div>`).join("")}</div><div class="card"><h2>불펜 역할</h2>${["long","setup","mopup","closer"].map(role=>`<div class="subcard"><b>${{long:"롱릴리프",setup:"필승조",mopup:"패전조",closer:"마무리"}[role]}</b> 목표 <input class="small" value="${game.lineup.bullpenCounts[role]}" onchange="game.lineup.bullpenCounts.${role}=Number(this.value)||0;saveLocal(true)">${pitchers.map(p=>`<label><input type="checkbox" ${game.lineup.bullpen[role].includes(String(p.id))?'checked':''} onchange="toggleBullpen('${role}',${p.id})">${p.name}</label>`).join("")}</div>`).join("")}</div></div><div class="card"><h2>대타/대주자 규칙</h2><div class="row"><span>만루 하위타선 대타</span><select onchange="game.lineup.pinch.loadedBases=this.value;saveLocal(true)">${playerOptions(hitters,game.lineup.pinch.loadedBases)}</select></div><div class="row"><span>크게 이길 때 휴식 대체</span><select onchange="game.lineup.pinch.bigLead=this.value;saveLocal(true)">${playerOptions(hitters,game.lineup.pinch.bigLead)}</select></div><div class="row"><span>대주자 필요</span><select onchange="game.lineup.pinch.pinchRunner=this.value;saveLocal(true)">${playerOptions(hitters,game.lineup.pinch.pinchRunner)}</select></div><button onclick="saveLocal(true)">라인업 저장</button></div>`;
}
function renderRoster(){
  const v=$("#view"); const one=activeRoster("LG"), two=farmRoster("LG");
  const sec=(title,arr)=>`<div class="card"><h2>${title}</h2><h3>투수</h3>${arr.filter(isPitcher).map(p=>rowPlayer(p)).join("")}<h3>타자</h3>${arr.filter(isHitter).map(p=>rowPlayer(p)).join("")}</div>`;
  v.innerHTML=`<div class="actions"><button onclick="registerRoster()">KBO 기준 1군 등록</button><button onclick="saveLocal(true)">저장</button></div><div class="grid two">${sec("1군",one)}${sec("2군",two)}</div>`;
}
function rowPlayer(p){return `<div class="playerRow" onclick="renderPlayerDetail(${p.id})"><span>${p.number?`#${p.number}`:""} ${p.name}</span><small>${p.pos} CA ${p.ca}/PA ${p.pa} · ${p.condition}%</small></div>`}
function renderSchedule(){
  const g=todayGame(); const v=$("#view"); const lgprob=g?(g.home==="LG"?winProbFor(g):100-winProbFor(g)):0;
  v.innerHTML=`<div class="card"><h2>경기 일정</h2>${g?`<h3>오늘: ${g.away} @ ${g.home}</h3><p>홈팀 ${g.home} 승률 ${pct(winProbFor(g))} · LG 승률 ${pct(lgprob)}</p><p>선발: ${g.away==="LG"?lgPitcher()?.name:defaultOppLineup(g.away)[0]?.name} vs ${g.home==="LG"?lgPitcher()?.name:defaultOppLineup(g.home)[0]?.name}</p><button onclick="startGame('live')">실시간 모드</button><button onclick="startGame('sim')">경기종료까지 시뮬</button><button onclick="nextDay()">다음 날</button><h3>오늘의 선발 라인업</h3><div class="grid two"><div><b>${g.away}</b>${(g.away==="LG"?lgBatters():defaultOppLineup(g.away)).map((p,i)=>`<p>${i+1}. ${p.name} ${p.pos} AVG ${avg(p.stats.season)}</p>`).join("")}</div><div><b>${g.home}</b>${(g.home==="LG"?lgBatters():defaultOppLineup(g.home)).map((p,i)=>`<p>${i+1}. ${p.name} ${p.pos} AVG ${avg(p.stats.season)}</p>`).join("")}</div></div>`:"경기 없음"}</div>`;
}
function renderGame(){
  const st=game.currentGame; const v=$("#view"); 
  if(!st){v.innerHTML=`<div class="card"><h2>실시간 경기</h2><p>일정 탭에서 경기를 시작하세요.</p></div>`;return}
  v.innerHTML=`<div class="card"><h2>${st.away} ${st.score[st.away]} - ${st.score[st.home]} ${st.home}</h2><p>${st.inning}회 ${st.half==="top"?"초":"말"} · ${st.outs}아웃 · 공격 ${currentOffense(st)}</p><div class="diamond"><span class="${st.bases[1]?'on':''}">2B</span><span class="${st.bases[2]?'on':''}">3B</span><span class="${st.bases[0]?'on':''}">1B</span></div><button ${st.ended?'disabled':''} onclick="playPlateAppearance()">다음 타석</button><button ${st.ended?'disabled':''} onclick="while(!game.currentGame.ended) playPlateAppearance()">끝까지</button><button onclick="finishGame()">경기 종료 처리</button></div><div class="card"><h2>중계 로그</h2>${st.logs.map(x=>`<p>${x}</p>`).join("")}</div>`;
}
function renderMarket(){
  const v=$("#view"); const fa=game.players.filter(p=>!p.owner&&p.category==="domestic").filter(p=>!game.fa.query||(p.name+p.pos+p.originTeam).includes(game.fa.query)).slice(0,80);
  const overseas=game.players.filter(p=>p.category==="overseasKorean"&&!p.owner);
  const targets=game.players.filter(p=>p.owner&&p.owner!=="LG").slice(0,120); const offers=teamRoster("LG").slice(0,120); const est=tradeEstimate();
  v.innerHTML=`<div class="grid"><div class="card"><h2>FA 명단</h2><input id="faq" value="${game.fa.query||""}" placeholder="FA 검색"><button onclick="releaseAi()">AI 방출 주기</button>${fa.map(p=>`<p>${p.name} ${p.pos} ${p.originTeam} CA ${p.ca}</p>`).join("")}</div><div class="card"><h2>한국인 해외파 복귀 협상</h2>${overseas.map(p=>`<div class="subcard"><b>${p.name}</b> ${p.pos} · ${p.overseasStatus||p.note}<br><input id="os-salary-${p.id}" placeholder="연봉 예: 180000"><input id="os-years-${p.id}" placeholder="기간"><select id="os-role-${p.id}"><option>주전 보장</option><option>주전 경쟁</option><option>백업/육성</option></select><button onclick="signOverseas(${p.id})">대화/설득</button></div>`).join("")}</div><div class="card wide"><h2>트레이드 제시</h2><p>예상 수락률 ${pct(est.p)} · ${est.msg}</p><input id="tradeCash" value="${game.market.cash||""}" placeholder="현금" oninput="game.market.cash=this.value"><button onclick="submitTrade()">오퍼 제시</button><div class="grid two"><div><h3>목표 선수 다중 선택</h3>${targets.map(p=>`<label><input type="checkbox" ${game.market.tradeTarget.includes(String(p.id))?'checked':''} onchange="toggleTrade(${p.id},'target')">${p.owner} ${p.name} CA${p.ca}</label>`).join("")}</div><div><h3>LG 제시 선수 다중 선택</h3>${offers.map(p=>`<label><input type="checkbox" ${game.market.tradeOffer.includes(String(p.id))?'checked':''} onchange="toggleTrade(${p.id},'offer')">${p.name} CA${p.ca}</label>`).join("")}</div></div></div></div>`;
  $("#faq")?.addEventListener("input",e=>{game.fa.query=e.target.value; renderMarket();});
  $("#tradeCash")?.addEventListener("input",e=>{game.market.cash=e.target.value;});
}
function renderTraining(){
  $("#view").innerHTML=`<div class="card"><h2>그룹 훈련 / 특훈</h2>${["rotation","bullpen","hitters","farm"].map(g=>`<div class="subcard"><b>${{rotation:"선발진",bullpen:"불펜",hitters:"1군 타자",farm:"2군 전체"}[g]}</b><button onclick="applyTraining('${g}','normal')">기본 0.3억</button><button onclick="applyTraining('${g}','focus')">집중 0.7억</button><button onclick="applyTraining('${g}','special')">특훈 1.5억</button></div>`).join("")}</div>`;
}
function renderRecords(){
  const hitters=game.players.filter(p=>p.owner&&isHitter(p)).sort((a,b)=>(Number(ops(b.stats.season))-Number(ops(a.stats.season)))).slice(0,20);
  const pitchers=game.players.filter(p=>p.owner&&isPitcher(p)&&p.stats.season.IP>0).sort((a,b)=>Number(era(a.stats.season))-Number(era(b.stats.season))).slice(0,20);
  $("#view").innerHTML=`<div class="grid two"><div class="card"><h2>OPS 순위</h2>${hitters.map((p,i)=>`<p>${i+1}. ${p.name} ${p.owner} AVG ${avg(p.stats.season)} HR ${p.stats.season.HR} OPS ${ops(p.stats.season)}</p>`).join("")}</div><div class="card"><h2>ERA 순위</h2>${pitchers.map((p,i)=>`<p>${i+1}. ${p.name} ${p.owner} ERA ${era(p.stats.season)} IP ${p.stats.season.IP.toFixed(1)}</p>`).join("")}</div></div>`;
}
function renderFinance(){
  const t=game.teams.LG; $("#view").innerHTML=`<div class="grid"><div class="card"><h2>재정/인프라</h2><p>운영비 ${money(t.cash)} · 팬 지수 ${t.fans}</p><label>입장권 가격 <input value="${t.revenue.ticketPrice}" onchange="game.teams.LG.revenue.ticketPrice=Number(this.value)||22000;saveLocal(true)"></label><button onclick="if(game.teams.LG.cash>=40000000){game.teams.LG.cash-=40000000;game.teams.LG.infra.stadium+=20;saveLocal(true);render()}else toast('운영비 부족')">신구장 설립 4000억</button></div><div class="card"><h2>팬 반응</h2>${game.fan.map(x=>`<p>${x}</p>`).join("")}</div><div class="card"><h2>감독 계약</h2><p>자동 2년 계약. 구단 목표: ${t.goal}</p><p>시즌 종료 후 목표 달성 여부에 따라 프런트가 재계약을 제안합니다.</p></div></div>`;
}
function renderEditor(){
  const list=teamRoster("LG"); const id=game.editor.playerId||list[0]?.id||""; $("#view").innerHTML=`<div class="card"><h2>선수 에디터</h2><select onchange="game.editor.playerId=this.value;renderEditor()">${playerOptions(game.players,id)}</select><div id="detail"></div></div>`; renderPlayerDetail(id);
}
function renderPlayerDetail(id){
  const p=player(id); if(!p)return; let target=$("#detail")||$("#view"); let html=`<div class="card detail"><div class="avatar">${p.photo?`<img src="${p.photo}">`:p.name.slice(0,1)}</div><h2>${p.name}</h2><p>${p.owner||p.originTeam} · ${p.pos} · CA ${p.ca}/PA ${p.pa}</p><label>등번호 <input value="${p.number||""}" onchange="setPlayerMeta(${p.id},'number',this.value)"></label><label>사진 URL <input value="${p.photo||""}" onchange="setPlayerMeta(${p.id},'photo',this.value)"></label><h3>능력치</h3>${Object.entries(p.ratings).map(([k,v])=>`<label>${k}<input type="number" value="${v}" onchange="editRating(${p.id},'${k}',this.value)"></label>`).join("")}<h3>2026 시즌 기록</h3>${isPitcher(p)?`ERA ${era(p.stats.season)} IP ${p.stats.season.IP.toFixed(1)}`:`AVG ${avg(p.stats.season)} HR ${p.stats.season.HR} RBI ${p.stats.season.RBI} OPS ${ops(p.stats.season)}`}<h3>히스토리</h3>${(p.history||[]).map(h=>`<p>${h.year} ${h.event}: ${h.text}</p>`).join("")||"기록 없음"}</div>`;
  target.innerHTML=html;
}
window.addEventListener("DOMContentLoaded",()=>{autoDraftUntilLG(); render();});
