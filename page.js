// Figures of the page. Data in data.js; all labels and text stay in index.html.
{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)');
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const fit=c=>{const k=Math.min(devicePixelRatio||1,2.5),w=c.clientWidth,h=c.clientHeight;c.width=Math.round(w*k);c.height=Math.round(h*k);const g=c.getContext('2d');g.setTransform(k,0,0,k,0,0);return[g,w,h]};

// 1. Polarization field: one line per point of a ring grid (positions in microarcseconds)
const T=DATA.ticks, pts=[], sky=$('#sky');
for(let k=0;k<T.n;k++){const r=T.r0+k*T.step,n=Math.floor(2*Math.PI*r/T.arc+.5);for(let j=0;j<n;j++){const a=2*Math.PI*(j+.5*(k%2))/n;pts.push([T.cx+r*Math.cos(a),T.cy+r*Math.sin(a)])}}
const states={};for(const s of['mad','insane','sane'])states[s]={a:bytes(T[s].a),p:bytes(T[s].p),i:bytes(T[s].i),s:T[s].s};
let now='mad', cur={a:Float32Array.from(states.mad.a),p:Float32Array.from(states.mad.p),i:Float32Array.from(states.mad.i),s:[...states.mad.s]}, frame=0;
const paint=()=>{
  const [g,W,H]=fit(sky), wide=getComputedStyle(sky).position==='absolute';
  const S=wide?Math.min(H/96,W/150):W/86, x0=wide?W*.695:W/2, y0=H/2, X=x=>x0+(x-T.cx)*S, Y=y=>y0-(y-T.cy)*S;
  g.clearRect(0,0,W,H);g.strokeStyle=g.fillStyle=getComputedStyle(sky).color;g.lineCap='round';
  for(let n=0;n<pts.length;n++){
    const w=cur.i[n]/255, L=cur.p[n]/255*5.4*S, t=cur.a[n]/256*Math.PI; if(L<.6)continue;
    const dx=Math.cos(t)*L/2, dy=-Math.sin(t)*L/2, x=X(pts[n][0]), y=Y(pts[n][1]);
    g.globalAlpha=Math.min(1,.2+1.15*w);g.lineWidth=(.1+.34*w)*S;g.beginPath();g.moveTo(x-dx,y-dy);g.lineTo(x+dx,y+dy);g.stroke();
  }
  g.globalAlpha=1;g.beginPath();g.arc(X(cur.s[0]),Y(cur.s[1]),cur.s[2]*S,0,7);g.fill();
};
const go=(name,ms)=>{
  cancelAnimationFrame(frame);const b=states[name], a={a:cur.a.slice(),p:cur.p.slice(),i:cur.i.slice(),s:[...cur.s]};now=name;
  const set=f=>{for(let n=0;n<pts.length;n++){let d=((b.a[n]-a.a[n])%256+384)%256-128;cur.a[n]=a.a[n]+f*d;cur.p[n]=a.p[n]+f*(b.p[n]-a.p[n]);cur.i[n]=a.i[n]+f*(b.i[n]-a.i[n])}for(let k=0;k<3;k++)cur.s[k]=a.s[k]+f*(b.s[k]-a.s[k]);paint()};
  if(!ms||calm.matches||document.hidden)return set(1);
  let t0;const step=t=>{t0??=t;const u=Math.min(1,(t-t0)/ms);set(u<.5?4*u*u*u:1-Math.pow(2-2*u,3)/2);if(u<1)frame=requestAnimationFrame(step)};frame=requestAnimationFrame(step);
};
for(const b of $$('[data-state]'))b.addEventListener('click',()=>{
  const s=b.dataset.state;for(const o of $$('[data-state]'))o.setAttribute('aria-pressed',o===b);for(const p of $$('[data-say]'))p.classList.toggle('on',p.dataset.say===s);go(s,900);
});

// 2. Echo geometry. Extra path r(1 - cos(angle to Earth)); now lit where it exceeds c times the delay. Units: km, Earth to the right.
const echo=$('#echo'), slide=$('#delay'), C=299.792458, K=640/1280, ex=x=>300.8+x*K, ey=y=>200-y*K, NS='http://www.w3.org/2000/svg';
const add=(t,o)=>{const e=document.createElementNS(NS,t);for(const k in o)e.setAttribute(k,o[k]);echo.append(e);return e};
const dots=[];for(let n=7;n<1500;n++){const r=17*Math.pow(n,.56), a=n*2.399963, x=r*Math.cos(a), y=r*Math.sin(a);if(Math.abs(ex(x)-320)<316&&Math.abs(ey(y)-200)<196)dots.push([r-x,add('circle',{cx:ex(x).toFixed(1),cy:ey(y).toFixed(1),r:(4.6*Math.pow(60/Math.max(r,60),.32)).toFixed(2)})])}
const curve=add('path',{class:'curve'});add('circle',{class:'hole',cx:ex(0),cy:ey(0),r:7});
const move=()=>{
  const t=+slide.value, d=C*t;for(const [extra,e] of dots)e.classList.toggle('on',extra>d);
  let p='';for(let y=-400;y<=400;y+=8){const x=(y*y-d*d)/(2*d);p+=(p?'L':'M')+ex(x).toFixed(1)+' '+ey(y).toFixed(1)}curve.setAttribute('d',p);
  $('#ms').textContent=t.toFixed(1)+' ms';$('#path').textContent=Math.round(d/10)*10+' km';slide.setAttribute('aria-valuetext',t.toFixed(1)+' milliseconds');
};
slide.addEventListener('input',move);move();

// 3. Gas density in the equatorial plane, interpolated from the polar grid of the simulation
const D=DATA.density, R=D.r, nr=R.length, np=D.nphi, stops=[[42,5,8],[107,15,16],[179,47,18],[242,107,33],[255,169,92],[255,226,184]];
const ramp=v=>{const f=v*(stops.length-1),k=Math.min(stops.length-2,f|0),u=f-k;return stops[k].map((c,n)=>c+u*(stops[k+1][n]-c))};
const gas=c=>{
  const q=bytes(D[c.dataset.run]), N=Math.round(c.clientWidth*Math.min(devicePixelRatio||1,2));if(!N||c.drawn===N)return;c.width=c.height=c.drawn=N;
  const g=c.getContext('2d'), im=g.createImageData(N,N), o=im.data, h=N/2, max=R[nr-1], lr0=Math.log(R[0]), lr1=Math.log(max);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const X=(x+.5-h)/h*max, Y=(h-y-.5)/h*max, r=Math.hypot(X,Y), n=4*(y*N+x), edge=(max-r)*h/max+.5;if(edge<=0)continue;
    let col=[12,3,2];
    const hole=(r-3.06)*h/max+.5;
    if(hole>0){
      let k=Math.min(nr-2,Math.max(0,Math.floor((Math.log(Math.max(r,R[0]))-lr0)/(lr1-lr0)*(nr-1))));while(k>0&&R[k]>r)k--;while(k<nr-2&&R[k+1]<r)k++;
      const u=Math.min(1,Math.max(0,(r-R[k])/(R[k+1]-R[k]))), f=((Math.atan2(Y,X)/(2*Math.PI)+1)%1)*np-.5, j=(Math.floor(f)+np)%np, w=f-Math.floor(f), j1=(j+1)%np;
      const val=(q[k*np+j]*(1-w)+q[k*np+j1]*w)*(1-u)+(q[(k+1)*np+j]*(1-w)+q[(k+1)*np+j1]*w)*u, z=ramp(val/255), m=Math.min(1,hole);
      col=z.map((s,i)=>s*m+col[i]*(1-m));
    }
    o[n]=col[0];o[n+1]=col[1];o[n+2]=col[2];o[n+3]=255*Math.min(1,edge);
  }
  g.putImageData(im,0,0);
};

const all=()=>{paint();$$('.gas canvas').forEach(gas)};
let wait;new ResizeObserver(()=>{clearTimeout(wait);wait=setTimeout(all,60)}).observe(document.body);
all();
}
