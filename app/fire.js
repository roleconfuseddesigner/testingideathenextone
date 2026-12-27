// A fire drawn by the graphics chip: no video file, no loop point, no burn-in.
// Fire.to(1) fills the screen, Fire.to(0) settles it beside the list.
(function () {
  'use strict';
  var canvas = document.getElementById('fire');
  var gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var target = 0, open = 0, last = 0, clock = 20;
  window.Fire = { to: function (v) { target = v; if (still) { open = v; draw(); } } };
  if (!gl) { canvas.style.background = 'radial-gradient(ellipse at 72% 100%, #a33a08, #000 55%)'; return; }

  var vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var fs = [
    'precision highp float;',
    'uniform vec2 R;uniform float T,O;',
    'float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){return n(p)*.55+n(p*2.1+3.7)*.29+n(p*4.3+9.1)*.16;}',
    'float cap(vec2 p,vec2 a,vec2 b,float r){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}',
    'void main(){',
    ' float wide=step(1.,R.x/R.y);',
    ' vec2 c=mix(vec2(mix(.5,.73,wide),mix(.05,.15,wide)),vec2(.5,.15),O);',
    ' c+=vec2(sin(T*.0105),.5*sin(T*.0157))*.02;', // slow drift, so no log sits still on an OLED
    ' float s=mix(mix(.62,.42,wide),mix(.8,.62,wide),O)*min(R.x,R.y*1.5);',
    ' vec2 p=(gl_FragCoord.xy-c*R)/s;',
    ' float up=max(p.y,0.);',
    ' float sway=(fbm(vec2(p.x*1.6+4.,up*1.7-T*.75))-.5)*up*1.1;',
    ' float x=p.x+sway;',
    ' float tongues=fbm(vec2(x*4.2,up*2.1-T*1.35));',
    ' float body=1.-pow(abs(x)/.6,2.);',
    ' float tall=mix(.62,.85,O)*(.72+.5*n(vec2(x*3.+7.,T*.55)));',
    ' float v=body*tall-up*(1.+.35*abs(x))+(tongues-.52)*1.05*smoothstep(-.02,.35,up);',
    ' float f=smoothstep(0.,mix(.62,1.05,O),v)*smoothstep(-.1,.02,p.y);',
    ' vec3 col=vec3(.95,.23,.03)*f+vec3(.62,.42,.08)*f*f+vec3(.25,.3,.2)*pow(f,5.);',
    // light the flames throw into the room
    ' float beat=.85+.15*n(vec2(T*1.7,2.));',
    ' col+=vec3(.16,.045,.01)*beat*max(0.,exp(-2.6*length(p*vec2(.8,1.1)-vec2(0.,.1)))-.09);',
    // three logs, lit from above, embers in the cracks
    ' float bark=fbm(p*vec2(16.,42.));',
    ' for(int i=0;i<3;i++){',
    '  vec2 a=i==0?vec2(-.56,-.05):i==1?vec2(.54,-.06):vec2(-.4,.13);',
    '  vec2 b=i==0?vec2(.3,-.03):i==1?vec2(-.12,-.02):vec2(.36,.03);',
    '  float r=i==2?.05:.065;',
    '  float d=cap(p,a,b,r)+(bark-.5)*.014;',
    '  float in_=1.-smoothstep(0.,.008,d);',
    '  float rim=smoothstep(-.045,0.,d)*smoothstep(-.02,.06,p.y-mix(a.y,b.y,clamp((p.x-a.x)/(b.x-a.x),0.,1.))+.01);',
    '  float crack=smoothstep(.5,.95,fbm(p*vec2(30.,58.)+float(i)*7.))*(.4+.9*n(p*5.+T*.3));',
    '  vec3 log_=vec3(.045,.02,.012)*(.5+bark)+vec3(.75,.24,.05)*rim*(.35+.5*bark)*beat+vec3(1.,.25,.03)*crack*1.5*smoothstep(.62,.1,abs(p.x));',
    '  col=mix(col,log_,in_*(1.-.5*f*smoothstep(-.035,.005,d)));',
    ' }',
    // bed of embers
    ' float bed=smoothstep(.62,.2,abs(p.x))*smoothstep(-.19,-.13,p.y)*smoothstep(-.07,-.12,p.y);',
    ' col+=vec3(.9,.2,.03)*bed*pow(fbm(p*vec2(24.,40.)+vec2(0.,T*.05)),2.)*1.7*beat;',
    // a few sparks
    ' for(int i=0;i<5;i++){float k=float(i),L=fract(T*(.13+.03*k)+k*.37),q=floor(T*(.13+.03*k)+k*.37);',
    '  vec2 e=vec2((h(vec2(k,q))-.5)*.6+sin(L*7.+k)*.06,L*1.15);',
    '  col+=vec3(1.,.45,.12)*smoothstep(.0075,0.,length(p-e))*(1.-L);}',
    ' col+=(h(gl_FragCoord.xy+T)-.5)*.012*step(.004,col.r);',
    ' gl_FragColor=vec4(pow(max(col,0.),vec3(.92)),1.);}'
  ].join('\n');

  function sh(type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  var uR = gl.getUniformLocation(prog, 'R'), uT = gl.getUniformLocation(prog, 'T'), uO = gl.getUniformLocation(prog, 'O');

  // Drawn small and stretched: soft fire hides it, and a TV chip has little power to spare.
  function size() {
    var k = Math.min(1, 720 / Math.max(innerWidth, innerHeight));
    canvas.width = Math.round(innerWidth * k); canvas.height = Math.round(innerHeight * k);
    gl.viewport(0, 0, canvas.width, canvas.height);
    draw();
  }
  function draw() {
    var e = open * open * (3 - 2 * open);
    gl.uniform2f(uR, canvas.width, canvas.height); gl.uniform1f(uT, clock); gl.uniform1f(uO, e);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < 32) return; // about 30 frames a second
    var dt = Math.min(.1, (now - last) / 1000); last = now;
    clock = (clock + dt) % 3600;
    open += Math.max(-dt / 1.6, Math.min(dt / 1.6, target - open));
    draw();
  }
  window.addEventListener('resize', size);
  size();
  if (!still) requestAnimationFrame(frame);
})();
