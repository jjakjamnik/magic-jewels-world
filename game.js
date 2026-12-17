(() => {
  "use strict";
  const W=6,H=12,COLORS=5,LEVEL_STEP=70;
  const $=s=>document.querySelector(s);
  const boardEl=$("#board"),nextEl=$("#next"),scoreEl=$("#score"),jewelryEl=$("#jewelry"),bestEl=$("#best"),levelEl=$("#level"),statusEl=$("#status"),startBtn=$("#startBtn");
  const scene=$(".scene");
  let grid=emptyGrid(),active=null,bonus=null,pendingBonuses=0,next=makePiece(),score=0,jewelry=0,best=Number(localStorage.getItem("mjw-best")||0),running=false,timer=null,resolveTimer=null,level=1,audioOn=false,audioCtx=null,gesture=null;
  const palettes=[
    ["#071321","#14283c","#0b1c2d","#28435a","#6db8b1"],
    ["#17102c","#332052","#21163d","#60417c","#bd8be8"],
    ["#092326","#174b48","#0d3534","#34736a","#76d8b8"],
    ["#2b1420","#552638","#3a1a2c","#814257","#e28aa0"],
    ["#111c36","#263e70","#192b50","#4666a0","#83b6ef"],
    ["#29200d","#51401b","#382c12","#78602b","#e2bd62"],
    ["#20202a","#41414e","#2e2e3b","#666678","#c0c0d0"],
    ["#08243a","#124a67","#0b334d","#26718c","#7ce1e0"]
  ];
  bestEl.textContent=String(best).padStart(6,"0");
  const comboBanner=document.createElement("div");comboBanner.className="combo-banner";comboBanner.setAttribute("aria-live","polite");scene.appendChild(comboBanner);
  function emptyGrid(){return Array.from({length:H},()=>Array(W).fill(null))}
  function makePiece(){return Array.from({length:3},()=>Math.floor(Math.random()*COLORS))}
  function gem(c){return c===null?"":'<div class="gem g'+c+'" aria-hidden="true"><i></i></div>'}
  function applyPalette(){
    const p=palettes[(level-1)%palettes.length];
    boardEl.style.setProperty("--board-bg",p[0]);boardEl.style.setProperty("--cell-a",p[1]);boardEl.style.setProperty("--cell-b",p[2]);boardEl.style.setProperty("--cell-border",p[3]);boardEl.style.setProperty("--board-edge",p[4]);
    boardEl.dataset.palette=String((level-1)%palettes.length+1);
  }
  function render(){
    boardEl.innerHTML="";
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const cell=document.createElement("div");cell.className="cell";cell.setAttribute("role","gridcell");
      let value=grid[y][x];
      if(active&&active.x===x&&y>=active.y&&y<active.y+3)value=active.piece[y-active.y];
      cell.innerHTML=gem(value);
      if(bonus&&bonus.x===x&&bonus.y===y){cell.innerHTML='<div class="white-gem" aria-label="Klejnot bonusowy"></div>';cell.classList.add("bonus-cell");}boardEl.appendChild(cell);
    }
    if(nextEl)nextEl.innerHTML=next.map(gem).join("");
    scoreEl.textContent=String(score).padStart(6,"0");
    if(jewelryEl)jewelryEl.textContent=String(jewelry).padStart(5,"0");
    levelEl.textContent=String(level).padStart(2,"0");
    applyPalette();
  }
  function valid(x,y,p){return x>=0&&x<W&&y>=0&&y+p.length<=H&&p.every((_,i)=>grid[y+i]&&grid[y+i][x]===null)}
  function spawn(){
    active={x:Math.floor(W/2),y:0,piece:next};next=makePiece();
    if(!valid(active.x,active.y,active.piece)){endGame();return}
    render();
  }
  function move(dx){
    if(!running)return;
    if(bonus){
      const nx=bonus.x+dx;
      if(nx<0||nx>=W)return;
      bonus.x=nx;
      const hit=grid[bonus.y][nx];
      if(hit!==null)detonateBonus(hit);else{render();beep(260)}
      return;
    }
    if(!active)return;
    if(valid(active.x+dx,active.y,active.piece)){active.x+=dx;render();beep(260)}
  }
  function rotate(){
    if(!running||bonus||!active)return;
    const p=[active.piece[2],active.piece[0],active.piece[1]];
    if(valid(active.x,active.y,p)){active.piece=p;render();beep(420)}
  }
  function tick(){
    if(!running)return;
    if(bonus){
      const nextY=bonus.y+1;
      if(nextY>=H){bonus=null;render();resolveBoard(1);return}
      if(grid[nextY][bonus.x]!==null){detonateBonus(grid[nextY][bonus.x]);return}
      bonus.y=nextY;render();beep(330);return;
    }
    if(!active)return;
    if(valid(active.x,active.y+1,active.piece)){active.y++;render()}else lockPiece();
  }
  function lockPiece(){
    if(!active)return;
    active.piece.forEach((v,i)=>{const y=active.y+i;if(y>=0&&y<H)grid[y][active.x]=v});
    active=null;resolveBoard(1);
  }
  function findMatches(){
    const marked=new Set(),dirs=[[1,0],[0,1],[1,1],[1,-1]];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const color=grid[y][x];if(color===null)continue;
      for(const [dx,dy] of dirs){
        let line=[[x,y]],nx=x+dx,ny=y+dy;
        while(nx>=0&&nx<W&&ny>=0&&ny<H&&grid[ny][nx]===color){line.push([nx,ny]);nx+=dx;ny+=dy}
        if(line.length>=3)line.forEach(([cx,cy])=>marked.add(cy*W+cx));
      }
    }
    return marked;
  }
  function showCombo(chain,points,count){
    comboBanner.textContent=chain>1?("ŁAŃCUCH x"+chain+"  +"+points):("+"+points+"  •  "+count+" KLEJNOTY");
    comboBanner.classList.remove("show");void comboBanner.offsetWidth;comboBanner.classList.add("show");
  }
  function resolveBoard(chain){
    if(!running)return;
    const matched=findMatches();
    if(!matched.size){comboBanner.classList.remove("show");if(pendingBonuses>0){beginBonusDrop();return}spawn();return}
    const count=matched.size,points=count*10*chain+(chain>1?50*(chain-1):0);
    const cells=boardEl.querySelectorAll(".cell");
    matched.forEach(n=>{if(cells[n])cells[n].classList.add("clearing")});
    jewelry+=count;score+=points;
    const newLevel=1+Math.floor(jewelry/LEVEL_STEP);
    if(newLevel>level){pendingBonuses+=newLevel-level;level=newLevel;statusEl.textContent="NOWY POZIOM! BIAŁY KLEJNOT!";beep(880)}
    showCombo(chain,points,count);scoreEl.textContent=String(score).padStart(6,"0");jewelryEl.textContent=String(jewelry).padStart(5,"0");levelEl.textContent=String(level).padStart(2,"0");applyPalette();
    beep(chain>1?780:620);
    clearTimeout(resolveTimer);
    resolveTimer=setTimeout(()=>{
      matched.forEach(n=>{grid[Math.floor(n/W)][n%W]=null});
      collapse();render();
      resolveTimer=setTimeout(()=>resolveBoard(chain+1),160);
    },220);
  }
  function beginBonusDrop(){
    if(!running||pendingBonuses<=0)return;
    const openColumns=[];
    for(let x=0;x<W;x++)if(grid[0][x]===null)openColumns.push(x);
    if(!openColumns.length){pendingBonuses=0;endGame();return}
    const center=Math.floor(W/2);
    const startX=openColumns.reduce((best,x)=>Math.abs(x-center)<Math.abs(best-center)?x:best,openColumns[0]);
    pendingBonuses--;bonus={x:startX,y:0};
    statusEl.textContent="BIAŁY DIAMENT — STERUJ I WYBIERZ KOLOR!";
    render();beep(990);
  }
  function detonateBonus(color){
    if(!bonus)return;
    if(color===undefined)color=grid[bonus.y+1]?.[bonus.x]??null;
    if(color===null){bonus=null;render();resolveBoard(1);return}
    const cells=boardEl.querySelectorAll(".cell"),marked=[];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(grid[y][x]===color)marked.push(y*W+x);
    bonus=null;
    const points=marked.length*20;
    marked.forEach(n=>{if(cells[n])cells[n].classList.add("clearing","rainbow-clear")});
    jewelry+=marked.length;score+=points;
    const newLevel=1+Math.floor(jewelry/LEVEL_STEP);
    if(newLevel>level){pendingBonuses+=newLevel-level;level=newLevel}
    comboBanner.textContent="BIAŁY KLEJNOT!  +"+points+"  •  KOLOR "+["RÓŻOWY","NIEBIESKI","ŻÓŁTY","FIOLETOWY","ZIELONY"][color];
    comboBanner.classList.remove("show");void comboBanner.offsetWidth;comboBanner.classList.add("show");
    statusEl.textContent="KOLOR WYMAZANY!";
    scoreEl.textContent=String(score).padStart(6,"0");jewelryEl.textContent=String(jewelry).padStart(5,"0");levelEl.textContent=String(level).padStart(2,"0");applyPalette();beep(1040);
    clearTimeout(resolveTimer);
    resolveTimer=setTimeout(()=>{
      marked.forEach(n=>{grid[Math.floor(n/W)][n%W]=null});
      collapse();render();resolveTimer=setTimeout(()=>resolveBoard(1),180);
    },420);
  }
  function collapse(){
    for(let x=0;x<W;x++){
      const stack=[];for(let y=H-1;y>=0;y--)if(grid[y][x]!==null)stack.push(grid[y][x]);
      for(let y=H-1;y>=0;y--)grid[y][x]=stack[H-1-y]??null;
    }
  }
  function start(){
    clearInterval(timer);clearTimeout(resolveTimer);grid=emptyGrid();active=null;bonus=null;pendingBonuses=0;score=0;jewelry=0;level=1;running=true;
    comboBanner.classList.remove("show");statusEl.textContent="POWODZENIA!";startBtn.textContent="RESTART";spawn();
    if(running)timer=setInterval(tick,1050);
  }
  function endGame(){
    running=false;clearInterval(timer);clearTimeout(resolveTimer);statusEl.textContent="KONIEC GRY";
    if(score>best){best=score;localStorage.setItem("mjw-best",String(best));bestEl.textContent=String(best).padStart(6,"0")}
    beep(130);
  }
  const melody=[523.25,659.25,783.99,659.25,587.33,698.46,880,698.46,523.25,659.25,783.99,987.77,880,783.99,659.25,587.33];
  const bass=[130.81,0,196,0,146.83,0,220,0,130.81,0,196,0,110,0,164.81,0];
  let musicTimer=null,musicStep=0;
  function tone(freq,duration,type,volume){
    if(!audioCtx||!freq)return;
    const now=audioCtx.currentTime,o=audioCtx.createOscillator(),gain=audioCtx.createGain();
    o.type=type;o.frequency.setValueAtTime(freq,now);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(volume,now+.018);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    o.connect(gain);gain.connect(audioCtx.destination);o.start(now);o.stop(now+duration+.025);
  }
  function musicBeat(){
    if(!audioOn||!audioCtx)return;
    const i=musicStep%melody.length;
    tone(melody[i],.17,"square",.012);
    if(bass[i])tone(bass[i],.34,"triangle",.018);
    if(i===0||i===8)tone(melody[i]*2,.09,"sine",.006);
    musicStep++;
  }
  function startMusic(){
    try{
      audioCtx??=new(window.AudioContext||window.webkitAudioContext)();
      if(audioCtx.state==="suspended")audioCtx.resume();
      if(musicTimer)clearInterval(musicTimer);
      musicStep=0;musicBeat();musicTimer=setInterval(musicBeat,220);
    }catch(_){}
  }
  function stopMusic(){if(musicTimer){clearInterval(musicTimer);musicTimer=null}}
  function beep(freq){
    if(!audioOn)return;
    try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==="suspended")audioCtx.resume();tone(freq,.07,"square",.018)}catch(_){}
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stopMusic();else if(audioOn)startMusic()});
  startBtn.addEventListener("click",start);
  $("#soundBtn").addEventListener("click",e=>{
    audioOn=!audioOn;e.currentTarget.textContent=audioOn?"♫":"♪";
    e.currentTarget.setAttribute("aria-pressed",String(audioOn));
    e.currentTarget.setAttribute("aria-label",audioOn?"Wyłącz muzykę i dźwięki":"Włącz muzykę i dźwięki");
    if(audioOn){startMusic();beep(520)}else stopMusic();
  });
  document.querySelectorAll("[data-action]").forEach(b=>b.addEventListener("click",()=>{
    const action=b.dataset.action;
    if(action==="left")move(-1);else if(action==="right")move(1);else if(action==="rotate")rotate();else if(action==="down")tick();
  }));
  document.addEventListener("keydown",e=>{
    if(["ArrowLeft","ArrowRight","ArrowDown","ArrowUp"," "].includes(e.key))e.preventDefault();
    if(e.key==="ArrowLeft")move(-1);else if(e.key==="ArrowRight")move(1);else if(e.key==="ArrowDown")tick();else if(e.key===" "||e.key==="ArrowUp")rotate();
  });
  boardEl.addEventListener("pointerdown",e=>{
    if(!running)return;e.preventDefault();gesture={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};
    try{boardEl.setPointerCapture(e.pointerId)}catch(_){}
  },{passive:false});
  boardEl.addEventListener("pointermove",e=>{
    if(!gesture||gesture.id!==e.pointerId)return;e.preventDefault();
    const dx=e.clientX-gesture.lastX,dy=e.clientY-gesture.lastY;
    if(Math.abs(dx)>=22&&Math.abs(dx)>Math.abs(dy)){move(dx>0?1:-1);gesture.lastX=e.clientX;gesture.moved=true}
    else if(dy>=28){tick();gesture.lastY=e.clientY;gesture.moved=true}
  },{passive:false});
  boardEl.addEventListener("pointerup",e=>{
    if(!gesture||gesture.id!==e.pointerId)return;e.preventDefault();
    if(!gesture.moved&&Math.abs(e.clientX-gesture.x)<12&&Math.abs(e.clientY-gesture.y)<12)rotate();gesture=null;
  },{passive:false});
  boardEl.addEventListener("pointercancel",()=>{gesture=null});
  document.querySelectorAll("button").forEach(b=>b.addEventListener("contextmenu",e=>e.preventDefault()));
  render();
})();