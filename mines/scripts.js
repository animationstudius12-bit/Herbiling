/* BetCassino — Arquivo único atualizado
   - Login redesenhado: logo pulsante, canvas spark, loader "Entrando...", som ON/OFF
   - Mantém Mines, Roleta e Plinko já implementados (sons, partículas, cashout animado)
   - Tudo offline; usa localStorage para saldo, usuário e som
*/

/* ================= STORAGE & STATE ================ */
const STORAGE = { BALANCE: 'bet_saldo', BG: 'bet_bg', USER: 'bet_user', SOUND: 'bet_sound' };
let state = {
  user: null,
  balance: parseFloat(localStorage.getItem(STORAGE.BALANCE) || '1000'),
  soundOn: (localStorage.getItem(STORAGE.SOUND) || '1') === '1',
  mines: {}, roleta: {}, plinko: {}
};

/* ================ HELPERS ================= */
const $ = id => document.getElementById(id);
const format = n => Number(n).toFixed(2);
function saveBalance(){ localStorage.setItem(STORAGE.BALANCE, String(state.balance)); updateBalances(); }
function updateBalances(){
  const b = format(state.balance);
  if($('balance')) $('balance').innerText = b;
  if($('balanceMines')) $('balanceMines').innerText = b;
  if($('balanceRoleta')) $('balanceRoleta').innerText = b;
  if($('balancePlinko')) $('balancePlinko').innerText = b;
}
function setSoundOn(v){ state.soundOn = !!v; localStorage.setItem(STORAGE.SOUND, state.soundOn ? '1' : '0'); $('soundToggle').innerText = state.soundOn ? 'ON' : 'OFF'; }

/* ================ WebAudio (synth) ================= */
const AudioCtx = window.AudioContext || window.webkitAudioContext;
const audioCtx = new AudioCtx();

function playTone(freq=440, time=0.08, type='sine', vol=0.06){
  if(!state.soundOn) return;
  try{ if(audioCtx.state === 'suspended') audioCtx.resume(); }catch(e){}
  const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
  o.type = type; o.frequency.value = freq; g.gain.value = vol;
  o.connect(g); g.connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime + time);
}
function clickSound(){ playTone(780,0.04,'sine',0.04) }
function revealSound(){ playTone(620,0.06,'triangle',0.05) }
function explosionSound(){ playTone(90,0.28,'sawtooth',0.18); setTimeout(()=> playTone(220,0.12,'sine',0.08),140) }
function winSound(){ playTone(920,0.06,'triangle',0.09); setTimeout(()=> playTone(720,0.12,'sine',0.06),90) }
function tickSound(){ playTone(520,0.02,'square',0.04) }

/* ================ Background ambient particles ================ */
const bgCanvas = $('bgCanvas'); const bgCtx = bgCanvas.getContext('2d');
function resizeBg(){ bgCanvas.width = window.innerWidth; bgCanvas.height = window.innerHeight; }
window.addEventListener('resize', resizeBg); resizeBg();
let bgParts = [];
function initBg(n=36){ bgParts = []; for(let i=0;i<n;i++){ bgParts.push({ x:Math.random()*bgCanvas.width, y:Math.random()*bgCanvas.height, r: Math.random()*1.6+0.6, vx:(Math.random()-0.5)*0.3, vy:(Math.random()-0.5)*0.2, hue: Math.random()*360 }); } }
initBg();
(function drawBg(){ bgCtx.clearRect(0,0,bgCanvas.width,bgCanvas.height); for(const p of bgParts){ p.x+=p.vx; p.y+=p.vy; if(p.x<-50)p.x=bgCanvas.width+50; if(p.x>bgCanvas.width+50)p.x=-50; if(p.y<-50)p.y=bgCanvas.height+50; if(p.y>bgCanvas.height+50)p.y=-50; const g = bgCtx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r*10); g.addColorStop(0, `hsla(${p.hue},85%,62%,0.08)`); g.addColorStop(1, `hsla(${p.hue},80%,42%,0)`); bgCtx.fillStyle=g; bgCtx.beginPath(); bgCtx.arc(p.x,p.y,p.r*6,0,Math.PI*2); bgCtx.fill(); } requestAnimationFrame(drawBg);} )();

/* ================ LOGIN / UI INIT ================ */
document.addEventListener('DOMContentLoaded', () => {


// --- Depósito via PIX (UI & lógica) ---
const PIX_KEY = 'Manda o PIX FILHAO'; // chave fornecida
// elementos
const btnDeposit = document.getElementById('btnDeposit');
const depositModal = document.getElementById('depositModal');
const depositAmountInput = document.getElementById('depositAmount');
const copyPixBtn = document.getElementById('copyPixBtn');
const markPaidBtn = document.getElementById('markPaidBtn');
const cancelDepositBtn = document.getElementById('cancelDepositBtn');
const pixKeyEl = document.getElementById('pixKey');
const openBankBtn = document.getElementById('openBankBtn');

// persistência de pedidos de depósito (apenas para histórico/teste)
function loadDeposits(){ try{ return JSON.parse(localStorage.getItem('deposits')||'[]'); }catch(e){ return []; } }
function saveDeposits(list){ localStorage.setItem('deposits', JSON.stringify(list)); }

// inserir chave no modal
if(pixKeyEl) pixKeyEl.innerText = PIX_KEY;

// abrir modal
btnDeposit?.addEventListener('click', () => {
  depositAmountInput.value = '';
  depositModal.classList.remove('hidden');
  depositModal.setAttribute('aria-hidden','false');
});

// fechar modal
cancelDepositBtn?.addEventListener('click', () => {
  depositModal.classList.add('hidden');
  depositModal.setAttribute('aria-hidden','true');
});

// copiar chave PIX
copyPixBtn?.addEventListener('click', async () => {
  try{
    await navigator.clipboard.writeText(PIX_KEY);
    copyPixBtn.innerText = 'Copiado!';
    setTimeout(()=> copyPixBtn.innerText = 'Copiar chave', 1400);
  }catch(e){
    alert('Não foi possível copiar automaticamente — selecione e copie manualmente: ' + PIX_KEY);
  }
});

// botão que "abre app do banco" (apenas UX simulado)
openBankBtn?.addEventListener('click', () => {
  alert('Abra o app do seu banco e cole a chave PIX: ' + PIX_KEY + '\n(Isto é apenas um atalho/aviso no protótipo.)');
});

// marcar como pago (simular recebimento)
markPaidBtn?.addEventListener('click', () => {
  const val = parseFloat(depositAmountInput.value);
  if(!val || val <= 0){
    alert('Insira um valor de depósito válido (ex: 100).');
    return;
  }

  // criar registro de depósito (pendente -> marcado por você)
  const deposits = loadDeposits();
  const rec = { id: 'dep_' + Date.now(), amount: val, pix: PIX_KEY, state: 'paid', created: new Date().toISOString() };
  deposits.push(rec);
  saveDeposits(deposits);

  // creditar saldo local (simulação)
  state.balance = (state.balance || 0) + val;
  if(typeof saveBalance === 'function') saveBalance();
  if(typeof updateBalances === 'function') updateBalances();

  // feedback UI
  markPaidBtn.innerText = 'Pago ✅';
  setTimeout(()=> {
    depositModal.classList.add('hidden');
    depositModal.setAttribute('aria-hidden','true');
    markPaidBtn.innerText = 'Pagar';
  }, 900);
});

  // wire controls
  $('loginBtn').addEventListener('click', handleLoginClick);
  $('demoBtn').addEventListener('click', ()=> { $('username').value='admin'; $('password').value='123'; handleLoginClick(); });
  $('soundToggle').addEventListener('click', ()=> setSoundOn(!state.soundOn));
  setSoundOn(localStorage.getItem(STORAGE.SOUND) !== '0');
  $('bgColor').addEventListener('input', e => { document.body.style.background = e.target.value; localStorage.setItem(STORAGE.BG, JSON.stringify({ color: e.target.value })); });

  // navigation
  $('btnMines').addEventListener('click', ()=> showPanel('mines'));
  $('btnRoleta').addEventListener('click', ()=> showPanel('roleta'));
  $('btnPlinko').addEventListener('click', ()=> showPanel('plinko'));
  $('logoutBtn').addEventListener('click', logout);

  // mines
  $('startMines').addEventListener('click', startMinesGame);
  $('cashoutMines').addEventListener('click', cashoutMines);
  $('backFromMines').addEventListener('click', ()=> showPanel('menu'));

  // roleta
  $('spinBtn').addEventListener('click', spinRoleta);
  $('backFromRoleta').addEventListener('click', ()=> showPanel('menu'));

  // plinko
  $('startPlinko').addEventListener('click', startPlinko);
  $('dropBall').addEventListener('click', dropPlinkoBall);
  $('backFromPlinko').addEventListener('click', ()=> showPanel('menu'));

  // initial UI
  updateBalances();
  $('userLabel').innerText = state.user || '—';
  applySavedBg();

  // login canvas spark init
  initLoginSpark();

  // build other visuals
  buildWheelCanvas();
  initMinesParticlesHelpers(); // ensure mines particle helpers exist
  initPlinkoCanvas();

  // show login or menu based on existing user
  showPanel(state.user ? 'menu' : 'login');
});

/* apply saved bg color */
function applySavedBg(){ try{ const bg = JSON.parse(localStorage.getItem(STORAGE.BG) || '{}'); if(bg.color) document.body.style.background = bg.color; }catch(e){} }

/* ================= LOGIN UX FUNCTIONS ================ */
function handleLoginClick(){
  // small validation & UX: show loader animation, then transition to menu
  const u = $('username').value.trim();
  const p = $('password').value.trim();

  // quick mode for demo or correct admin
  if((u === 'admin' && p === '123') || (u && p && u === 'demo')){
    // show loader
    showLoginLoader(true);
    clickSound();
    // simulate loading with progress (no async needed)
    setTimeout(()=> {
      showLoginLoader(false);
      state.user = u || 'admin';
      localStorage.setItem(STORAGE.USER, state.user);
      $('userLabel').innerText = state.user;
      // animate transition
      animateLoginToMenu();
    }, 900); // short delay for feel
  } else {
    // shake effect + sound
    flashLoginError('Usuário ou senha incorretos (modo teste).');
    playTone(240,0.12,'sine',0.06);
  }
}

function showLoginLoader(show){
  const loader = $('loginLoader');
  if(!loader) return;
  if(show) loader.classList.remove('hidden');
  else loader.classList.add('hidden');
}

function flashLoginError(msg){
  const panel = $('login');
  panel.animate([{ transform:'translateX(0)' }, { transform:'translateX(-8px)' }, { transform:'translateX(8px)' }, { transform:'translateX(0)' }], { duration:340 });
  alert(msg);
}

function animateLoginToMenu(){
  const loginEl = $('login'), menuEl = $('menu');
  // animate login out
  loginEl.animate([{ opacity:1, transform:'scale(1)' }, { opacity:0, transform:'scale(.98)' }], { duration:360, easing:'cubic-bezier(.2,.9,.2,1)' });
  setTimeout(()=> {
    loginEl.classList.add('hidden');
    menuEl.classList.remove('hidden');
    menuEl.animate([{ opacity:0, transform:'translateY(12px)' }, { opacity:1, transform:'translateY(0)' }], { duration:420, easing:'cubic-bezier(.2,.9,.2,1)' });
    updateBalances();
  }, 380);
}

/* login spark — small decorative canvas around logo */
let loginSparkCanvas, loginSparkCtx, sparkParticles = [], loginSparkAnim = false;
function initLoginSpark(){
  loginSparkCanvas = $('loginSpark'); if(!loginSparkCanvas) return;
  loginSparkCtx = loginSparkCanvas.getContext('2d');
  resizeLoginSpark(); window.addEventListener('resize', resizeLoginSpark);
  for(let i=0;i<24;i++) sparkParticles.push({ x:Math.random()*loginSparkCanvas.width, y:Math.random()*loginSparkCanvas.height, vx:(Math.random()-0.5)*0.6, vy:(Math.random()-0.5)*0.6, r:Math.random()*1.8+0.6, hue:160+Math.random()*60 });
  requestAnimationFrame(drawLoginSpark);
}
function resizeLoginSpark(){
  if(!loginSparkCanvas) return;
  loginSparkCanvas.width = 160; loginSparkCanvas.height = 160;
}
function drawLoginSpark(){
  if(!loginSparkCtx) return;
  loginSparkCtx.clearRect(0,0,loginSparkCanvas.width,loginSparkCanvas.height);
  for(const p of sparkParticles){
    p.x += p.vx; p.y += p.vy;
    if(p.x < -10) p.x = loginSparkCanvas.width + 10;
    if(p.x > loginSparkCanvas.width + 10) p.x = -10;
    if(p.y < -10) p.y = loginSparkCanvas.height + 10;
    if(p.y > loginSparkCanvas.height + 10) p.y = -10;
    const g = loginSparkCtx.createRadialGradient(p.x,p.y,0,p.x,p.y,p.r*6);
    g.addColorStop(0, `hsla(${p.hue},90%,60%,0.12)`);
    g.addColorStop(1, `hsla(${p.hue},70%,40%,0)`);
    loginSparkCtx.fillStyle = g;
    loginSparkCtx.beginPath(); loginSparkCtx.arc(p.x,p.y,p.r*4,0,Math.PI*2); loginSparkCtx.fill();
  }
  requestAnimationFrame(drawLoginSpark);
}

/* ================ NAV / LOGOUT ================ */
function showPanel(name){
  ['login','menu','mines','roleta','plinko'].forEach(id=>{ const el=$(id); if(!el) return; el.classList.toggle('hidden', id!==name); });
  updateBalances();
  if(name==='mines') prepareMinesUI();
  if(name==='plinko') preparePlinkoUI();
}
function logout(){ state.user=null; localStorage.removeItem(STORAGE.USER); showPanel('login'); }

/* ================ MINES (full) ================ */
/* We'll include Mines code: grid builder, reveal logic, probabilistic multiplier, particles, sound, cashout animation. */

const minesCanvas = $('minesParticles'); let mctx = null, mParticles = [], mAnimRunning = false;

function initMinesParticlesHelpers(){ // ensure canvas positioned/resized
  resizeMinesCanvas();
  // mctx created on first loop
}
function resizeMinesCanvas(){
  try{
    const panel = $('mines');
    if(!panel) return;
    const c = $('minesParticles');
    c.width = panel.clientWidth;
    c.height = panel.clientHeight;
    c.style.left = panel.offsetLeft + 'px';
    c.style.top = panel.offsetTop + 'px';
  }catch(e){}
}
window.addEventListener('resize', ()=> { try{ resizeMinesCanvas(); }catch(e){} });

function emitExplosion(x,y){
  for(let i=0;i<80;i++){
    mParticles.push({ x, y, vx:(Math.random()-0.5)*8, vy:(Math.random()-1.6)*8, life: Math.random()*1+0.6, size: Math.random()*6+2, color:`hsl(${Math.random()*20},80%,60%)`});
  }
  loopMinesParticles();
}
function emitSparkles(x,y){
  for(let i=0;i<28;i++){
    mParticles.push({ x:x+(Math.random()-0.5)*26, y:y+(Math.random()-0.5)*26, vx:(Math.random()-0.5)*1.8, vy:(Math.random()-1.6)*1.6, life: Math.random()*1.2+0.4, size: Math.random()*4+1, color:`hsl(${Math.random()*120+120},85%,65%)`});
  }
  loopMinesParticles();
}
function emitConfetti(){
  const panel = $('mines');
  if(!panel) return;
  const w = panel.clientWidth, h = panel.clientHeight;
  for(let i=0;i<120;i++){
    mParticles.push({ x: Math.random()*w, y: -10, vx:(Math.random()-0.5)*3, vy: Math.random()*3+1, life: Math.random()*2+1.2, size: Math.random()*6+3, color: `hsl(${Math.random()*120+100},85%,55%)` });
  }
  loopMinesParticles();
}
function loopMinesParticles(){
  if(mAnimRunning) return;
  mAnimRunning = true;
  const panel = $('mines');
  mctx = minesCanvas.getContext('2d');
  resizeMinesCanvas();
  let last = performance.now();
  function loop(now){
    const dt = (now - last)/1000; last = now;
    mctx.clearRect(0,0,minesCanvas.width,minesCanvas.height);
    for(let i=mParticles.length-1;i>=0;i--){
      const p = mParticles[i];
      p.x += p.vx; p.y += p.vy; p.life -= dt;
      if(p.type !== 'spark') p.vy += 9*dt;
      mctx.beginPath(); mctx.fillStyle = p.color; mctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      mctx.arc(p.x, p.y, p.size, 0, Math.PI*2); mctx.fill();
      if(p.life <= 0 || p.y > minesCanvas.height + 50) mParticles.splice(i,1);
    }
    mctx.globalAlpha = 1;
    if(mParticles.length>0) requestAnimationFrame(loop);
    else mAnimRunning = false;
  }
  requestAnimationFrame(loop);
}

/* Mines game core */
function prepareMinesUI(){
  if(!$('mines')) return;
  $('minesGrid').innerHTML = '';
  $('minesMult').innerText = '1.00x';
  $('cashoutMines').disabled = true;
  $('betMines').value = '';
  $('balanceMines').innerText = format(state.balance);
  state.mines = { running:false, bet:0, bombs:parseInt($('bombCount').value||4), grid:[], revealedSafe:0, mult:1.0, size:parseInt($('gridSize').value||5) };
  resizeMinesCanvas();
}
function startMinesGame(){
  try{ if(audioCtx.state === 'suspended') audioCtx.resume(); }catch(e){}
  const bet=parseFloat($('betMines').value); const bombs=parseInt($('bombCount').value); const size=parseInt($('gridSize').value);
  if(isNaN(bet)||bet<=0){ alert('Aposta inválida'); return; }
  if(bet>state.balance){ alert('Saldo insuficiente'); return; }
  state.balance -= bet; saveBalance(); updateBalances();
  state.mines.bet=bet; state.mines.bombs=bombs; state.mines.running=true; state.mines.revealedSafe=0; state.mines.mult=1.0; state.mines.size=size;
  $('cashoutMines').disabled=false; buildMinesGrid();
  $('minesMult').innerText = state.mines.mult.toFixed(2)+'x';
  clickSound();
}
function buildMinesGrid(){
  const size = state.mines.size; const rows = size===6?5:size; const cols = size===6?6:size; const total=rows*cols;
  const bombs=state.mines.bombs; const positions=new Set(); while(positions.size<bombs) positions.add(Math.floor(Math.random()*total));
  const container=$('minesGrid'); container.style.gridTemplateColumns=`repeat(${cols},86px)`; container.innerHTML='';
  const grid=[]; for(let i=0;i<total;i++){ const cell=document.createElement('div'); cell.className='cell'; cell.dataset.index=i; container.appendChild(cell); const isBomb=positions.has(i); grid.push({bomb:isBomb,revealed:false}); cell.addEventListener('click',()=> onClickMinesCell(i,cell)); }
  state.mines.grid=grid;
}
function onClickMinesCell(idx,el){
  if(!state.mines.running) return; const cell=state.mines.grid[idx]; if(cell.revealed) return;
  try{ if(audioCtx.state==='suspended') audioCtx.resume(); }catch(e){}
  const rect=el.getBoundingClientRect(); const panelRect=$('mines').getBoundingClientRect(); const cx=rect.left-panelRect.left+rect.width/2; const cy=rect.top-panelRect.top+rect.height/2;
  if(cell.bomb){ cell.revealed=true; el.classList.add('bomb','revealed'); el.textContent='💣'; state.mines.running=false; $('cashoutMines').disabled=true; explosionSound(); emitExplosion(cx,cy); revealAllMines(); setTimeout(()=>alert('💥 Explodiu! Você perdeu.'),220); }
  else { cell.revealed=true; el.classList.add('revealed'); el.textContent='💎'; revealSound(); emitSparkles(cx,cy); const total=state.mines.grid.length; const bombs=state.mines.grid.filter(c=>c.bomb).length; const revealedSafe=state.mines.grid.filter(c=>c.revealed && !c.bomb).length; const revealedBombs=state.mines.grid.filter(c=>c.revealed && c.bomb).length; const remainingTotal=total-(revealedSafe+revealedBombs); const remainingSafe=(total-bombs)-revealedSafe; let p_safe=1; if(remainingTotal>0) p_safe=Math.max(0.0001, remainingSafe/remainingTotal); const factor=Math.min(1/p_safe,2.25); state.mines.mult=Math.max(1, state.mines.mult*factor*0.98+0.02*(state.mines.mult*factor)); if(!isFinite(state.mines.mult)||state.mines.mult>1e8) state.mines.mult=1e8; state.mines.revealedSafe=revealedSafe; $('minesMult').innerText=state.mines.mult.toFixed(2)+'x'; }
}
function cashoutMines(){ if(!state.mines.running) return; const win=state.mines.bet*state.mines.mult; animateBalanceIncrement(win, ()=>{ state.balance += win; saveBalance(); updateBalances(); state.mines.running=false; $('cashoutMines').disabled=true; winSound(); emitConfetti(); revealAllMines(); showCashoutAnim('+'+format(win)); setTimeout(()=>{ alert(`💸 Você sacou ${format(win)} créditos!`); },200); }); }
function revealAllMines(){ const cells=document.querySelectorAll('#minesGrid .cell'); cells.forEach((el,i)=>{ const g=state.mines.grid[i]; if(g.bomb){ el.classList.add('bomb','revealed'); el.textContent='💣'; } else if(g.revealed){} else { el.classList.add('revealed'); el.textContent='💎'; } }); }

/* animateBalanceIncrement & showCashoutAnim */
function animateBalanceIncrement(amount, cb){
  const steps = 24; let i = 0; const start = state.balance; const step = amount/steps;
  const intv = setInterval(()=>{ i++; state.balance = start + step * i; updateBalances(); if(i>=steps){ clearInterval(intv); state.balance = start; if(cb) cb(); } }, 18);
}
function showCashoutAnim(txt){
  const el = $('cashoutAnim'); el.classList.remove('hidden'); el.innerText = txt; el.style.opacity = 0; el.style.transform = 'translateY(12px) scale(.96)';
  requestAnimationFrame(()=> { el.style.transition = 'all .55s cubic-bezier(.2,.9,.2,1)'; el.style.opacity = 1; el.style.transform = 'translateY(0) scale(1)'; });
  setTimeout(()=> { el.style.transition = 'all .45s ease'; el.style.opacity = 0; setTimeout(()=> el.classList.add('hidden'),450); }, 1600);
}

/* ================ ROLETTE (basic) ================ */
const wheelCanvas = $('wheelCanvas'); const wheelCtx = wheelCanvas && wheelCanvas.getContext('2d');
const wheelSegments = 37; const wheelDegPer = 360/wheelSegments; let wheelRotation = 0;
function buildWheelCanvas(){
  if(!wheelCanvas) return;
  const ctx = wheelCtx; const size = wheelCanvas.width; const cx = size/2; const cy = size/2; const r = size/2 - 6;
  ctx.clearRect(0,0,size,size);
  for(let i=0;i<wheelSegments;i++){
    const start=(i*wheelDegPer - 90)*Math.PI/180; const end=((i+1)*wheelDegPer - 90)*Math.PI/180;
    ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,r,start,end); ctx.closePath();
    const number=i; const color = (number===0)?'#1db954':isRed(number)?'#e74c3c':'#111';
    ctx.fillStyle=color; ctx.fill();
    ctx.save(); ctx.translate(cx,cy); const angle=(i*wheelDegPer + wheelDegPer/2 -90)*Math.PI/180; ctx.rotate(angle); ctx.fillStyle='#fff'; ctx.font='bold 12px Inter, Arial'; ctx.textAlign='right'; ctx.fillText(String(number), r-10, 6); ctx.restore();
  }
}
function isRed(n){ const reds=new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]); return reds.has(n); }
function spinRoleta(){
  if(!wheelCanvas) return;
  try{ if(audioCtx.state==='suspended') audioCtx.resume(); }catch(e){}
  const bet=parseFloat($('betRoleta').value); const choiceRaw=$('betChoice').value.trim().toLowerCase(); const type=$('betType').value;
  if(isNaN(bet)||bet<=0){ alert('Aposta inválida'); return; } if(bet>state.balance){ alert('Saldo insuficiente'); return; }
  if(type==='color' && !choiceRaw){ alert('Escolha red/black'); return; } if(type==='number' && (choiceRaw===''||isNaN(Number(choiceRaw)))){ alert('Escolha número 0-36'); return; }
  state.balance -= bet; saveBalance(); updateBalances();
  const result=Math.floor(Math.random()*37); const targetTurns=5 + Math.floor(Math.random()*3); const targetAngle=(targetTurns*360) + ((wheelSegments - result) * wheelDegPer) + (Math.random()*wheelDegPer - wheelDegPer/2);
  const inner = wheelCanvas; const duration=4200; const start = performance.now(); const startAngle = wheelRotation % 360; const change = targetAngle - startAngle; let lastTick = 0; function animate(now){ const t = Math.min(1,(now-start)/duration); const ease = 1 - Math.pow(1-t,3); const angle = startAngle + change*ease; wheelRotation = angle; inner.style.transform = `rotate(${angle}deg)`; if(Math.floor(now/80)!==Math.floor(lastTick/80)) tickSound(); lastTick = now; if(t<1) requestAnimationFrame(animate); else { setTimeout(()=> finalizeSpin(result,bet,type,choiceRaw),120); } } requestAnimationFrame(animate);
}
function finalizeSpin(number,bet,type,choiceRaw){
  const color = (number===0)?'green':(isRed(number)?'red':'black'); $('roletaStatus').innerText = `Resultado: ${number} (${color})`;
  let win=0; if(type==='color'){ if(choiceRaw===color) win=bet*2; } else { if(Number(choiceRaw)===number) win=bet*36; }
  if(win>0){ state.balance += win; saveBalance(); updateBalances(); winSound(); alert(`🎉 Você ganhou ${format(win)} créditos!`); } else { playTone(220,0.18,'sine',0.08); alert('😢 Você perdeu'); }
  updateBalances();
}

/* ================ PLINKO ================ */
const plinkoCanvas = $('plinkoCanvas'); const pctx = plinkoCanvas && plinkoCanvas.getContext('2d');
let PL = { width:720, height:560, pegs:[], ball:null, anim:false, lines:16, cols:17, theme:'neon', risk:'medium', multipliers:[], slotsX:[] };

function plinkoConfigFromLines(lines){
  return { rows: lines, cols: lines + 1 };
}
function preparePlinkoUI(){
  if(!plinkoCanvas) return;
  PL.lines = parseInt($('plinkoLines').value||16);
  PL.theme = $('plinkoTheme').value || 'neon';
  PL.risk = $('plinkoRisk').value || 'medium';
  const cfg = plinkoConfigFromLines(PL.lines);
  PL.rows = cfg.rows; PL.cols = cfg.cols;
  PL.multipliers = generateMultipliers(PL.cols, PL.risk);
  buildPlinkoPegs(PL.rows, PL.cols);
  drawPlinkoStatic();
  $('balancePlinko').innerText = format(state.balance);
  $('dropBall').disabled = true;
}
function generateMultipliers(cols, risk){
  const base = new Array(cols).fill(1);
  for(let i=0;i<cols;i++){
    const pos = Math.abs(i - (cols-1)/2);
    const norm = pos / ((cols-1)/2);
    let m;
    if(risk==='low') m = 1 + (1 - norm) * 1.2;
    else if(risk==='medium') m = 1 + (1 - norm) * (0.6 + (1-norm)*1.4);
    else m = 1 + norm * 4.5;
    m = Math.max(1, Math.round(m*100)/100);
    base[i] = m;
  }
  return base;
}
function buildPlinkoPegs(rows, cols){
  PL.pegs = [];
  const leftMargin = 60, rightMargin = 60;
  const usableW = PL.width - leftMargin - rightMargin;
  const spacingX = usableW / (cols - 1);
  const spacingY = (PL.height - 160) / (rows + 2);
  for(let r=0;r<rows;r++){
    const count = cols;
    const offset = (r%2===0) ? 0 : spacingX/2;
    for(let c=0;c<count;c++){
      const x = leftMargin + offset + c*spacingX;
      const y = 80 + r*spacingY;
      PL.pegs.push({ x, y, r:8 });
    }
  }
  PL.slotsX = [];
  for(let i=0;i<cols;i++){
    const sx = leftMargin + i*spacingX;
    PL.slotsX.push(sx);
  }
}
function drawPlinkoStatic(){
  if(!pctx) return;
  const ctx = pctx; ctx.clearRect(0,0,PL.width,PL.height);
  for(const peg of PL.pegs){
    ctx.beginPath();
    if(PL.theme==='neon'){ ctx.fillStyle = 'rgba(30,243,201,0.95)'; ctx.shadowColor='rgba(30,243,201,0.25)'; ctx.shadowBlur=14; }
    else if(PL.theme==='classic'){ ctx.fillStyle='#f2b50f'; ctx.shadowColor='rgba(242,181,15,0.18)'; ctx.shadowBlur=10; }
    else { ctx.fillStyle='#e74c3c'; ctx.shadowColor='rgba(231,76,60,0.18)'; ctx.shadowBlur=8; }
    ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI*2); ctx.fill(); ctx.shadowBlur=0;
  }
  ctx.fillStyle='rgba(255,255,255,0.04)'; ctx.fillRect(40, PL.height-70, PL.width-80, 6);
  ctx.font='bold 14px Inter, Arial'; ctx.fillStyle='#fff'; ctx.textAlign='center';
  for(let i=0;i<PL.slotsX.length;i++){
    const x = PL.slotsX[i]; const m = PL.multipliers[i].toFixed(2);
    ctx.fillStyle = PL.theme==='neon' ? '#1ef3c9' : (PL.theme==='classic' ? '#ffd166' : '#ff8b8b');
    ctx.fillText(`${m}x`, x, PL.height-84);
  }
}
function startPlinko(){
  const bet = parseFloat($('betPlinko').value);
  if(isNaN(bet)||bet<=0){ alert('Aposta inválida'); return; }
  if(bet>state.balance){ alert('Saldo insuficiente'); return; }
  state.plinko = { bet };
  preparePlinkoUI();
  $('dropBall').disabled = false; $('startPlinko').disabled = true;
  clickSound();
}
function dropPlinkoBall(){
  if(!state.plinko || !state.plinko.bet) return;
  $('dropBall').disabled = true;
  const startX = PL.width/2 + (Math.random()-0.5)*80; const startY = 30;
  PL.ball = { x:startX, y:startY, vx: (Math.random()-0.5)*1, vy:0, r:9, stuck:false };
  animatePlinkoBall();
}
function animatePlinkoBall(){
  if(PL.anim) return;
  PL.anim = true;
  const ctx = pctx;
  const gravity = 0.28;
  const friction = 0.998;
  let last = performance.now();
  function frame(now){
    const dt = Math.min(0.032, (now-last)/1000); last = now;
    if(PL.ball){
      PL.ball.vy += gravity;
      PL.ball.vx *= friction;
      PL.ball.x += PL.ball.vx * 60 * dt;
      PL.ball.y += PL.ball.vy * 60 * dt;
      for(const peg of PL.pegs){
        const dx = PL.ball.x - peg.x; const dy = PL.ball.y - peg.y; const dist = Math.sqrt(dx*dx+dy*dy);
        if(dist < PL.ball.r + peg.r){
          const nx = dx / dist; const ny = dy / dist;
          const push = (PL.ball.r + peg.r) - dist;
          PL.ball.x += nx * push; PL.ball.y += ny * push;
          const dot = PL.ball.vx*nx + PL.ball.vy*ny;
          PL.ball.vx -= 2*dot*nx; PL.ball.vy -= 2*dot*ny;
          PL.ball.vx += (Math.random()-0.5)*0.6;
          tickSound();
          emitPlinkoHit(PL.ball.x, PL.ball.y);
        }
      }
      if(PL.ball.x < 20) { PL.ball.x = 20; PL.ball.vx = Math.abs(PL.ball.vx)*0.6; }
      if(PL.ball.x > PL.width-20) { PL.ball.x = PL.width-20; PL.ball.vx = -Math.abs(PL.ball.vx)*0.6; }
      if(PL.ball.y > PL.height - 100){
        let best = 0; let bestD = 9999;
        for(let i=0;i<PL.slotsX.length;i++){
          const d = Math.abs(PL.ball.x - PL.slotsX[i]);
          if(d < bestD){ bestD = d; best = i; }
        }
        finalizePlinkoSlot(best);
        PL.ball = null;
      }
    }
    drawPlinkoFrame();
    if(PL.ball) requestAnimationFrame(frame);
    else { PL.anim = false; $('startPlinko').disabled = false; }
  }
  requestAnimationFrame(frame);
}
let plinkoParticles = [];
function emitPlinkoHit(x,y){
  if(!state.soundOn) return;
  for(let i=0;i<8;i++){
    plinkoParticles.push({ x, y, vx:(Math.random()-0.5)*2.8, vy:(Math.random()-1.5)*2.8, life: Math.random()*0.5+0.3, size: Math.random()*3+1, color: PL.theme==='neon'? 'hsl(170,90%,60%)' : (PL.theme==='classic'? '#ffd166':'#ff8b8b') });
  }
  loopPlinkoParticles();
}
function drawPlinkoFrame(){
  if(!pctx) return;
  const ctx = pctx; ctx.clearRect(0,0,PL.width,PL.height);
  for(const peg of PL.pegs){ ctx.beginPath(); ctx.fillStyle = (PL.theme==='neon'? 'rgba(30,243,201,0.98)' : (PL.theme==='classic' ? '#f7c64e' : '#ff8b8b')); ctx.shadowColor = ctx.fillStyle; ctx.shadowBlur = PL.theme==='neon'? 16:8; ctx.arc(peg.x, peg.y, peg.r, 0, Math.PI*2); ctx.fill(); ctx.shadowBlur=0; }
  ctx.fillStyle='rgba(255,255,255,0.04)'; ctx.fillRect(40, PL.height-70, PL.width-80, 6);
  ctx.font='bold 14px Inter, Arial'; ctx.textAlign='center';
  for(let i=0;i<PL.slotsX.length;i++){ const x = PL.slotsX[i]; const m = PL.multipliers[i].toFixed(2); ctx.fillStyle = PL.theme==='neon'? '#1ef3c9' : (PL.theme==='classic'? '#ffd166' : '#ff8b8b'); ctx.fillText(`${m}x`, x, PL.height-84); }
  if(PL.ball){ ctx.beginPath(); ctx.fillStyle = PL.theme==='neon'? '#ffd' : '#fff'; ctx.shadowColor = PL.theme==='neon'? 'rgba(255,230,140,0.16)' : 'rgba(255,255,255,0.06)'; ctx.shadowBlur = 14; ctx.arc(PL.ball.x, PL.ball.y, PL.ball.r, 0, Math.PI*2); ctx.fill(); ctx.shadowBlur=0; }
  if(plinkoParticles.length>0){ for(let i=plinkoParticles.length-1;i>=0;i--){ const p = plinkoParticles[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.016; ctx.beginPath(); ctx.globalAlpha = Math.max(0,Math.min(1,p.life)); ctx.fillStyle = p.color; ctx.arc(p.x,p.y,p.size,0,Math.PI*2); ctx.fill(); ctx.globalAlpha=1; if(p.life<=0) plinkoParticles.splice(i,1); } }
}
let plinkoParticlesRunning=false;
function loopPlinkoParticles(){ if(plinkoParticlesRunning) return; plinkoParticlesRunning=true; function loop(){ if(plinkoParticles.length>0){ drawPlinkoFrame(); requestAnimationFrame(loop); } else plinkoParticlesRunning=false; } requestAnimationFrame(loop); }
function finalizePlinkoSlot(slotIndex){
  const m = PL.multipliers[slotIndex] || 1;
  const bet = state.plinko.bet || parseFloat($('betPlinko').value);
  const payout = bet * m;
  animateBalanceIncrement(payout, ()=> {
    state.balance += payout; saveBalance(); updateBalances();
    winSound(); showPlinkoResult(slotIndex, m, payout);
    for(let i=0;i<60;i++) plinkoParticles.push({ x: PL.slotsX[slotIndex] + (Math.random()-0.5)*60, y: PL.height-100 + Math.random()*20, vx:(Math.random()-0.5)*4, vy: -Math.random()*3-1, life: Math.random()*1.6+0.6, size: Math.random()*5+2, color: PL.theme==='neon'? 'hsl(160,90%,60%)' : (PL.theme==='classic'? '#ffd166':'#ff8b8b') });
    loopPlinkoParticles();
  });
}
function showPlinkoResult(slotIndex, multiplier, payout){
  $('plinkoStatus').innerText = `Slot ${slotIndex} — x${multiplier.toFixed(2)} — ganhou ${format(payout)} cred`;
  const el = $('plinkoStatus'); el.style.opacity=1; setTimeout(()=> el.style.opacity=0.9,10); setTimeout(()=> el.style.opacity=1,120);
  setTimeout(()=> { $('startPlinko').disabled=false; }, 700);
}

/* init plinko canvas sizes */
function initPlinkoCanvas(){ if(!plinkoCanvas) return; PL.width = plinkoCanvas.width; PL.height = plinkoCanvas.height; }

/* ================ UTIL ================ */
function applySavedBg(){ try{ const bg = JSON.parse(localStorage.getItem(STORAGE.BG) || '{}'); if(bg.color) document.body.style.background = bg.color; }catch(e){} }

/* expose state for debug */
window._betApp = { state, saveBalance, showPanel };

/* final UI init */
updateBalances();

