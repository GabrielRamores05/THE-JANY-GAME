import Phaser from 'phaser';
import type { Character, Token, World } from '../../shared/schema.ts';
import { furnitureKind } from './furniture.ts';
import { VIEW, type CharacterRef } from './types.ts';

type Point = { x: number; y: number };
type Vertex = [number, number, number];
export type RoomEntry = {
  token: Token; obj: Point; taken: boolean; delivered: boolean;
  zone?: Point; zoneToken?: Token;
};
type Draw = { depth: number; paint: () => void };

const WIDTH = 960, HEIGHT = 540, FOCAL = 495, EYE = 55, HORIZON = 230, NEAR = 3;
const KEY = 'first-person-room';
const roundedRim = Array.from({length:16},(_,i)=>{
  const a=i*Math.PI/8;
  const curve=(v:number)=>Math.sign(v)*Math.abs(v)**.72;
  return [curve(Math.cos(a)),curve(Math.sin(a))];
});

/** A view of the existing Arcade world. Physics, placement, dialogue and progress stay in WorldScene. */
export class FirstPersonRoom {
  yaw = 0;
  private eye: Point = { x: 480, y: 340 };
  private player: Point = { x: 480, y: 340 };
  private readonly chase: boolean;
  private readonly height: number;
  private readonly horizon: number;
  private stride = 0;
  private expressionTime = 0;
  private facing = 0;
  private previousPosition: Point | null = null;
  private sin = 0;
  private cos = 1;
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private draws: Draw[] = [];
  private cast: { at: Point; actor: Character }[] = [];
  private shades = new Map<string, string>();

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, view: World['theme']['view']) {
    this.chase = view === 'third-person-blocks';
    this.height = this.chase ? 128 : EYE;
    this.horizon = this.chase ? 120 : HORIZON;
    this.scene = scene;
    if (scene.textures.exists(KEY)) scene.textures.remove(KEY);
    this.texture = scene.textures.createCanvas(KEY, WIDTH, HEIGHT)!;
    this.ctx = this.texture.context;
    scene.add.image(WIDTH / 2, HEIGHT / 2, KEY).setDepth(8500);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.textures.remove(KEY));
  }

  addActor(at: Point, actor: Character) { this.cast.push({ at, actor }); }

  movement(strafe: number, forward: number, turn: number, dt: number): Point {
    this.yaw += turn * Math.min(dt, 60) * .0027;
    return { x: strafe * Math.cos(this.yaw) + forward * Math.sin(this.yaw),
      y: strafe * Math.sin(this.yaw) - forward * Math.cos(this.yaw) };
  }

  private camera(x: number, y: number, h: number): Vertex {
    const dx = x - this.eye.x, dy = y - this.eye.y;
    return [dx * this.cos + dy * this.sin, h - this.height, dx * this.sin - dy * this.cos];
  }

  private face(points: Vertex[], color: string, sealEdges=false) {
    const clip: Vertex[] = [];
    const vs = points.map(([x,y,h]) => this.camera(x,y,h));
    for (let i=0; i<vs.length; i++) {
      const a=vs[i], b=vs[(i+1)%vs.length];
      if (a[2]>=NEAR) clip.push(a);
      if ((a[2]<NEAR)!==(b[2]<NEAR)) {
        const t=(NEAR-a[2])/(b[2]-a[2]);
        clip.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),NEAR]);
      }
    }
    if (clip.length<3) return;
    const projected=clip.map(([x,y,z])=>[WIDTH/2+FOCAL*x/z,this.horizon-FOCAL*y/z]);
    if (projected.every(p=>p[0]<0)||projected.every(p=>p[0]>WIDTH)) return;
    this.draws.push({depth:clip.reduce((n,p)=>n+p[2],0)/clip.length,paint:()=>{
      const c=this.ctx;c.fillStyle=color;c.beginPath();c.moveTo(projected[0][0],projected[0][1]);
      for(const p of projected.slice(1)) c.lineTo(p[0],p[1]);
      c.closePath();c.fill();
      if(sealEdges){c.lineWidth=.55;c.lineJoin='round';c.strokeStyle=color;c.stroke();}
    }});
  }

  private shade(color:string, factor:number) {
    const key=color+factor;let value=this.shades.get(key);
    if (!value) {
      const n=parseInt(color.slice(1),16);
      value='rgb('+[n>>16,(n>>8)&255,n&255].map(v=>Math.round(v*factor)).join(',')+')';
      this.shades.set(key,value);
    }
    return value;
  }

  private box(x:number,y:number,z:number,w:number,d:number,h:number,col:string) {
    const l=x-w/2,r=x+w/2,a=y-d/2,b=y+d/2,t=z+h;
    if(this.eye.x<l)this.face([[l,a,z],[l,b,z],[l,b,t],[l,a,t]],this.shade(col,.78));
    if(this.eye.x>r)this.face([[r,a,z],[r,b,z],[r,b,t],[r,a,t]],this.shade(col,.92));
    if(this.eye.y<a)this.face([[l,a,z],[r,a,z],[r,a,t],[l,a,t]],this.shade(col,.8));
    if(this.eye.y>b)this.face([[l,b,z],[r,b,z],[r,b,t],[l,b,t]],this.shade(col,.93));
    if(this.height>t)this.face([[l,a,t],[r,a,t],[r,b,t],[l,b,t]],col);
    if(this.height<z)this.face([[l,a,z],[r,a,z],[r,b,z],[l,b,z]],this.shade(col,.73));
  }

  private sign(p:Point,h:number,text:string,size:number,imageKey?:string) {
    const [cx,cy,z]=this.camera(p.x,p.y,h);
    if(z<12)return;
    const x=WIDTH/2+FOCAL*cx/z,y=this.horizon-FOCAL*cy/z,px=Phaser.Math.Clamp(size*FOCAL/z,11,43);
    if(x< -70||x>WIDTH+70||y<0||y>HEIGHT+40)return;
    this.draws.push({depth:z-2,paint:()=>{
      const c=this.ctx; c.textAlign='center';c.textBaseline='middle';
      if(imageKey && this.scene.textures.exists(imageKey)) {
        const im=this.scene.textures.get(imageKey).getSourceImage() as HTMLImageElement;
        c.drawImage(im,x-px/2,y-px/2,px,px);return;
      }
      c.font='700 '+px+'px "Segoe UI", "Segoe UI Emoji", sans-serif';
      c.lineWidth=Math.max(2,px*.16);c.strokeStyle='#392e44';c.strokeText(text,x,y);c.fillStyle='#fff7de';c.fillText(text,x,y);
    }});
  }

  private architecture() {
    const {left,right,top,bottom}=VIEW;
    for(let x=left;x<right;x+=60)for(let y=top;y<bottom;y+=60){
      const ix=(x-left)/60,iy=(y-top)/60,colors=['#f1be85','#efb57c','#ecc194','#f3c999'];
      this.face([[x,y,0],[Math.min(x+59,right),y,0],[Math.min(x+59,right),Math.min(bottom,y+59),0],[x,Math.min(bottom,y+59),0]],colors[(ix+iy*3)%4]);
    }
    // Segmented walls sort correctly against nearby objects, even when looking along them.
    const wall=(x:number,y:number,across:boolean,i:number,w:number)=>{
      // Cut away only the wall between the chase camera and the play area.
      if (this.chase && (across ? (this.eye.y-y)*(this.player.y-y)<0 : (this.eye.x-x)*(this.player.x-x)<0)) return;
      const strip=(h:number,t:number,color:string)=>this.box(x,y,h,across?w:7,across?7:w,t,color);
      strip(0,32,i%2?'#4fb4af':'#60beba');strip(32,4,'#fbdf98');
      strip(36,105,i%2?'#f8c6b1':'#f6c2ab');strip(141,10,'#ad7d91');
      if(i%4===1){strip(58,56,'#9ddaf1');strip(84,3,'#fff0cb');strip(54,4,'#d29964');
        this.box(x,y,58,across?4:9,across?9:4,55,'#f6e7c3');}
      if(i%4===3){strip(87,21,'#ba8b69');strip(90,15,'#a3c684');}
    };
    for(let x=left,i=0;x<right;x+=72,i++){const w=Math.min(72,right-x);wall(x+w/2,top-5,true,i,w);wall(x+w/2,bottom+5,true,i+2,w);}
    for(let y=top,i=0;y<bottom;y+=72,i++){const w=Math.min(72,bottom-y);wall(left-5,y+w/2,false,i,w);wall(right+5,y+w/2,false,i+1,w);}
  }

  /** A seaside play terrace, drawn in the same coordinates as the delivery stations. */
  private cottage(x:number,y:number,wall:string,roof:string) {
    const box=(dx:number,dy:number,z:number,w:number,d:number,h:number,col:string)=>
      this.box(x+dx,y+dy,z,w,d,h,col);
    box(0,0,-28,172,123,28,'#af9474');
    box(0,0,0,150,100,65,wall);
    for(const end of [-1,1]){
      const xx=x+end*75;
      this.face([[xx,y-50,65],[xx,y,97],[xx,y+50,65]],wall);
      this.face([[x-81,y+end*57,64],[x+81,y+end*57,64],[x+81,y,100],[x-81,y,100]],this.shade(roof,end>0?1:.78));
    }
    box(0,0,97,163,6,4,roof);
    box(37,-17,79,10,11,24,'#b4735d');
    for(const dx of [-46,46]){
      box(dx,51,24,27,3,28,'#f9ebcf');box(dx,53,27,21,2,22,'#4f96a5');
      box(dx,55,27,2,1,22,'#fff0cf');
      for(const side of [-1,1])box(dx+side*18,52,23,7,3,30,'#347674');
    }
    box(0,51,0,20,4,42,'#347674');box(6,54,19,2,2,2,'#efc36a');
    box(0,62,0,150,27,4,'#d8ad79');
    for(const dx of [-65,65])box(dx,73,4,4,4,42,'#f8eaca');
    for(let i=0;i<13;i++){
      const xx=x-71+i*11, color=i%2?'#fff1cf':'#dd795e';
      this.face([[xx,y+51,53],[xx+11,y+51,53],[xx+11,y+76,45],[xx,y+76,45]],color);
      this.face([[xx,y+76,45],[xx+11,y+76,45],[xx+11,y+76,41],[xx,y+76,41]],color);
    }
  }

  private terrace(time:number) {
    const {left,right,top,bottom}=VIEW;
    const c=this.ctx;
    const sky=c.createLinearGradient(0,0,0,this.horizon);
    sky.addColorStop(0,'#4aa9f1'); sky.addColorStop(1,'#c5f2f2');
    c.fillStyle=sky;c.fillRect(0,0,WIDTH,this.horizon);
    const sea=c.createLinearGradient(0,this.horizon,0,HEIGHT);
    sea.addColorStop(0,'#49bed3');sea.addColorStop(.30,'#158ebc');sea.addColorStop(1,'#09519a');
    c.fillStyle=sea;c.fillRect(0,this.horizon,WIDTH,HEIGHT-this.horizon);
    // Short reflections shrink towards the horizon and track camera rotation.
    for(let i=0;i<110;i++){
      const row=(i*47%109)/109;
      const yy=this.horizon+4+row*row*(HEIGHT-this.horizon);
      const period=WIDTH+80;
      const drift=this.yaw/(2*Math.PI)*period*6;
      const xx=((i*173-drift+Math.sin(time*.0007+i)*4)%period+period)%period-40;
      c.fillStyle='rgba(220,252,250,'+(.13+row*.15)+')';
      c.fillRect(xx,yy,3+row*27,.6+row*1.4);
    }
    for(let i=0;i<24;i++){
      const angle=i*Math.PI/12;
      const x=480+Math.cos(angle)*(1450+i%3*220),y=330+Math.sin(angle)*(1450+i%3*220);
      if(this.camera(x,y,0)[2]<100)continue;
      if(i%3===0){
        this.box(x,y,146,155,60,16,'#edfaff');this.box(x+18,y,161,76,48,17,'#f8fdff');
      }else{
        this.box(x,y,-34,140+i%4*55,110,35,'#638f94');
        this.box(x,y,0,144+i%4*55,114,8,'#77bd91');
        for(const offset of [-36,26]){
          this.box(x+offset,y,8,12,12,21,'#8f7968');
          this.box(x+offset,y,28,42,40,24,'#478667');
          this.box(x+offset,y,51,27,26,17,'#64a477');
        }
      }
    }
    this.paintQueue();
    this.cottage(390,top-112,'#ffda91','#d45848');
    this.cottage(680,top-155,'#78c8bc','#376889');
    // A harbour beacon gives the player a fixed landmark when turning back.
    const bx=right+190,by=top+52;
    this.box(bx,by,-34,112,94,24,'#828f88');
    this.box(bx,by,-10,106,90,12,'#82a675');
    for(let i=0;i<4;i++)this.box(bx,by,2+i*24,36-i*3,36-i*3,24,i%2?'#d56c59':'#ffedcf');
    this.box(bx,by,98,39,39,4,'#435f6a');
    this.box(bx,by,102,22,22,18,'#ffe394');
    this.box(bx,by,120,33,33,6,'#496376');
    const sx=right+133,sy=bottom+30;
    const bob=Math.sin(time*.0014)*1.5;
    this.box(sx,sy,-31+bob,31,78,9,'#cb7354');
    this.box(sx,sy,-22+bob,34,84,6,'#fff1cf');
    this.box(sx,sy,-16+bob,2,2,63,'#795841');
    this.face([[sx,sy-1,45+bob],[sx,sy-33,-11+bob],[sx,sy-1,-9+bob]],'#f1c36b');
    this.face([[sx,sy+3,37+bob],[sx,sy+32,-11+bob],[sx,sy+3,-9+bob]],'#fff3d4');
    this.paintQueue();
    const tile=50;
    for(let x=left;x<right;x+=tile)for(let y=top;y<bottom;y+=tile){
      const w=Math.min(tile,right-x),d=Math.min(tile,bottom-y);
      const path=Math.abs(y+tile/2-330)<52 || Math.abs(x+tile/2-480)<54;
      const cx=x+w/2,cy=y+d/2;
      if((y===top && this.eye.y<top) || (y+d===bottom && this.eye.y>bottom)){
        const edge=y===top?y:y+d;
        this.face([[x,edge,-18],[x+w,edge,-18],[x+w,edge,0],[x,edge,0]],'#897058');
      }
      if((x===left && this.eye.x<left) || (x+w===right && this.eye.x>right)){
        const edge=x===left?x:x+w;
        this.face([[edge,y,-18],[edge,y+d,-18],[edge,y+d,0],[edge,y,0]],'#725e52');
      }
      this.face([[x,y,0],[x+w,y,0],[x+w,y+d,0],[x,y+d,0]],path?'#bdc9c9':'#58b978');
      if(!path || d<30)continue;
      for(const ox of [-12,12])for(const oy of [-12,12]){
        this.box(cx+ox,cy+oy,0,5,5,1.4,'#ced8de');
      }
    }
    this.paintQueue();
    // Low flower borders sit outside the playable rectangle, keeping every station accessible.
    for(const y of [top-8,bottom+8])for(const x of [left+114,right-125]){
      this.box(x,y,-3,76,15,10,'#ab7856');
      this.box(x,y,7,78,17,3,'#dab084');
      this.box(x,y,10,72,12,6,'#4c9165');
      for(let i=0;i<7;i++){
        const fx=x-30+i*10,fy=y+(i%3-1)*3,h=15+(i%3)*2;
        this.box(fx,fy,15,2,2,h-11,'#56815e');
        this.box(fx,fy,h+3,6,5,4,i%2?'#f5bb56':'#d87669');
      }
    }
    for(const x of [left-27,right+27])for(const y of [top+25, bottom-35]){
      this.box(x,y,-17,36,37,18,'#649a61');
      this.box(x,y,0,9,9,32,'#955f40');
      this.box(x,y,25,38,36,19,'#348e58');
      this.box(x,y,43,30,29,15,'#43a668');
      this.box(x,y,57,20,19,13,'#59b974');
    }
  }

  private shadow(p:Point, radius:number) {
    const rim:Vertex[]=[];
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      rim.push([p.x+3+Math.cos(a)*radius,p.y+3+Math.sin(a)*radius*.66,.3]);
    }
    this.face(rim,'rgba(29,57,69,.24)');
  }

  private furniture(e: RoomEntry, active:boolean) {
    if(!e.zone||!e.zoneToken)return;
    const {x,y}=e.zone,kind=furnitureKind(e.zoneToken.label,e.zoneToken.id);
    const shelf=['bookshelf','toyshelf','shoerack','cupboard'].includes(kind);
    const tub=['bucket','basket','bin','sink'].includes(kind);
    let height=48;
    const box=(dx:number,dy:number,z:number,w:number,d:number,h:number,col:string)=>this.box(x+dx,y+dy,z,w,d,h,col);
    if(shelf){
      height=kind==='shoerack'?34:68;
      for(const dx of [-26,26])box(dx,0,0,5,35,height,'#997459');
      for(const z of [2,height/2,height])box(0,0,z,56,38,4,'#e2ac79');
      for(let i=0;i<5;i++)box(-19+i*9,0,5,7,22,12+(i%3)*3,['#e78a78','#71afa5','#c5a4ca'][i%3]);
    }else if(tub){
      height=kind==='bin'?41:30;const col=kind==='basket'?'#c39564':kind==='bin'?'#76a6ba':'#67bab8';
      box(0,0,0,40,35,height,col);box(0,0,height,44,39,4,'#bddbc9');box(0,0,height+4,33,28,1,'#59898f');
      if(this.chase){
        if(kind==='bucket'||kind==='basket'){
          for(const side of [-1,1])box(side*20,0,height-2,3,4,17,'#526b72');
          box(0,0,height+13,42,4,3,'#d7ab70');
        }else if(kind==='bin'){
          for(const side of [-1,1])box(side*12,18,6,3,2,height-12,'#95b6bf');
          box(0,19,5,13,4,3,'#4a6571');
        }
      }
    }else if(kind==='coatstand'){
      height=86;box(0,0,0,40,34,5,'#a47853');box(0,0,5,6,7,80,'#a47853');box(0,0,70,42,6,5,'#d5ac7a');box(-15,0,39,10,10,31,'#e6858c');
    }else{
      height=kind==='wardrobe'?91:42;box(0,0,0,49,37,height,'#cb966b');
      for(const dx of [-12,12]){box(dx,19,4,22,2,height-9,'#ddb185');box(dx/3,21,height/2,3,3,3,'#f9cd67');}
      box(0,0,height,54,40,4,'#edc08e');
    }
    this.sign({x,y},height+15,(e.delivered?'✓ ':active?'★ ':'')+e.zoneToken.label,8);
  }

  private actor(p:Point,ch:Character) {
    const {x,y}=p,skin=ch.look?.skin??'#d8a37d',hair=ch.look?.hair??'#4b382e',shirt=ch.color??'#8aaea1';
    const box=(dx:number,dy:number,z:number,w:number,d:number,h:number,col:string)=>this.box(x+dx,y+dy,z,w,d,h,col);
    for(const side of [-1,1]){box(side*5,0,0,9,11,25,'#4c5865');box(side*5,1,0,10,14,5,'#735440');}
    box(0,0,25,20,11,24,shirt);for(const side of [-1,1]){box(side*13,0,25,6,8,20,skin);box(side*13,0,40,7,10,9,shirt);}
    box(0,0,49,19,17,18,skin);box(0,0,64,20,18,6,hair);box(0,-7,52,20,5,15,hair);
    const face=this.eye.y>=y?1:-1;
    for(const side of [-1,1])box(side*4,face*9,58,2.8,1,2.8,'#473429');
    if(ch.look?.hairStyle?.startsWith('long'))for(const side of [-1,1])box(side*9,-1,42,4,12,23,hair);
    this.sign(p,79,ch.name,8);
  }

  private map(entries:RoomEntry[],target:Point|undefined) {
    const c=this.ctx, left=23, top=HEIGHT-92, scale=.17;
    const px=(v:number)=>left+(v-VIEW.left)*scale;
    const py=(v:number)=>top+(v-VIEW.top)*scale;
    c.fillStyle='#243943dc';c.fillRect(left-5,top-5,(VIEW.right-VIEW.left)*scale+10,(VIEW.bottom-VIEW.top)*scale+10);
    c.strokeStyle='#c4ccae';c.lineWidth=1;c.strokeRect(left,top,(VIEW.right-VIEW.left)*scale,(VIEW.bottom-VIEW.top)*scale);
    for(const e of entries){
      if(e.zone){c.fillStyle='#a48e81';c.fillRect(px(e.zone.x)-3,py(e.zone.y)-3,6,6);}
      if(!e.taken){c.fillStyle='#a6f1d0';c.fillRect(px(e.obj.x)-2,py(e.obj.y)-2,4,4);}
    }
    if(target){c.strokeStyle='#ffe486';c.lineWidth=2;c.beginPath();c.arc(px(target.x),py(target.y),5,0,Math.PI*2);c.stroke();}
    c.save();c.translate(px(this.player.x),py(this.player.y));c.rotate(this.yaw);c.fillStyle='#fff4bb';
    c.beginPath();c.moveTo(0,-6);c.lineTo(4,4);c.lineTo(0,2);c.lineTo(-4,4);c.closePath();c.fill();c.restore();
  }

  private hand(hero:CharacterRef,carried:RoomEntry|null) {
    const c=this.ctx;
    const patch=(points:number[][],fill:string)=>{
      c.fillStyle=fill;c.beginPath();c.moveTo(points[0][0],points[0][1]);
      for(const p of points.slice(1))c.lineTo(p[0],p[1]);c.closePath();c.fill();
    };
    c.save();c.translate(WIDTH-94,HEIGHT-47);c.rotate(-.32);
    const skin=hero.look?.skin??'#d89d73', shirt=hero.color??'#fff0d2';
    patch([[-25,-30],[10,-43],[42,-28],[7,-15]],this.shade(skin,1));
    patch([[-25,-30],[7,-15],[7,6],[-25,-8]],this.shade(skin,.90));
    patch([[7,-15],[42,-28],[42,-7],[7,6]],this.shade(skin,.77));
    patch([[-25,-8],[7,6],[10,104],[-27,89]],shirt);
    patch([[7,6],[42,-7],[48,89],[10,104]],this.shade(shirt,.80));
    if(carried){
      c.rotate(.32);c.font='45px "Segoe UI Emoji"';c.textAlign='center';c.textBaseline='middle';
      const key='tok-'+carried.token.id;
      if(this.scene.textures.exists(key))c.drawImage(this.scene.textures.get(key).getSourceImage() as HTMLImageElement,-37,-86,55,55);
      else c.fillText(carried.token.icon,-10,-55);
    }
    c.restore();
  }

  /** Build the avatar around one vertical axis so the clothes, face and carried item turn together. */
  private avatar(p: Point, hero: CharacterRef, carried: RoomEntry | null, step: number, facing=this.facing) {
    const sin = Math.sin(facing), cos = Math.cos(facing);
    const local = (side: number, forward: number, h: number): Vertex =>
      [p.x + side*cos + forward*sin, p.y + side*sin - forward*cos, h];
    const dx = this.eye.x-p.x, dy = this.eye.y-p.y;
    const eyeSide = dx*cos + dy*sin, eyeFront = dx*sin - dy*cos;
    const block = (side: number, forward: number, z: number, w: number, d: number, h: number, color: string) => {
      const l=side-w/2, r=side+w/2, back=forward-d/2, front=forward+d/2, top=z+h;
      if (eyeSide<l) this.face([local(l,back,z),local(l,front,z),local(l,front,top),local(l,back,top)],this.shade(color,.82));
      if (eyeSide>r) this.face([local(r,back,z),local(r,front,z),local(r,front,top),local(r,back,top)],this.shade(color,.93));
      if (eyeFront<back) this.face([local(l,back,z),local(r,back,z),local(r,back,top),local(l,back,top)],this.shade(color,.9));
      if (eyeFront>front) this.face([local(l,front,z),local(r,front,z),local(r,front,top),local(l,front,top)],color);
      this.face([local(l,back,top),local(r,back,top),local(r,front,top),local(l,front,top)],color);
    };
    const molded=(z:number,w:number,d:number,h:number,color:string,offset=0,side=0,lean=0,waist=false)=>{
      const rim=roundedRim;
      const ring=(scale:number,height:number)=>rim.map(([x,y])=>local(side+x*w*.5*scale,offset+y*d*.5*scale+lean*(height-z)/h,height));
      const bevel=Math.min(2.8,h*.26);
      const rings=waist?[ring(.85,z),ring(.96,z+2),ring(.83,z+h*.33),ring(1,z+h*.77),ring(.96,z+h-2),ring(.73,z+h)]
        :[ring(.72,z),ring(.95,z+bevel*.52),ring(1,z+bevel),ring(.98,z+h-bevel),ring(.9,z+h-bevel*.4),ring(.73,z+h)];
      for(let layer=0;layer<rings.length-1;layer++)for(let i=0;i<rim.length;i++){
        const j=(i+1)%rim.length;
        const nx=rim[j][1]-rim[i][1],ny=rim[i][0]-rim[j][0];
        if(nx*(eyeSide-side)+ny*(eyeFront-offset)<0 && layer<3)continue;
        const light=.87+.16*(nx*cos+ny*sin)/Math.hypot(nx,ny)+(layer-2)*.026;
        this.face([rings[layer][i],rings[layer][j],rings[layer+1][j],rings[layer+1][i]],this.shade(color,Math.round(light*40)/40),true);
      }
      this.face(rings[rings.length-1],this.shade(color,1.07));
    };
    const skin=hero.look?.skin??'#d8a37d', hair=hero.look?.hair??'#4b382e';
    const shirt=hero.color??'#fff2cf', trim='#396f55';
    const swing=Math.sin(this.stride)*step;
    for (const side of [-1,1]) {
      const foot=side*swing*6, lift=Math.max(0,side*swing)*3;
      molded(13+lift,9.1,10,14,'#425560',foot*.6,side*5,-foot*.6);
      molded(4+lift,8.7,9.4,11,'#3e505b',foot,side*5,-foot*.4);
      molded(lift,10,14,5.8,'#705445',foot+1.5,side*5);
      block(side*5,foot+1.5,lift,9.5,13.3,1.2,'#d9c4a4');
    }
    molded(25,20,12,24,shirt,0,0,0,true);
    block(0,0,47,15,12,2.4,trim);
    block(0,6,42,2,1.1,5,trim);
    for (const side of [-1,1]) {
      const reach=side===1 && carried ? 10 : -side*swing*5;
      molded(40,7.8,10,9,shirt,reach*.22,side*12.3,-reach*.22);
      block(side*12.3,reach*.3,38.5,6.4,9.1,2,trim);
      molded(32,6.7,7.8,8.5,skin,reach*.58,side*12.3,-reach*.28);
      molded(carried&&side===1?30:26,6.8,8.3,8,skin,reach,side*12.3,-reach*.42);
    }
    molded(47,8.6,8.5,5.1,skin);
    // A narrower jaw and temple planes give the face a silhouette in profile.
    const shape=hero.look?.faceShape;
    const jaw=shape?.jawWidth??1;
    const sections=[
      [50.2,3.6*jaw,4.1,1.1],[51.2,5.3*jaw,5.75,.8],[53.2,6.85*jaw,6.8,.5],[55.7,7.7*jaw,7.2,.2],[58.2,8.25,7.5,0],
      [62.6,8.2,7.5,0],[65.6,5.8,5.4,-.25]
    ];
    const outline=[[-.66,1],[.66,1],[1,.48],[1,-.48],[.65,-1],[-.65,-1],[-1,-.48],[-1,.48]];
    const rings=sections.map(([h,w,d,offset])=>outline.map(([sx,sy])=>local(sx*w,offset+sy*d,h)));
    for(let layer=0;layer<rings.length-1;layer++){
      for(let i=0;i<outline.length;i++){
        const j=(i+1)%outline.length;
        const nx=outline[i][1]-outline[j][1],ny=outline[j][0]-outline[i][0];
        if(nx*eyeSide+ny*eyeFront<=0)continue;
        const light=[1,.94,.86,.83,.79,.83,.9,.98][i]-(layer===0?.07:0);
        this.face([rings[layer][i],rings[layer][j],rings[layer+1][j],rings[layer+1][i]],this.shade(skin,light));
      }
    }
    const patch=(points:Vertex[],color:string)=>this.face(points.map(([s,f,h])=>local(s,f,h)),color);
    // Sweep the hair back from an off-centre part. The hairline sits higher over the
    // forehead and drops behind the ear, so the brow stays visible from the side.
    const hairRing=(angle:number,level:number):Vertex=>{
      const sx=Math.sin(angle),sy=Math.cos(angle);
      const widths=[8.35,8.95,7.4,3.6],depths=[7.6,8.1,7,3.6];
      const heights=[60.1+3.6*sy+1.0*sx,64.1+1.2*sy,66.8+.75*sx,68+.55*sx];
      const round=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.70);
      return local(round(sx)*widths[level]+level*.22,round(sy)*depths[level]+.18,heights[level]);
    };
    const crown:Vertex[]=[];
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
      crown.push(hairRing(a,3));
      for(let level=0;level<3;level++){
        const middle=(a+b)/2;
        if(level===0 && Math.sin(middle)*eyeSide+Math.cos(middle)*eyeFront<0)continue;
        const sheen=1+.13*Math.cos(middle+.8)+level*.045+(i%3===1?.07:0);
        this.face([hairRing(a,level),hairRing(b,level),hairRing(b,level+1),hairRing(a,level+1)],this.shade(hair,Math.round(sheen*50)/50));
      }
    }
    this.face(crown,this.shade(hair,1.22));
    if(eyeFront>0){
      for(const side of [-1,1])patch([[0,6.25,47.6],[side*6.5,5.9,49],[side*4,6.24,44.7]],trim);
    }
    const ink=hero.look?.eyes??'#453025';
    const blink=(this.expressionTime+p.x*11)%3900;
    const openness=this.expressionTime>0 && blink<170?Math.max(.13,Math.abs(blink-85)/85):1;
    for(const side of [-1,1]) {
      molded(54.7,2.4,4.1,5.1,skin,.4,side*8);
      if(eyeSide*side>0)patch([[side*9.25,.8,58.4],[side*9.25,1.6,57.8],[side*9.25,.5,56],[side*9.25,-.6,57.3]],this.shade(skin,.8));
      if(hero.look?.earrings)molded(53.6,1.8,1.8,2.3,'#e9bd65',.8,side*8.7);
      if(eyeSide*side>0){
        patch([[side*5.55,7.58,59.5],[side*6.75,6.47,59.65],[side*6.35,6.92,58.81],[side*5.57,7.58,58.72]],'#f6e7d3');
        patch([[side*5.95,7.33,59.55],[side*6.37,6.98,59.55],[side*6.28,7.06,58.89],[side*5.95,7.32,58.94]],ink);
        patch([[side*5.55,7.63,59.63],[side*6.76,6.5,59.82],[side*6.65,6.61,59.49],[side*5.55,7.63,59.39]],hair);
      }
      if(eyeFront<=0)continue;
      const eye=(pts:number[][],depth:number,col:string)=>patch(pts.map(([x,h])=>[side*(3.65+x),depth,59.1+h*openness+x*(shape?.eyeTilt??0)]),col);
      eye([[-2.1,0],[-1,.98],[.6,1.18],[2.18,.48],[1.35,-.45],[-.55,-.78]],7.66,'#fcf1dd');
      eye([[-.82,.73],[.52,.8],[.91,.28],[.65,-.48],[-.53,-.58],[-.92,-.1]],7.73,ink);
      eye([[-.48,.5],[.33,.5],[.33,-.42],[-.48,-.42]],7.8,'#322928');
      eye([[-.55,.61],[-.05,.61],[-.05,.18],[-.55,.18]],7.86,'#fff8dc');
      eye([[-2.1,0],[-1,1.07],[.6,1.29],[2.31,.57],[2.01,.23],[.55,.85],[-.9,.69]],7.92,hair);
      patch([[side*1.5,7.64,61.2],[side*3.8,7.64,62.05],[side*5.65,7.55,61.8],[side*6.2,7.25,61.35],[side*4,7.65,61.5],[side*1.65,7.65,60.65]],hair);
    }
    const nose:Vertex=[0,9.7,56.1];
    patch([[-.5,7.58,59.1],nose,[-1.45,7.58,55.8]],this.shade(skin,.93));
    patch([[.52,7.58,59.1],[1.45,7.58,55.8],nose],this.shade(skin,1.04));
    patch([[-1.45,7.58,55.8],nose,[1.45,7.58,55.8],[0,7.6,55.35]],this.shade(skin,.79));
    if(eyeFront>0){
      const smile=shape?.smile??.12;
      patch([[-2.95,7.39,54+smile],[-1.4,7.42,53.9],[0,7.45,54.04],[1.3,7.42,53.9],[2.95,7.39,54.05+smile],[1.2,7.42,53.28],[-.8,7.42,53.21]],'#a65e59');
      patch([[-1.7,7.29,53.28],[1.75,7.29,53.38],[.72,7.25,52.92],[-.57,7.25,52.94]],'#c98b79');
      if(hero.look?.facialHair)patch([[-3,7.44,54.55],[-.5,7.54,55],[0,7.52,54.7],[.5,7.54,55],[3,7.44,54.55],[2.5,7.46,54.15],[0,7.5,54.3],[-2.6,7.46,54.1]],hair);
      if(hero.look?.glasses){
        for(const side of [-1,1]){
          for(const h of [57.6,61])block(side*3.6,8.1,h,5.9,.55,.5,'#433e40');
          for(const x of [.9,6.3])block(side*x,8.1,58,.5,.55,3,'#433e40');
        }
        block(0,8.1,59.8,1.9,.55,.5,'#433e40');
      }
    }
    if (hero.look?.hairStyle?.startsWith('long')) {
      molded(43,16.4,6.8,19,hair,-6.4);
      const sway=swing*1.6;
      for(const side of [-1,1]){
        molded(39+side,6.9,5,18,this.shadeHex(hair,side<0?1.17:1.06),-8.1+sway,side*4.3,-sway);
      }
      molded(44,5,4.1,16,this.shadeHex(hair,1.27),-9.4,0);
      // Taper a lock along the shoulder. Its tips trail the walking motion.
      const lock=[[64,-6.3,2.2,1.3],[61,-7.8,1.7,1.55],[57,-8.5,.2,1.45],
        [53,-8,-1.2,1.5],[49,-7.5,.1,1.7],[46,-7.1,2.5,1.55],
        [43,-7.3,4.1+sway*.25,1.25],[40,-6,5.4+sway*.5,.75],[38,-5.2,5.7+sway*.6,.12]];
      for(let i=1;i<lock.length;i++){
        const [az,ax,ay,aw]=lock[i-1],[bz,bx,by,bw]=lock[i];
        patch([[ax-aw,ay,az],[ax,ay+1,az],[bx,by+1,bz],[bx-bw,by,bz]],this.shade(hair,1.25));
        patch([[ax,ay+1,az],[ax+aw,ay,az],[bx+bw,by,bz],[bx,by+1,bz]],hair);
      }
    }
    if (hero.look?.hairClip) {
      patch([[-8.6,-2,61],[-8.65,-2.3,61.6],[-7.4,-6.7,63.9],[-7.5,-6.9,63.25]],'#f4c06c');
      molded(60.3,1.5,1.6,1.8,'#ffead4',-2.1,-8.7);
    }
    if (carried) {
      const [x,y]=local(15,13,0);
      this.sign({x,y},41,carried.token.icon,13,'tok-'+carried.token.id);
    }
  }

  private paintQueue() {
    this.draws.sort((a,b)=>b.depth-a.depth);
    for (const item of this.draws) item.paint();
    this.draws.length = 0;
  }

  private shadeHex(color: string, factor: number) {
    const n = parseInt(color.slice(1), 16);
    return '#'+[n>>16,(n>>8)&255,n&255].map(v=>Math.min(255,Math.round(v*factor)).toString(16).padStart(2,'0')).join('');
  }

  draw(eye:Point,entries:RoomEntry[],carried:RoomEntry|null,time:number,still:boolean,hero:CharacterRef, walking:boolean) {
    this.expressionTime=still?0:time;
    this.player=eye;
    this.sin=Math.sin(this.yaw);this.cos=Math.cos(this.yaw);
    this.eye=this.chase ? {x:eye.x-this.sin*218,y:eye.y+this.cos*218} : eye;
    const dx=eye.x-(this.previousPosition?.x??eye.x), dy=eye.y-(this.previousPosition?.y??eye.y);
    const travel=walking?Math.hypot(dx,dy):0;
    if (!this.previousPosition) this.facing=this.yaw;
    if (travel>.01) {
      this.stride+=travel*.13;
      const target=Math.atan2(dx,-dy);
      const turn=Math.atan2(Math.sin(target-this.facing),Math.cos(target-this.facing));
      this.facing+=turn*Math.min(1,travel*.19);
    }
    this.previousPosition={x:eye.x,y:eye.y};
    const c=this.ctx;c.fillStyle='#b5e6ee';c.fillRect(0,0,WIDTH,this.horizon);c.fillStyle='#bd946e';c.fillRect(0,this.horizon,WIDTH,HEIGHT-this.horizon);
    this.draws.length=0;
    if(this.chase){
      this.terrace(still?0:time);
      this.shadow(eye,17);
      for(const {at} of this.cast)this.shadow(at,16);
      for(const entry of entries)if(entry.zone)this.shadow(entry.zone,26);
    }else this.architecture();
    // The camera cuts away near walls. Paint the room shell first so large floor tiles
    // cannot hide a foot or a carried item when their centre depths cross.
    this.paintQueue();
    for(const {at,actor} of this.cast){
      if(this.chase && actor.species==='human'){
        this.avatar(at,actor,null,0,Math.atan2(480-at.x,at.y-330));
        this.sign(at,79,actor.name,8);
      }else this.actor(at,actor);
    }
    for(const e of entries){
      this.furniture(e,e===carried);
      if(!e.taken){
        const z=12+(still?0:Math.sin(time*.003+e.obj.x)*2);
        this.box(e.obj.x,e.obj.y,0,23,23,4,'#9bd3be');
        this.sign(e.obj,z+6,e.token.icon,19,'tok-'+e.token.id);
      }
    }
    if (this.chase) this.avatar(eye,hero,carried,still || travel<.01 ? 0 : 1);
    this.paintQueue();
    const target=carried?.zone??entries.filter(e=>!e.taken).sort((a,b)=>Math.hypot(a.obj.x-eye.x,a.obj.y-eye.y)-Math.hypot(b.obj.x-eye.x,b.obj.y-eye.y))[0]?.obj;
    if (!this.chase) this.hand(hero,carried);
    this.map(entries,target);
    let cue='All items delivered';
    if(target){
      const dx=target.x-eye.x, dy=target.y-eye.y;
      const side=dx*this.cos+dy*this.sin, ahead=dx*this.sin-dy*this.cos;
      const direction=ahead<0?'Turn around':Math.abs(side)<ahead*.20?'Ahead':side<0?'← Left':'Right →';
      cue=carried?carried.token.label+' → '+carried.zoneToken?.label+'   ·   '+direction:'Nearest item   ·   '+direction;
    }
    c.font='bold 15px Segoe UI';c.textAlign='center';c.textBaseline='middle';
    const w=c.measureText(cue).width+30;c.fillStyle='#303243ed';c.fillRect((WIDTH-w)/2,HEIGHT-45,w,27);c.fillStyle='#fff2cb';c.fillText(cue,WIDTH/2,HEIGHT-31);
    this.texture.refresh();
  }
}
