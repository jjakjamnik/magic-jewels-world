(() => {
  "use strict";
  const W=6,H=12,COLORS=5,LEVEL_STEP=70;
  const $=s=>document.querySelector(s);
  const boardEl=$("#board"),nextEl=$("#next"),scoreEl=$("#score"),jewelryEl=$("#jewelry"),bestEl=$("#best"),levelEl=$("#level"),statusEl=$("#status"),startBtn=$("#startBtn");
  const scene=$(".scene");
  let grid=emptyGrid(),active=null,next=makePiece(),score=0,jewelry=0,best=Number(localStorage.getItem("mjw-best")||0),running=false,timer=null,resolveTimer=null,level=1,audioOn=false,audioCtx=null,gesture=null;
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
      cell.innerHTML=gem(value);boardEl.appendChild(cell);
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
  function move(dx){if(!running||!active)return;if(valid(active.x+dx,active.y,active.piece)){active.x+=dx;render();beep(260)}}
  function rotate(){
    if(!running||!active)return;
    const p=[active.piece[2],active.piece[0],active.piece[1]];
    if(valid(active.x,active.y,p)){active.piece=p;render();beep(420)}
  }
  function tick(){if(!running||!active)return;if(valid(active.x,active.y+1,active.piece)){active.y++;render()}else lockPiece()}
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
    if(!matched.size){comboBanner.classList.remove("show");spawn();return}
    const count=matched.size,points=count*10*chain+(chain>1?50*(chain-1):0);
    const cells=boardEl.querySelectorAll(".cell");
    matched.forEach(n=>{if(cells[n])cells[n].classList.add("clearing")});
    jewelry+=count;score+=points;
    const newLevel=1+Math.floor(jewelry/LEVEL_STEP);
    if(newLevel!==level){level=newLevel;statusEl.textContent="NOWY POZIOM! PALETA "+(((level-1)%8)+1);beep(880)}
    showCombo(chain,points,count);scoreEl.textContent=String(score).padStart(6,"0");jewelryEl.textContent=String(jewelry).padStart(5,"0");levelEl.textContent=String(level).padStart(2,"0");applyPalette();
    beep(chain>1?780:620);
    clearTimeout(resolveTimer);
    resolveTimer=setTimeout(()=>{
      matched.forEach(n=>{grid[Math.floor(n/W)][n%W]=null});
      collapse();render();
      resolveTimer=setTimeout(()=>resolveBoard(chain+1),160);
    },220);
  }
  function collapse(){
    for(let x=0;x<W;x++){
      const stack=[];for(let y=H-1;y>=0;y--)if(grid[y][x]!==null)stack.push(grid[y][x]);
      for(let y=H-1;y>=0;y--)grid[y][x]=stack[H-1-y]??null;
    }
  }
  function start(){
    clearInterval(timer);clearTimeout(resolveTimer);grid=emptyGrid();active=null;score=0;jewelry=0;level=1;running=true;
    comboBanner.classList.remove("show");statusEl.textContent="POWODZENIA!";startBtn.textContent="RESTART";spawn();
    if(running)timer=setInterval(tick,1050);
  }
  function endGame(){
    running=false;clearInterval(timer);clearTimeout(resolveTimer);statusEl.textContent="KONIEC GRY";
    if(score>best){best=score;localStorage.setItem("mjw-best",String(best));bestEl.textContent=String(best).padStart(6,"0")}
    beep(130);
  }
  function beep(freq){
    if(!audioOn)return;
    try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==="suspended")audioCtx.resume();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=freq;o.type="square";g.gain.value=.025;o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.07)}catch(_){}
  }
  startBtn.addEventListener("click",start);
  $("#soundBtn").addEventListener("click",e=>{audioOn=!audioOn;e.currentTarget.textContent=audioOn?"♫":"♪";e.currentTarget.setAttribute("aria-pressed",String(audioOn));beep(520)});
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