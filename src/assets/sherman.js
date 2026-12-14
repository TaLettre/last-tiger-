import * as T from 'three'
import { TAU } from '../core/math.js'
import { sides,half,pipe,handle,hinge,grille,crossPanel,casting,can,bedroll,spareShoe } from './vehicle-parts.js'

export function shermanHull(h,m,easy){
  const a=m.olive
  h.plate(a,0,.908,.047,2.116,.959,4.881)
  // One continuous sloped deck, vertical flanks, then a rounded lower nose.
  crossPanel(h,a,[[1.102,-2.511],[1.936,-1.685],[1.936,2.27],[1.787,2.424],[1.102,2.48]],2.624,0,0,0,.024)
  crossPanel(h,a,[[.428,-2.136],[.467,-2.454],[.545,-2.608],[.665,-2.71],[.828,-2.748],
    [1.03,-2.702],[1.143,-2.59],[1.186,-2.361],[1.102,-1.996],[.554,-1.997]],2.085,0,0,0,.049)
  h.box(m.steel,0,1.204,-2.474,2.154,.065,.099,.704)
  h.box(a,0,1.231,-2.478,2.17,.048,.118,.72)
  for(let i=-8;i<=8;i++)h.cyl(a,i*.123,1.23,-2.541,.021,.061,'z',6)
  h.plane(m.star,0,1.608,-2.066,.624,.624,-.779,Math.PI)
  h.ball(m.steel,.653,1.559,-2.067,.186,.151,.155)
  h.ball(a,.653,1.571,-2.131,.172,.163,.118)
  h.cyl(m.soot,.653,1.554,-2.339,.036,.294,'z')
  h.box(a,-.537,1.733,-1.943,.286,.093,.182,.716)
  for (const s of sides){
    const x=s*1.064
    const w=easy?.493:.373
    h.box(a,s*1.253,1.144,.022,w,.066,4.938)
    h.box(a,s*1.26,1.089,-2.636,w,.062,.438,-.301)
    h.box(a,s*1.261,1.006,-2.866,w,.067,.152,-.694)
    h.box(a,s*(1.253+w/2),1.134,0,.034,.082,4.973)
    for(let j=0;j<8;j++){
      const z=-2.273+j*.64
      h.box(a,s*1.353,1.193,z,.13,.029,.072,0,0,-s*.412)
      h.cyl(m.steel,s*1.409,1.208,z,.016,.021,'y',6)
    }
    // Cast lifting loops and lamp guards.
    handle(h,a,s*.863,1.944,-1.631,.194,.126,'x',.032)
    h.cyl(a,x,1.488,-2.261,.106,.212,'z',18)
    h.cyl(m.steel,x,1.488,-2.371,.093,.031,'z',20)
    h.cyl(m.glass,x,1.488,-2.391,.084,.022,'z',20)
    h.ring(a,x,1.488,-2.402,.089,.012,'z')
    h.box(a,x,1.37,-2.299,.063,.137,.109)
    pipe(h,a,[[x-.149,1.294,-2.359],[x-.137,1.612,-2.401],
      [x,1.66,-2.398],[x+.131,1.612,-2.401],[x+.146,1.286,-2.359]],.017,12)
    for (const sign of sides){
      pipe(h,a,[[x+.124*sign,1.588,-2.401],[x+.141*sign,1.564,-2.223],[x+.144*sign,1.464,-2.091]],.013,5)
    }
    h.box(a,s*.852,.709,-2.715,.089,.355,.144)
    h.ring(m.tracks,s*.852,.599,-2.812,.116,.031,'z')
    h.cyl(m.silver,s*.852,.692,-2.779,.034,.184,'x',8)
    h.cyl(m.steel,s*.647,1.969,-1.349,.369,.068,'y',22)
    h.cyl(a,s*.647,2.006,-1.349,.349,.069,'y',26)
    h.plate(a,s*.647,2.085,-1.421,.288,.123,.168)
    h.box(m.glass,s*.647,2.087,-1.512,.212,.057,.025)
    hinge(h,m,a,s*.643,2.045,-1.065,.238)
    handle(h,a,s*.837,2.032,-1.357,.152,.072,'z',.016)
    h.plane(m.star,s*1.319,1.568,-.328,.491,.483,0,s*half)
    // Separate oil-stained tool racks and tied-down stowage on each side.
    for(const z of [-1.532,-.892,.153,.899,1.718]){
      h.box(a,s*1.329,1.838,z,.066,.081,.074)
      h.cyl(m.steel,s*1.367,1.838,z,.022,.031,'x',6)
    }
    if(easy){
      h.plate(a,s*1.341,1.52,-1.191,.059,.529,.764)
      h.plate(a,s*1.341,1.52,.677,.059,.529,.912)
      for(const z of [-1.191,.677]){
        for(const q of sides)h.cyl(m.steel,s*1.386,1.366,z+q*.289,.023,.053,'x',6)
      }
    }else{
      h.cyl(m.wood,s*1.351,1.405,-1.423,.04,1.195,'z',9,0xd5c1a2)
      h.box(m.steel,s*1.359,1.421,-1.053,.069,.163,.351)
      for(const z of [-1.826,-1.292]) h.box(a,s*1.372,1.415,z,.083,.157,.072)
    }
    if(s<0)bedroll(h,m,-1.408,1.58,1.606,easy?.853:1.198,.15,true,0x988c70)
    else for(let j=0;j<4;j++)spareShoe(h,m,1.36,1.531,1.293+j*.199,half,.193,.451)
    pipe(h,m.tracks,[[s*1.327,1.852,-1.611],[s*1.351,1.761,-1.216],[s*1.349,1.815,-.261],
      [s*1.349,1.775,.762],[s*1.352,1.849,2.043]],.022,20)
    h.box(a,s*1.218,1.076,2.519,w,.251,.047,.113)
    hinge(h,m,a,s*1.206,1.209,2.453,.369)
    handle(h,a,s*1.069,1.957,2.069,.197,.124,'z',.025)
    grille(h,m,a,s*.617,1.955,1.36,1.071,.608,9)
    h.box(m.steel,s*.909,1.723,2.466,.211,.106,.054)
    h.box(m.glass,s*.911,1.716,2.511,.131,.069,.035)
    h.ring(m.tracks,s*.736,.682,2.575,.113,.033,'z')
    h.cyl(a,s*.736,.772,2.486,.052,.229,'z',10)
  }
  // Rear luggage platform, spare wheel, tins, retaining rails and canvas.
  h.plate(a,0,.923,2.474,1.89,.574,.137)
  for(let i=0;i<6;i++)h.box(m.tracks,0,.833+i*.066,2.557,1.061,.034,.062,-.32)
  h.plate(a,.016,1.347,2.592,2.105,.085,.408)
  h.cyl(m.rubber,-.576,1.675,2.567,.32,.178,'z',26)
  h.cyl(a,-.576,1.675,2.656,.282,.051,'z',26)
  h.cyl(m.steel,-.576,1.675,2.694,.193,.032,'z',20)
  h.cyl(a,-.576,1.675,2.732,.113,.104,'z',14)
  for(let i=0;i<6;i++){
    const q=i*TAU/6
    h.cyl(m.silver,-.576+.149*Math.cos(q),1.675+.149*Math.sin(q),2.716,.019,.025,'z',6)
  }
  for(let j=0;j<3;j++)can(h,m,a,.141+j*.321,1.602,2.583)
  h.box(m.olive,.466,1.576,2.71,1.122,.067,.051)
  for(const v of [-.057,.987])h.box(m.olive,v,1.498,2.721,.041,.339,.037)
  h.plate(m.wood,-.592,2.159,1.996,.933,.403,.537)
  for(const sign of sides){
    h.box(m.tracks,-.592+sign*.254,2.156,1.996,.049,.437,.563)
    h.box(m.wood,-.592,2.149+sign*.151,2.266,.955,.052,.048,0,0,0,0xb99876)
  }
  bedroll(h,m,.498,2.143,2.002,.969,.193,false,easy?0xafa68b:0xceb887)
}

function turretStar(t,m,s,easy) {
  // Conform the painted stencil to the actual rounded side contour.
  const g=new T.PlaneGeometry(.537,.537,12,12)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)+.038,z=-s*p.getX(i)+.028
    const r=(easy?1.161:1.092)-.095*(y+.09)-.056*Math.max(0,y-.1)
    const x=r*Math.pow(1-Math.pow(Math.abs((z-.142)/1.218),2.35),1/2.35)
    p.setXYZ(i,s*(x+.018),y,z)
  }
  g.computeVertexNormals()
  t.add(g,m.star,0,0,0,1,1,1)
}

export function shermanTurret(t,m,easy){
  const a=m.olive, dw=easy?.067:0, back=easy?.187:0
  t.cyl(m.tracks,0,-.414,0,1.083,.128,'y',32)
  t.cyl(a,0,-.371,0,1.121,.081,'y',36)
  casting(t,a,[
    [-.424,.936,.947,0,.95],[-.364,1.069+dw,1.044,.039,.92],
    [-.222,1.09+dw,1.135+back/2,.102+back/2,.87],
    [-.071,1.092+dw,1.214+back/2,.142+back/2,.84],
    [.196,1.065+dw,1.205+back/2,.146+back/2,.84],
    [.319,1.042+dw,1.163+back/2,.167+back/2,.861],
    [.441,.99+dw,1.067+back/2,.164+back/2,.91],
    [.542,.904+dw,.977+back/2,.163+back/2,.933],
    [.593,.777+dw,.878+back/2,.144+back/2,.961],
    [.608,.588,.756,.149,.976],[.608,0,0,.149,1]
  ],48)
  for(const s of sides){
    turretStar(t,m,s,easy)
    handle(t,a,s*.774,.398,-.558,.195,.191,'x',.029)
    pipe(t,a,[[s*.951,.144,.583],[s*1.148,.173,.626],[s*1.075,.179,.923],
      [s*.868,.153,1.163+back],[s*.644,.136,1.165+back]],.021)
    t.cyl(a,s*.956,.078,-.413,.117,.165,'x',16)
    t.cyl(m.steel,s*1.046,.078,-.413,.061,.071,'x',8)
    t.cyl(a,s*.657,.476,.756,.109,.189,'y',14)
    t.cyl(a,s*.657,.577,.756,.116,.031,'y',12)
  }
  t.cyl(m.steel,.414,.608,-.087,.358,.058,'y',30)
  t.cyl(a,.414,.651,-.087,.332,.061,'y',30)
  hinge(t,m,a,.415,.686,.18,.217)
  handle(t,a,.414,.677,-.153,.174,.069)
  t.cyl(a,.01,.631,.658,.139,.079,'y',20)
  t.cyl(m.steel,.01,.683,.658,.11,.052,'y',18)
  t.cyl(a,.01,.721,.658,.148,.032,'y',18)
  t.plate(a,-.323,.61,-.46,.277,.106,.17)
  t.box(m.glass,-.323,.628,-.556,.205,.049,.019)
  t.cyl(m.steel,.716,1.389,.813,.012,1.804,'y',7,0x998877,.259)
  for(let i=0;i<5;i++)t.cyl(a,.716,.57+i*.023,.813,.064-i*.006,.018,'y',10)
  if(easy) {
    t.plate(a,0,.093,1.417,1.556,.543,.418)
    t.box(m.steel,0,.291,1.632,1.499,.025,.013)
    for(const s of sides){
      t.box(m.tracks,s*.543,.096,1.639,.054,.491,.034)
      t.box(m.silver,s*.543,.216,1.67,.074,.067,.024,0,0,0,0xa39577)
    }
    bedroll(t,m,0,.513,1.381,1.374,.148,false,0xd5c49e)
  } else {
    t.plate(a,0,.046,1.254,1.051,.435,.361)
    t.box(m.steel,0,.149,1.433,.974,.022,.033)
    for(const s of sides)t.box(m.steel,s*.369,.039,1.445,.047,.395,.03)
  }
}
