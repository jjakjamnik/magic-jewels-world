(() => {
  const W=6,H=12, colors=5;
  const boardEl=document.querySelector('#board'),nextEl=document.querySelector('#next');
  const scoreEl=document.querySelector('#score'),jewelryEl=document.querySelector('#jewelry'),bestEl=document.querySelector('#best'),levelEl=document.querySelector('#level'),statusEl=document.querySelector('#status');
  let grid=Array.from({length:H},()=>Array(W).fill(null)),active=null,next=makePiece(),score=0,jewelry=0,best=Number(localStorage.getItem('mjw-best')||0),running=false,timer=null,level=1,audioOn=false,audioCtx=null;
  bestEl.textContent=String(best).padStart(6,'0');
  function makePiece(){return Array.from({length:3},()=>Math.floor(Math.random()*colors))}
  function drawGem(c){return c===null?'':`<div class="gem g${c}"><span>◆</span></div>`}
  function render(){
    boardEl.innerHTML='';
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const d=document.createElement('div');d.className='cell';d.setAttribute('role','gridcell');
      let v=grid[y][x];if(active&&active.x===x){for(let i=0;i<3;i++)if(active.y+i===y)v=active.piece[i]}
      d.innerHTML=drawGem(v);boardEl.appendChild(d);
    }
    nextEl.innerHTML=next.map(v=>drawGem(v)).join('');
    scoreEl.textContent=String(score).padStart(6,'0');if(jewelryEl)jewelryEl.textContent=String(jewelry).padStart(5,'0');levelEl.textContent=String(level).padStart(2,'0');
  }
  function spawn(){active={x:2,y:0,piece:next};next=makePiece();if(!valid(active.x,active.y,active.piece)){endGame();return}render()}
  function valid(x,y,p){return x>=0&&x<W&&y>=0&&y+2<H&&p.every((_,i)=>grid[y+i][x]===null)}
  function move(dx){if(!running||!active)return;if(valid(active.x+dx,active.y,active.piece)){active.x+=dx;render();beep(260)}}
  function rotate(){if(!running||!active)return;active.piece.unshift(active.piece.pop());render();beep(420)}
  function tick(){if(!running||!active)return;if(valid(active.x,active.y+1,active.piece)){active.y++;render()}else lock()}
  function lock(){active.piece.forEach((v,i)=>{if(active.y+i>=0)grid[active.y+i][active.x]=v});active=null;clearMatches();if(running)spawn()}
  function clearMatches(){
    let marked=new Set();
    const dirs=[[1,0],[0,1],[1,1],[1,-1]];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=grid[y][x];if(c===null)continue;
      for(const [dx,dy] of dirs){let line=[[x,y]],nx=x+dx,ny=y+dy;while(nx>=0&&nx<W&&ny>=0&&ny<H&&grid[ny][nx]===c){line.push([nx,ny]);nx+=dx;ny+=dy}if(line.length>=3)line.forEach(([a,b])=>marked.add(b*W+a))}
    }
    if(marked.size){jewelry+=marked.size;marked.forEach(n=>grid[Math.floor(n/W)][n%W]=null);score+=marked.size*10;level=1+Math.floor(score/500);collapse();beep(620);render();setTimeout(()=>{if(running){clearMatches();render()}},130)}
  }
  function collapse(){for(let x=0;x<W;x++){let vals=[];for(let y=H-1;y>=0;y--)if(grid[y][x]!==null)vals.push(grid[y][x]);for(let y=H-1;y>=0;y--)grid[y][x]=vals[H-1-y]??null}}
  function start(){clearInterval(timer);grid=Array.from({length:H},()=>Array(W).fill(null));score=0;jewelry=0;level=1;running=true;statusEl.textContent='POWODZENIA!';spawn();timer=setInterval(tick,760);document.querySelector('#startBtn').textContent='RESTART'}
  function endGame(){running=false;clearInterval(timer);statusEl.textContent='KONIEC GRY';if(score>best){best=score;localStorage.setItem('mjw-best',best);bestEl.textContent=String(best).padStart(6,'0')}beep(130)}
  function beep(freq){if(!audioOn)return;try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.frequency.value=freq;o.type='square';g.gain.value=.025;o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+.07)}catch(e){}}
  document.querySelector('#startBtn').addEventListener('click',start);
  document.querySelector('#soundBtn').addEventListener('click',e=>{audioOn=!audioOn;e.currentTarget.textContent=audioOn?'♫':'♪';beep(520)});
  document.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>({left:()=>move(-1),right:()=>move(1),rotate,down:()=>tick()}[b.dataset.action])()));
  document.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp',' '].includes(e.key))e.preventDefault();if(e.key==='ArrowLeft')move(-1);if(e.key==='ArrowRight')move(1);if(e.key==='ArrowDown')tick();if(e.key===' '||e.key==='ArrowUp')rotate()});
  let gesture=null,lastMove=0;
  boardEl.addEventListener('pointerdown',e=>{if(!running)return;e.preventDefault();gesture={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};boardEl.setPointerCapture(e.pointerId)},{passive:false});
  boardEl.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;e.preventDefault();const dx=e.clientX-gesture.lastX,dy=e.clientY-gesture.lastY;if(Math.abs(dx)>=22&&Math.abs(dx)>Math.abs(dy)){move(dx>0?1:-1);gesture.lastX=e.clientX;gesture.moved=true;lastMove=Date.now()}else if(dy>=28){tick();gesture.lastY=e.clientY;gesture.moved=true}},{passive:false});
  boardEl.addEventListener('pointerup',e=>{if(!gesture||gesture.id!==e.pointerId)return;e.preventDefault();const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(!gesture.moved&&Math.abs(dx)<12&&Math.abs(dy)<12)rotate();gesture=null},{passive:false});
  boardEl.addEventListener('pointercancel',()=>{gesture=null});
  document.querySelectorAll('button').forEach(b=>b.addEventListener('contextmenu',e=>e.preventDefault()));
  render();
})();