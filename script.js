
"use strict";
var W=800,H=500,LS_BEST="tousi042.best",LS_CFG="tousi042.config";
function loadJSON(k,f){try{var v=JSON.parse(localStorage.getItem(k));return v===null||v===undefined?f:v;}catch(e){return f;}}
function saveJSON(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
var cfg=Object.assign({loop:"fixed",gravity:900,spawnMs:1100},loadJSON(LS_CFG,{}));
/* ================= ECS core ================= */
var nextId=1;
var world={entities:new Map(),
 create:function(components){var e={id:nextId++,components:components||{}};this.entities.set(e.id,e);return e;},
 destroy:function(id){return this.entities.delete(id);},
 get:function(id){return this.entities.get(id);},
 query:function(){var names=Array.prototype.slice.call(arguments);var out=[];
  this.entities.forEach(function(e){if(names.every(function(n){return e.components[n]!==undefined;}))out.push(e);});
  return out;},
 clear:function(){this.entities.clear();}
};
function T(x,y,w,h){return{x:x,y:y,w:w,h:h};}
function V(vx,vy){return{vx:vx,vy:vy};}
/* ================= Game state ================= */
var game={score:0,lives:3,over:false,paused:false,steps:0,spawnTimer:0,best:loadJSON(LS_BEST,0)};
var paddle=null,selectedId=null;
var keys={},mouseX=null;
function spawnPaddle(){paddle=world.create({transform:T(W/2-55,H-36,110,14),velocity:V(0,0),
 sprite:{shape:"rect",color:"#ffc93c"},collider:{solid:true},tag:"paddle"});return paddle;}
function spawnOrbAt(x,y,gold){
 return world.create({transform:T(x,y,22,22),velocity:V((Math.random()*2-1)*70,40),
  sprite:{shape:"circle",color:gold?"#ffc93c":"#ff6b4a"},physics:{gravityScale:1,bounce:0.55},
  collider:{solid:false},tag:gold?"gold":"orb",value:gold?50:10});
}
function spawnOrb(){return spawnOrbAt(30+Math.random()*(W-82),-26,Math.random()<0.15);}
function spawnBall(x,y){
 return world.create({transform:T(x!==undefined?x:60+Math.random()*(W-120),y!==undefined?y:40+Math.random()*160,26,26),
  velocity:V((Math.random()*2-1)*260,(Math.random()*2-1)*120),
  sprite:{shape:"circle",color:["#5fd68a","#f2ead9","#ff6b4a","#ffc93c"][Math.floor(Math.random()*4)]},
  physics:{gravityScale:0.55,bounce:0.82},collider:{solid:true},tag:"ball"});
}
function burst(x,y,color,count){
 count=count||18;var made=[];
 for(var i=0;i<count;i++){var a=Math.random()*Math.PI*2,sp=60+Math.random()*240;
  made.push(world.create({transform:T(x,y,5,5),velocity:V(Math.cos(a)*sp,Math.sin(a)*sp-80),
   sprite:{shape:"rect",color:color||"#ffc93c"},physics:{gravityScale:0.7,bounce:0},
   particle:{life:0.55+Math.random()*0.5,age:0},tag:"particle"}));}
 return made;
}
/* ================= Systems ================= */
function aabbOverlap(a,b){return a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;}
function inputSystem(dt){
 if(!paddle||game.over)return;var t=paddle.components.transform;
 var speed=560;
 if(keys["ArrowLeft"]||keys["a"])t.x-=speed*dt;
 if(keys["ArrowRight"]||keys["d"])t.x+=speed*dt;
 if(mouseX!==null){var target=mouseX-t.w/2;t.x+=(target-t.x)*Math.min(1,dt*18);}
 t.x=Math.max(0,Math.min(W-t.w,t.x));
}
function spawnerSystem(dt){
 if(game.over)return;game.spawnTimer+=dt*1000;
 if(game.spawnTimer>=cfg.spawnMs){game.spawnTimer=0;spawnOrb();}
}
function physicsSystem(dt){
 var bodies=world.query("transform","velocity","physics");
 bodies.forEach(function(e){var t=e.components.transform,v=e.components.velocity,p=e.components.physics;
  v.vy+=cfg.gravity*p.gravityScale*dt;
  t.x+=v.vx*dt;t.y+=v.vy*dt;
  if(t.x<0){t.x=0;v.vx=Math.abs(v.vx)*p.bounce;}
  if(t.x+t.w>W){t.x=W-t.w;v.vx=-Math.abs(v.vx)*p.bounce;}
  if(t.y<0&&e.components.tag!=="orb"&&e.components.tag!=="gold"){t.y=0;v.vy=Math.abs(v.vy)*p.bounce;}
  if(e.components.tag==="ball"&&t.y+t.h>H){t.y=H-t.h;v.vy=-Math.abs(v.vy)*p.bounce;
   if(Math.abs(v.vy)<40)v.vy=-260;}
 });
 /* AABB collision between solid bodies: separate + bounce velocities */
 var solids=world.query("transform","velocity","collider").filter(function(e){return e.components.collider.solid;});
 for(var i=0;i<solids.length;i++)for(var j=i+1;j<solids.length;j++){
  var A=solids[i],B=solids[j],ta=A.components.transform,tb=B.components.transform;
  if(!aabbOverlap(ta,tb))continue;
  if(A.components.tag==="paddle"||B.components.tag==="paddle")continue;
  var va=A.components.velocity,vb=B.components.velocity;
  var overlapX=Math.min(ta.x+ta.w,tb.x+tb.w)-Math.max(ta.x,tb.x);
  var overlapY=Math.min(ta.y+ta.h,tb.y+tb.h)-Math.max(ta.y,tb.y);
  if(overlapX<overlapY){var push=overlapX/2,dir=ta.x<tb.x?-1:1;ta.x+=dir*push;tb.x-=dir*push;
   var tvx=va.vx;va.vx=vb.vx*0.9;vb.vx=tvx*0.9;}
  else{var pushY=overlapY/2,dirY=ta.y<tb.y?-1:1;ta.y+=dirY*pushY;tb.y-=dirY*pushY;
   var tvy=va.vy;va.vy=vb.vy*0.9;vb.vy=tvy*0.9;}
 }
 /* Game rules on top of physics: catch / miss orbs */
 if(paddle&&!game.over){
  var pt=paddle.components.transform;
  world.query("transform","tag").slice().forEach(function(e){
   var tag=e.components.tag;if(tag!=="orb"&&tag!=="gold")return;
   var t=e.components.transform;
   if(aabbOverlap(t,pt)){
    game.score+=e.components.value;
    burst(t.x+t.w/2,t.y,tag==="gold"?"#ffc93c":"#ff6b4a",tag==="gold"?30:16);
    world.destroy(e.id);updateHud();
   }else if(t.y>H){
    world.destroy(e.id);game.lives--;
    if(game.lives<=0){game.over=true;game.lives=0;
     if(game.score>game.best){game.best=game.score;saveJSON(LS_BEST,game.best);}
     burst(W/2,H/2,"#ff6b4a",60);}
    updateHud();
   }
  });
 }
}
function particleSystem(dt){
 world.query("particle").slice().forEach(function(e){var p=e.components.particle;p.age+=dt;
  if(p.age>=p.life)world.destroy(e.id);});
}
function step(dt){
 if(!(dt>0)||dt>0.1)dt=Math.min(Math.max(dt||0,0),0.1)||1/60;
 game.steps++;
 inputSystem(dt);spawnerSystem(dt);physicsSystem(dt);particleSystem(dt);
}
/* ================= Render ================= */
var canvas=document.getElementById("game"),ctx=null;
try{ctx=canvas.getContext("2d");}catch(e){ctx=null;}
function render(){
 if(!ctx)return;
 ctx.fillStyle="#100e0b";ctx.fillRect(0,0,W,H);
 ctx.strokeStyle="#2a251e";ctx.lineWidth=1;
 for(var gx=0;gx<=W;gx+=50){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,H);ctx.stroke();}
 for(var gy=0;gy<=H;gy+=50){ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(W,gy);ctx.stroke();}
 world.query("transform","sprite").forEach(function(e){
  var t=e.components.transform,s=e.components.sprite;
  ctx.fillStyle=s.color;
  if(s.shape==="circle"){ctx.beginPath();ctx.arc(t.x+t.w/2,t.y+t.h/2,t.w/2,0,Math.PI*2);ctx.fill();}
  else ctx.fillRect(t.x,t.y,t.w,t.h);
 });
 if(game.over){ctx.fillStyle="#f2ead9";ctx.font="700 44px system-ui,sans-serif";ctx.textAlign="center";
  ctx.fillText("GAME OVER",W/2,H/2-10);
  ctx.font="18px system-ui,sans-serif";ctx.fillText("Score "+game.score+" · Best "+game.best+" — press Reset game",W/2,H/2+28);}
 else if(game.paused){ctx.fillStyle="#f2ead9";ctx.font="700 34px system-ui,sans-serif";ctx.textAlign="center";
  ctx.fillText("PAUSED",W/2,H/2);}
}
/* ================= Loop: fixed accumulator or variable ================= */
var lastTs=null,accumulator=0,fpsEma=60,frameEma=16,frameCount=0;
var FIXED_DT=1/60;
function frame(ts){
 requestAnimationFrame(frame);
 if(lastTs===null)lastTs=ts;
 var frameMs=ts-lastTs;lastTs=ts;
 if(frameMs>0){fpsEma=fpsEma*0.92+(1000/frameMs)*0.08;frameEma=frameEma*0.92+frameMs*0.08;}
 if(!game.paused){
  if(cfg.loop==="fixed"){
   accumulator+=Math.min(frameMs,250)/1000;
   var guard=0;
   while(accumulator>=FIXED_DT&&guard<8){step(FIXED_DT);accumulator-=FIXED_DT;guard++;}
   if(guard>=8)accumulator=0; /* drop backlog instead of spiral of death */
  }else{
   step(Math.min(frameMs,50)/1000);
  }
 }
 render();frameCount++;
 if(frameCount%15===0)updateStats();
 if(frameCount%30===0)renderEntityList();
}
function $(id){return document.getElementById(id);}
function updateHud(){$("hudScore").textContent=game.score;$("hudLives").textContent=game.lives;$("hudBest").textContent=game.best;
 $("hudState").textContent=game.over?"Game over — press Reset game to play again.":game.paused?"Paused.":"Move mouse or Left/Right arrow keys to catch the falling orbs. Gold = 50.";}
function updateStats(){$("stFps").textContent=Math.round(fpsEma);$("stFrame").textContent=frameEma.toFixed(1)+" ms";
 $("stEntities").textContent=world.entities.size;$("stSteps").textContent=game.steps;}
function renderEntityList(){
 var list=Array.from(world.entities.values()).slice(0,80);
 $("entityList").innerHTML=list.map(function(e){
  return '<button type="button" data-id="'+e.id+'" class="'+(e.id===selectedId?"sel":"")+'">#'+e.id+" "+(e.components.tag||"entity")+" ["+Object.keys(e.components).join(", ")+"]</button>";
 }).join("")||'<button type="button">no entities</button>';
 Array.prototype.forEach.call($("entityList").querySelectorAll("button[data-id]"),function(b){
  b.addEventListener("click",function(){selectEntity(parseInt(b.getAttribute("data-id"),10));});});
 if(selectedId!==null&&world.get(selectedId))showInspector();
}
function showInspector(){var e=world.get(selectedId);
 $("inspector").textContent=e?JSON.stringify({id:e.id,components:e.components},null,2):"Entity gone (destroyed). Select another.";}
function selectEntity(id){selectedId=id;showInspector();renderEntityList();}
function resetGame(){
 world.clear();game.score=0;game.lives=3;game.over=false;game.spawnTimer=0;selectedId=null;
 spawnPaddle();spawnOrb();spawnBall();spawnBall();
 updateHud();updateStats();renderEntityList();render();
}
function showErr(m){$("errBox").textContent=m;$("errBox").className="err show";}
function hideErr(){$("errBox").className="err";}
/* ================= Input & controls ================= */
document.addEventListener("keydown",function(e){keys[e.key]=true;
 if(e.key===" "){e.preventDefault();togglePause();}});
document.addEventListener("keyup",function(e){keys[e.key]=false;});
canvas.addEventListener("mousemove",function(e){var r=canvas.getBoundingClientRect();
 mouseX=(e.clientX-r.left)*(W/(r.width||W));});
canvas.addEventListener("touchmove",function(e){if(e.touches&&e.touches[0]){var r=canvas.getBoundingClientRect();
 mouseX=(e.touches[0].clientX-r.left)*(W/(r.width||W));e.preventDefault();}},{passive:false});
canvas.addEventListener("mouseleave",function(){mouseX=null;});
function togglePause(){game.paused=!game.paused;$("pauseBtn").textContent=game.paused?"Resume":"Pause";updateHud();render();}
$("pauseBtn").addEventListener("click",togglePause);
$("stepBtn").addEventListener("click",function(){if(!game.paused)togglePause();step(FIXED_DT);render();updateStats();renderEntityList();});
$("resetBtn").addEventListener("click",function(){game.paused=false;$("pauseBtn").textContent="Pause";resetGame();});
$("loopSel").addEventListener("change",function(){cfg.loop=$("loopSel").value;accumulator=0;saveJSON(LS_CFG,cfg);});
$("gravRange").addEventListener("input",function(){cfg.gravity=parseInt($("gravRange").value,10);$("gravVal").textContent=cfg.gravity;saveJSON(LS_CFG,cfg);});
$("spawnRange").addEventListener("input",function(){cfg.spawnMs=parseInt($("spawnRange").value,10);$("spawnVal").textContent=cfg.spawnMs;saveJSON(LS_CFG,cfg);});
$("burstBtn").addEventListener("click",function(){
 var n=parseInt($("burstCount").value,10);
 if(isNaN(n)||n<1||n>50){showErr("Ball count must be a whole number between 1 and 50.");return;}
 hideErr();for(var i=0;i<n;i++)spawnBall();updateStats();renderEntityList();});
$("particleBtn").addEventListener("click",function(){burst(W/2,H/3,"#5fd68a",40);updateStats();});
$("deleteBtn").addEventListener("click",function(){
 if(selectedId===null){showErr("Select an entity in the inspector list first, then delete.");return;}
 var e=world.get(selectedId);
 if(e&&e.components.tag==="paddle"){showErr("The paddle is the player — deleting it would break the game. Reset instead.");return;}
 hideErr();world.destroy(selectedId);selectedId=null;showInspector();renderEntityList();updateStats();});
$("loopSel").value=cfg.loop;$("gravRange").value=cfg.gravity;$("gravVal").textContent=cfg.gravity;
$("spawnRange").value=cfg.spawnMs;$("spawnVal").textContent=cfg.spawnMs;
resetGame();
requestAnimationFrame(frame);
window.GameEngineLab={world:world,step:step,render:render,resetGame:resetGame,spawnOrb:spawnOrb,spawnOrbAt:spawnOrbAt,
 spawnBall:spawnBall,burst:burst,aabbOverlap:aabbOverlap,game:game,cfg:cfg,
 getPaddle:function(){return paddle;},setMouseX:function(x){mouseX=x;},setKey:function(k,v){keys[k]=v;},
 selectEntity:selectEntity,updateStats:updateStats};
