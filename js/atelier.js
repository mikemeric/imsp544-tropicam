import * as T from '../vendor/three.module.min.js';

// Géométries partagées, une passe par forme et finition.
const steel=0xc2cdd1, ink=0x103748, mint=0x146e62, white=0xf5f6ef, gold=0xff9612, black=0x24353a;
const up=new T.Vector3(0,1,0);
function kit(root) {
  const batches=new Map(), dummy=new T.Object3D();
  function part(shape,color,x,y,z,w,h,d,rotation){
    const type=color===steel?'metal':color==='glass'?'glass':'paint';
    const key=shape+type;
    if(!batches.has(key)) batches.set(key,{shape,type,list:[]});
    dummy.position.set(x,y,z); dummy.scale.set(w,h,d);dummy.quaternion.identity();
    if(rotation) dummy.quaternion.copy(rotation);
    dummy.updateMatrix();
    batches.get(key).list.push([dummy.matrix.clone(),new T.Color(type==='glass'?0xb7e6ff:color)]);
  }
  const box=(...a)=>part('box',...a);
  const drum=(c,x,y,z,r,h)=>part('round',c,x,y,z,r,h,r);
  function bar(c,a,b,r,square=false){
    const v=new T.Vector3(...b).sub(new T.Vector3(...a));
    const m=new T.Vector3(...a).addScaledVector(v,.5),len=v.length();
    part(square?'box':'round',c,m.x,m.y,m.z,r,len,r,new T.Quaternion().setFromUnitVectors(up,v.normalize()));
  }
  function finish(){
    for(const {shape,type,list} of batches.values()){
      const geo=shape==='box'?new T.BoxGeometry():shape==='ball'?new T.SphereGeometry(1,10,7):new T.CylinderGeometry(shape==='neck'?.44:1,shape==='hopper'?.29:1,1,20);
      const mat=new T.MeshStandardMaterial(type==='metal'?{metalness:.86,roughness:.21,envMapIntensity:1.55}:type==='glass'?{transparent:true,opacity:.17,depthWrite:false,roughness:.08,metalness:.55}:{roughness:.41,metalness:.09});
      const mesh=new T.InstancedMesh(geo,mat,list.length);
      list.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      mesh.receiveShadow=true; mesh.castShadow=type!=='glass';root.add(mesh);
    }
  }
  return {box,bar,drum,part,finish};
}
function plate(root,text,x,y,z,w,h,bg,fg){
  const cv=document.createElement('canvas');cv.width=1024;cv.height=Math.round(1024*h/w);
  const ctx=cv.getContext('2d');ctx.fillStyle=bg;ctx.fillRect(0,0,1024,cv.height);
  ctx.fillStyle=fg;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+Math.round(cv.height*.64)+'px Arial';
  ctx.fillText(text,512,cv.height*.54,970);
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const panel=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
  panel.position.set(x,y,z);root.add(panel);
}
export function hall(scene){
  // Reflets de verrières générés localement.
  const cv=document.createElement('canvas');cv.width=512;cv.height=256;
  const ctx=cv.getContext('2d');
  const light=ctx.createLinearGradient(0,0,0,256);
  for(const [p,c] of [[0,'#444a4d'],[.28,'#9bafbb'],[.43,'#545d60'],[.54,'#24373b'],[.57,'#9b9483'],[1,'#494744']])light.addColorStop(p,c);
  ctx.fillStyle=light;ctx.fillRect(0,0,512,256);
  for(let i=0;i<16;i++){
    ctx.fillStyle=i%4===0?'#ffe9b8':'#e0f6ff';
    ctx.fillRect(32*i+2,74,25,42);
    ctx.fillStyle='#fff';ctx.fillRect(32*i,47,24,7);
    ctx.fillRect(32*i+4,91,2,58);
    ctx.fillStyle='#21313a';ctx.fillRect(32*i+1,96,26,2);
  }
  const env=new T.CanvasTexture(cv);env.mapping=T.EquirectangularReflectionMapping;env.colorSpace=T.SRGBColorSpace;
  scene.environment=env;scene.environmentIntensity=.88;
  const back=new T.Group();scene.add(back);
  const {box,bar,drum,part,finish}=kit(back);
  box(0xe4e3d8,0,3,-10,76,6,.25);
  windows(back);
  box(0xe4e3d8,0,14,-10.3,76,8,.2);
  for(let x=-36;x<=36;x+=3){
    box(steel,x,14,-10.15,.04,8,.04);
    bar(mint,[x,10,-9.4],[x+3,12,-9.4],.13,true);
    bar(mint,[x,12,-9.4],[x+3,10,-9.4],.13,true);
  }
  for(const y of [10,12,16])box(mint,0,y,-9.5,76,.22,.33);
  box(mint,0,.4,-9.8,76,.8,.2);
  for(let x=-36;x<=36;x+=2){
    box(0x9eaead,x,3,-9.86,.025,6,.03);
    box(ink,x,8,-9.75,.09,4,.12);
    if(x%6===0){
      box(mint,x,5,-9.5,.32,10,.4);
      bar(mint,[x,6,-9.45],[x,9,-6.45],.22,true);
      box(mint,x,9.2,-7,.22,.28,5);
    }
  }
  for(const y of [6,8.9,10])box(mint,0,y,-9.65,76,.18,.25);
  for(let i=0;i<24;i++)bar(mint,[-36+i*3,9,-9.4],[-33+i*3,10,-9.4],.13,true);
  const lightPanel=new T.MeshBasicMaterial({color:0xfff9dd,toneMapped:false});
  const lightGeo=new T.BoxGeometry(3.66,.08,.28);
  for(let x=-27;x<=27;x+=6){
    const lens=new T.Mesh(lightGeo,lightPanel);lens.position.set(x,7.595,-6.7);back.add(lens);
    box(black,x,7.7,-6.7,3.8,.12,.32);
    for(const dx of [-1,1])bar(black,[x+dx,7.75,-6.7],[x+dx,9.3,-6.7],.025);
  }
  plate(back,'TROPICAM    /    LIGNE 02',-1,4.7,-8.94,12,1.58,'#103e39','#ffffff');
  box(gold,-1,3.85,-8.93,12,.12,.1);
  // Galerie de supervision
  box(0xdce6e6,15,2,-8,14,4,3);
  box(ink,15,4,-8,14.4,.28,3.6);
  box(0x526975,15,5.45,-9.1,14,2.7,.1);
  box('glass',15,5.45,-6.54,14,2.7,.05);
  for(let i=0;i<7;i++){
    const x=9+i*2;
    box(white,x,5,-7.5,2,.095,1.25);
    box(black,x,5.38,-7.35,1.14,.68,.11);
    box(0x228899,x,5.38,-7.28,1.02,.58,.02);
    for(let j=0;j<4;j++)box(0x9be4e9,x-.35+j*.21,5.28+j*.024,-7.25,.1,.18+j*.05,.03);
    box(white,x,6.64,-7.3,1.67,.08,.21);
  }
  for(let x=8;x<=22;x+=2)box(white,x,5.45,-6.45,.09,2.7,.1);
  box(white,15,6.85,-8,14.4,.22,3.6);
  plate(back,'SUPERVISION    /    02',15,3.45,-6.44,6,.75,'#103748','#ffffff');
  for(let x=10;x<=20;x+=5){
    box(ink,x,1.3,-6.44,1.6,2.6,.15);box(0x89babc,x,1.8,-6.34,1.15,.66,.08);
  }
  for(let j=0;j<3;j++){
    const y=2.2+j*.39;
    bar(steel,[-26,y,-5.7],[25,y,-5.7],.115);
    for(let x=-24;x<=24;x+=3)bar(j===1?mint:steel,[x,y,-5.7],[x+.12,y,-5.7],.16);
  }
  for(let x=-24;x<=24;x+=6)box(ink,x,1.6,-5.95,.15,3.2,.18);
  for(const x of [-5,3,11]){
    bar(steel,[x,2.2,-5.7],[x,2.2,-2.5],.1);
    drum(steel,x,1.55,-2.5,.1,1.3);
    drum(0xb63424,x,2.4,-4.5,.23,.06);
  }
  finish();
  const floor=kit(scene); logistics(floor,scene);
  floor.box(0x20726b,0,.015,5.2,54,.024,2.1);
  for(const z of [4.1,6.3])floor.box(white,0,.03,z,54,.02,.1);
  for(let x=-24;x<26;x+=4){
    for(const d of [-1,1])floor.bar(white,[x,.047,5.2+d*.36],[x+.48,.047,5.2],.085,true);
    floor.box(steel,x,.018,7.1,3.98,.02,.34);
    for(let i=0;i<25;i++)floor.box(black,x-1.9+i*.16,.033,7.1,.05,.01,.28);
  }
  for(const x of [-21,-13,-5,11,19]){
    floor.box(black,x,.76,.84,.73,.11,2.91);
    for(const dx of [-.38,.38]){
      floor.box(steel,x+dx,.76,.84,.07,.17,2.91);
      floor.bar(steel,[x+dx,1,-.61],[x+dx,1,2.28],.036);
      floor.box(steel,x+dx,.51,1.74,.07,1,.07);
    }
  }
  for(const z of [2.26,2.94]){
    if(z<2.6){
      for(const [start,end] of [[-22,-21.38],[-20.62,-13.38],[-12.62,-5.38],[-4.62,10.62],[11.38,21]])
        floor.bar(steel,[start,1,z],[end,1,z],.035);
    }else floor.bar(steel,[-22,1,z],[21,1,z],.035);
    floor.box(steel,-.5,.71,z,43,.18,.06);
    for(let x=-22;x<=20;x+=2){
      floor.box(ink,x,.81,z,.09,.46,.08);
      floor.box(steel,x,.35,z,.085,.7,.085);
      floor.drum(black,x,.05,z,.11,.08);
    }
  }
  // Portique de pose des étiquettes et capteur de passage
  for(const z of [2.06,3.14]){
    floor.box(steel,19,1.08,z,.095,2.1,.095);
    floor.box(black,19,.085,z,.25,.17,.25);
    floor.box(ink,19,1.22,z,.23,.55,.18);
    floor.drum(steel,19,1.22,z<2.6?2.36:2.84,.092,.52);
    floor.drum(black,19,1.22,z<2.6?2.36:2.84,.097,.34);
    floor.box(0x169b85,18.42,1.09,z,.17,.14,.23);
    floor.box(steel,18.68,1.01,z,.64,.06,.12);
  }
  floor.box(ink,19,2.09,2.6,.47,.23,1.28);
  floor.box(steel,19,1.89,2.6,.17,.21,.43);
  floor.box(gold,19,2.02,3.25,.48,.055,.025);
  floor.finish();
  return back;
}
export function filler(g){
  const {box,bar,drum,part,finish}=kit(g);
  for(const x of [-2.05,2.05])for(const z of [-1.4,1.4]){
    drum(steel,x,.18,z,.09,.36);drum(black,x,.045,z,.17,.09);
    box(steel,x,1.97,z,.13,3.25,.13);
  }
  box(ink,0,.62,0,4.48,.8,3.18);box(gold,0,1.04,0,4.49,.075,3.2);
  box(steel,0,1.12,0,4.52,.1,3.22);
  box(white,0,3.4,0,4.54,.56,3.24);
  box(steel,0,3.88,0,3.2,.4,1.9);
  for(let i=0;i<24;i++)box(ink,-1.38+i*.12,3.86,.96,.042,.25,.03);
  for(const x of [-2.16,2.16])box('glass',x,2.13,0,.04,1.95,2.96);
  for(const x of [-1.05,1.05]){
    box('glass',x,2.13,1.5,2.09,1.95,.03);
    box(black,x*1.95,2.12,1.51,.075,2,.07);
    box(ink,x*.18,2,1.56,.055,.46,.07);
    for(const y of [1.4,2.85])box(black,x*1.91,y,1.55,.18,.12,.07);
  }
  // Joints, visserie, collecteurs et alimentation du carrousel
  for(const d of [-1,1]){
    box(ink,d*.037,2.14,1.51,.045,1.97,.055);
    box(steel,d*1.04,3.085,1.55,2.08,.055,.07);
    box(steel,d*1.04,1.18,1.55,2.08,.055,.07);
    for(const y of [1.78,2.22])bar(steel,[d*.19,y,1.51],[d*.19,y,1.64],.03);
    bar(steel,[d*.19,1.78,1.64],[d*.19,2.22,1.64],.037);
    for(let i=0;i<3;i++){
      const x=d*(.37+i*.73);
      box(black,x,.62,1.599,.716,.724,.025);
      box(ink,x,.62,1.618,.696,.703,.023);
      box(steel,x,.87,1.647,.21,.036,.05);
      for(const y of [.35,.9])bar(steel,[x-.28,y,1.624],[x-.28,y,1.661],.021);
    }
    for(const y of [1.4,2.85])for(const dy of [-.034,.034])
      bar(steel,[d*2.02,y+dy,1.58],[d*2.02,y+dy,1.61],.018);
    for(let i=0;i<2;i++){
      const z=-.87+i*.57;
      drum(steel,d*1.9,3.97,z,.072,.63);
      bar(steel,[d*1.9,4.27,z],[d*1.14,4.27,z],.072);
      part('ball',steel,d*1.9,4.27,z,.074,.074,.074);
      part('ball',steel,d*1.14,4.27,z,.074,.074,.074);
      drum(steel,d*1.14,4.16,z,.072,.24);
      drum(ink,d*1.9,3.89,z,.108,.056);
    }
  }
  box(black,0,.98,1.67,.76,.62,.06);
  box(steel,0,1.36,1.72,.84,.075,.36);
  for(const d of [-1,1])box(steel,d*.39,1.07,1.72,.055,.61,.32);
  // Liserés des vitrages et ancrages de porte
  for(const x of [-2.13,2.13]){
    box(ink,x,2.12,1.47,.07,2,.07);
    for(const y of [1.53,2.67])bar(steel,[x,y,1.5],[x,y,1.58],.038);
  }
  plate(g,'REM-02     /     DI-SOLUTIONS',0,3.4,1.631,3.9,.45,'#f2f4f3','#103748');
  drum(steel,0,2.1,0,.33,1.85);
  drum(steel,0,2.87,0,1.31,.38);
  drum(white,0,1.27,0,1.35,.13);
  for(const y of [1.19,2.65,3.05])drum(ink,0,y,0,1.32,.035);
  bar(steel,[2,3.6,1],[2.67,3.6,1],.07);drum(steel,2.67,3,1,.07,1.2);
  box(steel,2.67,2.19,1.05,1.05,1.14,.28);
  box(ink,2.67,2.31,1.21,.93,.74,.05);
  plate(g,'REM   /   02',2.67,2.5,1.245,.79,.19,'#153858','#ffffff');
  for(let i=0;i<7;i++)box(0x4fd1ca,2.35+i*.1,2.1+i*.014,1.25,.062,.1+i*.028,.02);
  for(let i=0;i<3;i++)bar([mint,black,0xe73929][i],[2.4+i*.26,1.78,1.15],[2.4+i*.26,1.78,1.35],.078);
  box(0xffcc00,2.04,1.14,1.68,.28,.33,.2);drum(0xef2616,2.04,1.37,1.68,.11,.14);
  drum(ink,1.94,3.95,.86,.036,.65);
  [0x23db69,0xf6ad27,0xe53632,black].forEach((c,i)=>drum(c,1.94,4.22+i*.11,.86,.075,.105));
  finish();
  const rotor=new T.Group();g.add(rotor);g.userData.spin=rotor;
  const r=kit(rotor);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,x=Math.cos(a)*1.06,z=Math.sin(a)*1.06;
    for(const [y,rad,h,c] of [[2.48,.09,.36,steel],[2.29,.115,.07,ink],[2.15,.047,.24,steel],[1.99,.052,.09,white],[1.58,.116,.48,'glass']])r.drum(c,x,y,z,rad,h);
    r.part('neck','glass',x,1.88,z,.116,.12,.116);
    r.drum(steel,x,1.93,z,.065,.028);
    r.drum(white,x,1.35,z,.119,.024);
    r.drum(steel,x,2.54,z,.116,.044);
    r.drum(0x136781,x,2.38,z,.097,.046);
    for(let j=0;j<4;j++)r.drum(steel,x,2.08+j*.042,z,.065,.018);
  }
  r.finish();
  rotor.children.forEach(mesh=>mesh.castShadow=false);
  const liquid=new T.InstancedMesh(new T.CylinderGeometry(.102,.102,1,16),
    new T.MeshStandardMaterial({color:0xff9400,roughness:.24,emissive:0x552000}),16);
  liquid.frustumCulled=false;rotor.add(liquid);
  const matrix=new T.Matrix4();
  g.userData.fill=()=>{
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,phase=(Math.PI*3-a+rotor.rotation.y)%(2*Math.PI);
      const h=.022+.439*T.MathUtils.smoothstep(phase,.32,2.9);
      matrix.makeScale(1,h,1).setPosition(Math.cos(a)*1.06,1.36+h/2,Math.sin(a)*1.06);
      liquid.setMatrixAt(i,matrix);
    }
    liquid.instanceMatrix.needsUpdate=true;
  };
}


// Les dimensions restent dans les volumes de sélection de la V1.
export function machines(scene,positions){
  const k=kit(scene),{box,drum,bar,part}=k;
  const shaft=(c,x,y,z,len,r)=>bar(c,[x-len/2,y,z],[x+len/2,y,z],r);
  function frame(x,w,d,y){
    box(steel,x,y,-2,w,.12,d);
    for(const dx of [-1,1])for(const dz of [-1,1]){
      const a=x+dx*(w/2-.14), b=-2+dz*(d/2-.12);
      box(steel,a,y/2,b,.11,y,.11);drum(black,a,.06,b,.12,.08);
    }
  }
  function motor(x,y,z){
    shaft(mint,x,y,z,1.05,.32);
    for(let i=0;i<9;i++)shaft(ink,x-.39+i*.085,y,z,.035,.35);
    shaft(steel,x+.58,y,z,.18,.39);
    box(mint,x,y+.31,z,.44,.2,.34);
    box(ink,x,y-.34,z,.91,.12,.65);
  }
  for(const [id,x] of Object.entries(positions)){
    if(id==='REM')continue;
    const c=x+2.18;
    box(steel,c,.71,-.6,.105,1.42,.105);box(ink,c,.06,-.6,.56,.12,.48);
    box(white,c,1.58,-.6,.88,.86,.27);box(ink,c,1.66,-.45,.75,.49,.055);
    plate(scene,id+'-02',c,1.68,-.414,.68,.26,'#163749','#ffffff');
    for(let i=0;i<3;i++)bar([mint,black,0xe73929][i],[c-.23+i*.23,1.29,-.46],[c-.23+i*.23,1.29,-.36],.059);
  }
  // Réception, bacs ajourés et trémie
  frame(-21,5.5,3.8,.22);
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    const x=-23+i*1.28,z=-2.84+j*1.66;
    box(mint,x,.32,z,1.18,.18,1.39);
    for(const d of [-1,1]){
      for(let m=0;m<4;m++){
        box(mint,x,.46+m*.14,z+d*.68,1.18,.094,.06);
        box(mint,x+d*.56,.46+m*.14,z,.06,.094,1.4);
      }
      for(const a of [-1,1])box(mint,x+a*.55,.66,z+d*.65,.1,.66,.1);
    }
    for(let n=0;n<16;n++)part('ball',[gold,0xffcb29,0xf0880a][n%3],x-.4+n%4*.27,.84+.076*Math.sin(n*5+j),z-.47+Math.floor(n/4)*.31,.15,.17,.19);
  }
  drum(steel,-19.35,.93,-2,.35,1.5);
  part('hopper',steel,-19.35,2.1,-2,.92,1.12,.92);drum(black,-19.35,2.67,-2,.86,.02);
  // Lavage
  frame(-13,4.96,2.2,.53);
  box(steel,-13,.88,-2,4.87,.69,2.14);
  box(0x56b6bd,-13,1.23,-2,4.62,.06,1.94);
  for(let i=0;i<15;i++){
    const x=-15.1+i*.3;
    bar(steel,[x,1.3,-2.95],[x,1.3,-1.05],.09);
    part('ball',i%3?gold:0xffcb29,x,1.53,-2+.52*Math.sin(i*12.23),.17,.16,.2);
  }
  for(const z of [-3,-1]){
    shaft(steel,-13,2.56,z,4.9,.075);
    for(const x of [-15.33,-13,-10.67])drum(steel,x,1.9,z,.066,1.42);
  }
  for(let i=0;i<5;i++){
    const x=-14.84+i*.92;
    bar(steel,[x,2.56,-3],[x,2.56,-1],.074);
    for(const z of [-2.46,-1.54]){
      drum(ink,x,2.44,z,.096,.18);
      for(const d of [-1,1])bar(0x76daff,[x,2.38,z],[x+d*.16,1.32,z],.013);
    }
  }
  for(const x of [-15.15,-10.9]){
    for(const z of [-3,-1])box(steel,x,1.94,z,.052,1.36,.052);
    box('glass',x,1.94,-2,.068,1.24,2.03);
  }
  for(const z of [-3.04,-.96]){
    box('glass',-13,1.94,z,4.21,1.24,.03);
    for(const y of [1.32,2.56])shaft(steel,-13,y,z,4.31,.044);
  }
  motor(-14.65,.85,-.54);
  // Presse horizontale
  frame(-5,5.34,1.88,.8);motor(-7,1.23,-2);
  shaft(steel,-4.88,1.52,-2,2.84,.68);
  for(let i=0;i<10;i++)shaft(i%3?steel:ink,-6.23+i*.3,1.52,-2,.048,.722);
  for(const y of [1.31,1.73])shaft(steel,-4.88,y,-1.29,3.05,.047);
  part('hopper',steel,-5.76,2.62,-2,.92,1.14,.92);
  drum(black,-5.76,3.2,-2,.86,.025);
  box(ink,-3.18,1.53,-2,.52,1.46,1.54);
  bar(steel,[-3.13,1.32,-1.94],[-2.38,.78,-1.23],.29);
  box(mint,-2.42,.38,-1.35,.89,.73,.85);
  // Pasteurisation
  frame(3,5.3,2.25,.36);
  for(let i=0;i<22;i++)box(i%2?steel:ink,.74+i*.098,1.54,-2,.076,1.85,1.34);
  for(const x of [.65,2.9])box(0x1465a3,x,1.55,-2,.17,2.35,1.63);
  for(const y of [.7,2.35])shaft(steel,1.78,y,-1.25,2.82,.061);
  // Brides, piquages, cadran et vanne du circuit thermique
  for(const y of [.72,2.29]){
    bar(steel,[.65,y,-2],[.65,y,-.68],.105);
    bar(ink,[.65,y,-1.2],[.65,y,-1.1],.186);
    bar(steel,[.65,y,-.68],[1.37,y,-.68],.105);
    part('ball',steel,.65,y,-.68,.105,.105,.105);
  }
  drum(steel,1.37,1.5,-.68,.105,1.6);
  drum(ink,1.37,1.29,-.68,.16,.12);
  bar(steel,[1.37,1.29,-.68],[1.37,1.29,-.36],.05);
  bar(0xc43721,[1.37,1.29,-.43],[1.37,1.29,-.38],.23);
  bar(steel,[1.37,1.94,-.68],[1.37,1.94,-.39],.214);
  bar(white,[1.37,1.94,-.39],[1.37,1.94,-.37],.18);
  bar(black,[1.37,1.94,-.36],[1.48,2.02,-.36],.013);
  drum(steel,4.32,2.03,-2,.93,3.11);
  part('ball',steel,4.32,3.57,-2,.93,.27,.93);
  for(const y of [.62,3.45])drum(ink,4.32,y,-2,.945,.054);
  drum(steel,4.32,3.99,-2,.09,.38);shaft(steel,3.48,4.18,-2,1.86,.084);
  drum(steel,2.63,3.37,-2,.084,1.6);
  drum(ink,4.31,2,-1.04,.063,2.48);drum(gold,4.31,1.61,-.98,.036,1.64);
  // Étiqueteuse à rouleaux
  frame(19,5.22,2.25,.95);box(ink,19,.61,-2,4.9,.62,1.93);
  for(const x of [17.36,20.44]){
    drum(steel,x,1.07,-2,.77,.1);drum(white,x,1.5,-2,.62,.77);
    drum(ink,x,1.95,-2,.14,.22);drum(gold,x,1.54,-2,.63,.24);
  }
  for(const x of [18.12,18.48,19.5,19.86])drum(steel,x,1.57,-1.38,.128,1.11);
  const film=sleeve();
  film.map.wrapS=T.RepeatWrapping;film.map.repeat.x=2;
  const web=new T.Mesh(new T.PlaneGeometry(1.76,.49),film);
  web.position.set(19,1.55,-1.208);scene.add(web);
  box(white,19,1.55,-1.24,1.76,.49,.025);
  for(const x of [17.36,20.44]){
    for(const y of [1.13,1.86])drum(steel,x,y,-2,.656,.033);
    for(let i=0;i<4;i++)drum(black,x,1.4+i*.08,-2,.637,.005);
  }
  for(const x of [18.75,19.25]){
    bar(steel,[x,1.89,-1.11],[x,1.89,2.44],.043);
    bar(steel,[x,2.07,-1.11],[x,2.07,2.44],.043);
  }
  box(white,19,1.971,.66,.48,.024,3.54);
  box(ink,19,2.07,-2,.9,2.16,.85);
  plate(scene,'ETI-02',19,2.68,-1.55,.79,.28,'#103748','#ffffff');
  k.finish();
}
export function resin(scene,material){
  const cv=document.createElement('canvas');cv.width=cv.height=1024;
  const c=cv.getContext('2d');c.scale(.5,.5);c.fillStyle='#a1aca9';c.fillRect(0,0,2048,2048);
  c.fillStyle='#899492';
  for(let i=0;i<2048;i+=128){c.fillRect(i,0,1,2048);c.fillRect(0,i,2048,1)}
  c.translate(1024,1024);c.scale(25.6,25.6);
  for(let i=-36;i<36;i+=6){
    c.fillStyle='rgba(255,227,170,.34)';
    c.beginPath();c.moveTo(i,-10);c.lineTo(i+4,-10);c.lineTo(i+11,8);c.lineTo(i+7,8);c.fill();
  }
  function shade(x,z,w,h){
    c.save();c.translate(x,z);c.scale(w,h);
    const grad=c.createRadialGradient(0,0,.1,0,0,1);
    grad.addColorStop(0,'rgba(9,24,29,.78)');grad.addColorStop(1,'rgba(9,24,29,0)');
    c.fillStyle=grad;c.fillRect(-1,-1,2,2);c.restore();
  }
  for(let x=-21;x<=19;x+=8){shade(x,-2,4.5,2.95);shade(x,-2,3,1.7);if(x<19)shade(x+4,.25,1.9,1.28)}
  for(let x=-25;x<24;x+=6){
    shade(x,-5.95,.58,.47);
    shade(x,-9.5,2.45,1.41);
  }
  for(const x of [-21,20])shade(x,11,6,4);
  for(let x=-22;x<=20;x+=2)shade(x,2.6,2.3,.86);
  const pixels=c.getImageData(0,0,1024,1024);
  let seed=73;
  for(let i=0;i<pixels.data.length;i+=4){
    seed=Math.imul(seed,1664525)+1013904223|0;
    const noise=seed/2147483648*4;
    for(let j=0;j<3;j++)pixels.data[i+j]+=noise;
  }
  c.putImageData(pixels,0,0);
  material.color.set(0xffffff);material.map=new T.CanvasTexture(cv);material.map.colorSpace=T.SRGBColorSpace;
}

// Fond de verrière et charpente en coupe, hors du champ de sélection
function windows(root){
  const cv=document.createElement('canvas');cv.width=2048;cv.height=256;
  const c=cv.getContext('2d'),sky=c.createLinearGradient(0,0,0,256);
  sky.addColorStop(0,'#a2d4eb');sky.addColorStop(.8,'#fff5cd');c.fillStyle=sky;c.fillRect(0,0,2048,256);
  for(let n=0;n<34;n++){
    c.save();c.translate(n*64+32,128+Math.sin(n*332)*68);
    c.scale(.82,.72);
    c.strokeStyle=n%2?'#7b9d76':'#537e68';
    c.lineWidth=7;c.beginPath();c.moveTo(0,0);c.lineTo(13,290);c.stroke();
    for(let i=0;i<12;i++){
      c.save();c.rotate(i*.53);c.scale(1,.68);c.lineWidth=1.6;
      for(let j=1;j<65;j+=2){
        c.beginPath();c.moveTo(j,j*j*.009);c.lineTo(j+11,j*j*.009+Math.sin(j*.047)*18);c.stroke();
      }
      c.restore();
    }
    c.restore();
  }
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
  const win=new T.Mesh(new T.PlaneGeometry(76,4),new T.MeshBasicMaterial({map:tex,toneMapped:false}));
  win.position.set(0,8,-9.845);root.add(win);
}
function logistics(k,root){
  const {box,bar,drum}=k;
  for(let i=0;i<3;i++){
    const x=-27.4+i*1.14;
    box(white,x,1.3,-6.8,1.12,2.6,.88);box(ink,x,.1,-6.8,1.14,.2,.91);
    box(black,x+.37,1.33,-6.31,.048,.34,.07);
    for(let j=0;j<6;j++)box(steel,x,.42+j*.065,-6.345,.65,.028,.045);
    for(let j=0;j<3;j++)bar([mint,gold,0xcc4422][j],[x-.2+j*.2,1.9,-6.4],[x-.2+j*.2,1.9,-6.28],.059);
  }
  plate(root,'LOCAL ÉNERGIE',-26.25,3.17,-6.48,3.6,.62,'#103748','#ffffff');
  for(const x of [-21,20]){
    box(gold,x, .023,11,8,.025,.085);
    for(const z of [8.52,13.55])box(gold,x,.023,z,8,.025,.09);
    for(const dx of [-4,4])box(gold,x+dx,.023,11,.09,.025,5.08);
    for(const dx of [-2.5,0,2.5])for(const z of [9.8,12.25]){
      const a=x+dx;
      for(const u of [-.78,0,.78])box(0x92653b,a+u,.12,z,.24,.23,1.75);
      for(let j=0;j<6;j++)box(0xbe9057,a,.27,z-.75+j*.3,2.05,.08,.23);
      for(let h=0;h<(dx===0?2:3);h++){
        const y=.57+h*.54;
        for(const u of [-.49,.49])for(const v of [-.41,.41]){
          box(x>0?0xc89b65:mint,a+u,y,z+v,.95,.52,.79);
          box(x>0?0xe1bb7e:ink,a+u,y+.22,z+v,.97,.072,.81);
          if(x>0)box(white,a+u,y,z+v+.4,.33,.15,.014);
          else for(let j=0;j<4;j++)box(black,a+u-.3+j*.2,y,z+v+.4,.094,.19,.012);
        }
      }
    }
    for(let j=0;j<5;j++){
      drum(gold,x-4+j*2,.52,8.05,.09,1.04);
      drum(ink,x-4+j*2,.14,8.05,.13,.28);
    }
    for(const y of [.48,.99])bar(gold,[x-4,y,8.05],[x+4,y,8.05],.065);
  }
  // Deux transpalettes rangés
  for(const x of [-15,14]){
    for(const dx of [-.37,.37]){
      box(gold,x+dx,.19,10.8,.29,.2,2.42);
      bar(black,[x+dx-.16,.14,11.67],[x+dx+.16,.14,11.67],.13);
    }
    box(gold,x,.44,9.44,1.14,.65,.49);drum(black,x,.2,9.15,.24,.4);
    bar(ink,[x,.42,9.23],[x,1.74,8.95],.068);
    bar(black,[x-.41,1.74,8.95],[x+.41,1.74,8.95],.096);
  }
}


// Habillage visible après la tête d'étiquetage.
export function carton(color){
  const cv=document.createElement('canvas');cv.width=256;cv.height=192;
  const c=cv.getContext('2d');
  c.fillStyle=color;c.fillRect(0,0,256,192);
  c.strokeStyle='#724523';c.lineWidth=7;c.strokeRect(0,0,256,192);
  c.fillStyle='rgba(255,235,174,.48)';c.fillRect(101,0,54,192);
  c.fillStyle='#fffae5';c.fillRect(17,45,144,93);
  c.fillStyle='#103748';c.font='bold 22px Arial';c.fillText('TROPICAM',28,73);
  for(let i=0;i<31;i++)c.fillRect(28+i*3.8,88,1+i%3,32);
  c.font='bold 40px Arial';c.fillText('↑↑',193,67);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,roughness:.82});
}
export function sleeve(){
  const cv=document.createElement('canvas');cv.width=512;cv.height=128;
  const c=cv.getContext('2d');
  c.fillStyle='#fffbdd';c.fillRect(0,0,512,128);
  c.fillStyle='#0a5847';c.fillRect(0,0,512,39);c.fillRect(0,119,512,9);
  c.fillStyle='#fff';c.font='bold 30px Arial';c.textAlign='center';
  for(const x of [128,384])c.fillText('TROPICAM',x,31);
  for(const x of [128,384]){
    c.fillStyle='#f68c0c';c.beginPath();c.ellipse(x-39,80,30,35,.6,0,Math.PI*2);c.fill();
    c.fillStyle='#19683b';c.beginPath();c.ellipse(x-18,53,21,7,.38,0,Math.PI*2);c.fill();
    c.font='bold 18px Arial';c.fillText('MANGUE',x+38,87);
  }
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,roughness:.36});
}
