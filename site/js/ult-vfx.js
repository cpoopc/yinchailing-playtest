// Canvas-only combat effects. Coordinates are in the caller's world space.
const kinds = new Set([
  'ult_mask', 'ult_stele', 'ult_ribbon', 'ult_paper_burst', 'ult_judge_brush',
  'ult_bagua_array', 'ult_ghost_gate', 'ult_ninetails',
  'front_axe_cleave', 'front_quake_slam', 'stone_rebound_ring',
  'taunt_mark', 'ground_pulse', 'guard_pulse', 'kb_dust', 'stele_shadow',
  'hit_spark', 'dmg_text',
]);
const TAU = Math.PI * 2;

export function drawUltVfx(ctx, effect, t = 0) {
  if (!kinds.has(effect.kind)) return false;
  const p = Math.max(0, Math.min(1, 1 - (effect.life ?? effect.maxLife ?? 1) / (effect.maxLife || 1)));
  const fade = Math.min(1, (1 - p) * 4);
  const grow = Math.min(1, p * 5);
  const x = effect.x ?? 0, y = effect.y ?? 0;
  ctx.save();
  ctx.translate(x, y);
  if (effect.scale && effect.scale !== 1) ctx.scale(effect.scale, effect.scale);
  ctx.globalAlpha *= fade;
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const line = (color, width, points) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.stroke();
  };
  const ellipse = (x0, y0, rx, ry, color) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x0, y0, rx, ry, 0, 0, TAU); ctx.fill();
  };
  switch (effect.kind) {
    case 'ult_mask': {
      // 精修木雕赤金傩面虚影：怒眉、赤漆裂纹、獠牙、双角，定格后迅速淡出不挡预警
      const maskAlpha = p < 0.2 ? p / 0.2 : p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.45);
      ctx.globalAlpha *= maskAlpha;
      ctx.translate(0, -40 - Math.min(1, p * 3.5) * 32);
      // 外圈旋转金刺符环
      ctx.save();
      ctx.rotate(p * 0.65);
      ctx.strokeStyle = '#e7c56d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 62, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10;
        line('#f5d57a', 2.5, [Math.cos(a) * 62, Math.sin(a) * 62, Math.cos(a) * 73, Math.sin(a) * 73]);
      }
      ctx.restore();
      // 双角
      ctx.fillStyle = '#c88c3a';
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-22, -38); ctx.quadraticCurveTo(-40, -64, -26, -72); ctx.quadraticCurveTo(-18, -54, -12, -44); ctx.closePath();
      ctx.moveTo(22, -38); ctx.quadraticCurveTo(40, -64, 26, -72); ctx.quadraticCurveTo(18, -54, 12, -44); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 赤褐木雕面具主体（棱角分明，非平涂圆脸）
      ctx.fillStyle = '#6e231c';
      ctx.strokeStyle = '#e8bd63';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -46);
      ctx.lineTo(34, -30);
      ctx.lineTo(38, 6);
      ctx.lineTo(22, 42);
      ctx.lineTo(0, 50);
      ctx.lineTo(-22, 42);
      ctx.lineTo(-38, 6);
      ctx.lineTo(-34, -30);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      // 朱漆裂纹与额间金纹
      line('#ff5947', 2, [-20, -30, -10, -18, -16, -6]);
      line('#ff5947', 2, [22, -26, 14, -14, 20, 4]);
      line('#f6d47a', 3, [-12, -33, 0, -24, 12, -33]);
      // 木雕怒目眉峰与青金鬼眼
      line('#f6d47a', 5, [-30, -18, -12, -10, -4, -14]);
      line('#f6d47a', 5, [30, -18, 12, -10, 4, -14]);
      ellipse(-16, -6, 9, 4.5, '#190c0c');
      ellipse(16, -6, 9, 4.5, '#190c0c');
      ellipse(-16, -6, 4.2, 2.5, '#6df7c7');
      ellipse(16, -6, 4.2, 2.5, '#6df7c7');
      // 阔鼻与露齿獠牙
      line('#d49e48', 3, [0, -8, -7, 10, 7, 10, 0, -8]);
      ctx.fillStyle = '#1b0a0a';
      ctx.beginPath();
      ctx.moveTo(-20, 22); ctx.quadraticCurveTo(0, 16, 20, 22); ctx.quadraticCurveTo(0, 38, -20, 22); ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.moveTo(-14, 21); ctx.lineTo(-10, 31); ctx.lineTo(-6, 22);
      ctx.moveTo(14, 21); ctx.lineTo(10, 31); ctx.lineTo(6, 22);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'ult_stele': {
      const drop = Math.max(0, 1 - p * 5) * 200;
      ctx.fillStyle = '#77766c'; ctx.strokeStyle = '#d3c5a0'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-42,-drop-110); ctx.quadraticCurveTo(0,-drop-145,42,-drop-110); ctx.lineTo(42,-drop); ctx.lineTo(-42,-drop); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3b3030'; ctx.font = 'bold 20px serif'; ctx.textAlign = 'center';
      [...'泰山石敢当'].forEach((c,i) => ctx.fillText(c,0,-drop-94+i*20));
      if (p > .18) { for (let i=0;i<10;i++) { const a=i*TAU/10; line('#d5bc8e',2,[0,0,Math.cos(a)*45,Math.sin(a)*18,Math.cos(a)*90,Math.sin(a)*35]); } ctx.strokeStyle='#cbbda1'; ctx.lineWidth=5; ctx.beginPath(); ctx.ellipse(0,0,95*grow,30*grow,0,0,TAU); ctx.stroke(); }
      break;
    }
    case 'ult_ribbon': {
      ctx.strokeStyle='#bdfaff'; ctx.lineWidth=24*grow; ctx.beginPath(); ctx.moveTo(0,20); ctx.bezierCurveTo(-38,-70,35,-180,0,-300); ctx.stroke();
      ctx.strokeStyle='#fff'; ctx.lineWidth=5; ctx.stroke();
      for(let i=0;i<9;i++){ctx.strokeStyle='#7fc8d2';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(Math.sin(i)*12,-i*32,9,5,Math.PI/3,0,TAU);ctx.stroke();} break;
    }
    case 'ult_paper_burst': {
      for(let i=0;i<24;i++){const a=i*2.4+p*3, r=15+p*(45+i*3); ctx.save();ctx.translate(Math.cos(a)*r,Math.sin(a)*r*.7);ctx.rotate(a+p*4);ctx.fillStyle=i%3?'#e9d9aa':'#74f1b5';ctx.fillRect(-6,-8,12,16);if(i%3){ctx.fillStyle='#5c5145';ctx.fillRect(-2,-2,4,4);}ctx.restore();} break;
    }
    case 'ult_judge_brush': {
      ctx.rotate(-.3); ctx.strokeStyle='#12131b';ctx.lineWidth=28;ctx.beginPath();ctx.arc(0,0,75,-2.9,-.1+grow*1.6);ctx.stroke();ctx.strokeStyle='#d53735';ctx.lineWidth=6;ctx.stroke();
      for(let i=0;i<12;i++){const a=i*2.4;ellipse(Math.cos(a)*(55+i*5),Math.sin(a)*(25+i*3),3+i%4,4+i%3,'#15151a');}
      ctx.rotate(.3);ctx.strokeStyle='#ed443d';ctx.lineWidth=5;ctx.strokeRect(-30,-30,60,60);ctx.fillStyle='#f04a40';ctx.font='bold 48px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('死',0,2); break;
    }
    case 'ult_bagua_array': {
      ctx.scale(grow,grow*.55);ctx.rotate(p);ctx.strokeStyle='#f5cb68';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,100,0,TAU);ctx.arc(0,0,70,0,TAU);ctx.stroke();
      for(let i=0;i<8;i++){ctx.save();ctx.rotate(i*TAU/8);for(let j=0;j<3;j++){const yy=76+j*7;if((i>>j)&1){line('#ffe195',3,[-10,yy,-2,yy]);line('#ffe195',3,[2,yy,10,yy]);}else line('#ffe195',3,[-10,yy,10,yy]);}ctx.restore();}ctx.scale(1,1/.55);for(let i=0;i<5;i++){let px=(i-2)*38;line('#ffe8a2',4,[px,0,px+8,-45,px-3,-70,px+4,-105]);}break;
    }
    case 'ult_ghost_gate': {
      ctx.scale(grow,grow);ctx.strokeStyle='#5c9ce0';ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(-100,30);ctx.lineTo(-100,-50);ctx.quadraticCurveTo(0,-150,100,-50);ctx.lineTo(100,30);ctx.stroke();ctx.strokeStyle='#b9eaff';ctx.lineWidth=3;ctx.stroke();
      for(let j=-2;j<=2;j++){let px=j*45;line('#78bfee',4,[px,35,px-5,-5,px+5,-30,px,-65]);for(let i=0;i<3;i++){ctx.beginPath();ctx.ellipse(px,-i*20,8,4,Math.PI/3,0,TAU);ctx.stroke();}}break;
    }
    case 'ult_ninetails': {
      for(let i=0;i<9;i++){const a=-Math.PI+(i+.5)*Math.PI/9;ctx.save();ctx.rotate(a);ctx.fillStyle=i%2?'#ff83a8':'#ffc56f';ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(45,-20,130*grow,0);ctx.quadraticCurveTo(55,25,0,0);ctx.fill();ctx.restore();}for(let i=0;i<5;i++){const a=i*1.2+p*4;ellipse(Math.cos(a)*(100+p*50),Math.sin(a)*65-30,5,5,'#ffe8ad');}break;
    }
    case 'front_axe_cleave': {
      // 傩面武士近战鬼斧横扫：大幅青金双层弯月劈斩 + 外缘符芒
      const rad = effect.radius || 52;
      const sweep = -Math.PI * 0.92 + p * Math.PI * 0.55;
      ctx.rotate(effect.angle ? effect.angle + Math.PI / 2 : 0);
      ctx.strokeStyle = 'rgba(77, 226, 168, 0.32)';
      ctx.lineWidth = 18 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(0, 6, rad * (0.85 + p * 0.2), sweep - 0.55, sweep + 0.65);
      ctx.stroke();
      ctx.strokeStyle = effect.color || '#69f5c2';
      ctx.lineWidth = 6.5 * (1 - p * 0.35);
      ctx.beginPath();
      ctx.arc(0, 6, rad * (0.9 + p * 0.18), sweep - 0.5, sweep + 0.65);
      ctx.stroke();
      ctx.strokeStyle = '#fff3b8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 6, rad * (0.96 + p * 0.16), sweep - 0.32, sweep + 0.68);
      ctx.stroke();
      if (effect.wide) {
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.7;
          const r1 = rad * 0.75;
          const r2 = rad * (1.05 + p * 0.35);
          line('#a6ffdf', 2, [Math.cos(a) * r1, Math.sin(a) * r1, Math.cos(a) * r2, Math.sin(a) * r2]);
        }
      }
      break;
    }
    case 'front_quake_slam': {
      // 石敢当普攻：朝前方推出的扇形石浪与龟裂（与圆形反震明显区分）
      const rad = effect.radius || 60;
      const curR = rad * (0.35 + grow * 0.78);
      ctx.fillStyle = `rgba(212, 169, 78, ${0.24 * (1 - p)})`;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.arc(0, 12, curR, -Math.PI * 0.88, -Math.PI * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = effect.color || '#f2c96b';
      ctx.lineWidth = 4.5 * (1 - p * 0.45);
      ctx.beginPath();
      ctx.arc(0, 12, curR, -Math.PI * 0.88, -Math.PI * 0.12);
      ctx.stroke();
      const cracks = effect.heavy ? 7 : 5;
      for (let i = 0; i < cracks; i++) {
        const a = -Math.PI * 0.84 + (i / (cracks - 1)) * (Math.PI * 0.68);
        const rMid = curR * 0.55;
        const rEnd = curR * 1.06;
        line('#ffe4a0', 2.2, [
          0, 10,
          Math.cos(a + 0.08) * rMid, 10 + Math.sin(a + 0.08) * rMid,
          Math.cos(a) * rEnd, 10 + Math.sin(a) * rEnd,
        ]);
      }
      // 前向飞溅碎石块
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * 0.86 + (i + 0.5) * (Math.PI * 0.72 / 6);
        const rx = Math.cos(a) * curR * (0.68 + p * 0.42);
        const ry = 10 + Math.sin(a) * curR * 0.75 - Math.sin(p * Math.PI) * 16;
        ctx.fillStyle = i % 2 ? '#d6c192' : '#8d8068';
        ctx.fillRect(rx - 3, ry - 3, 6, 5);
      }
      break;
    }
    case 'stone_rebound_ring': {
      // 石敢当 T1B 磐石反震：从六角石壁向外弹出的短促锐利金石环
      const rad = (effect.radius || 86) * (0.35 + grow * 0.72);
      ctx.strokeStyle = '#ffe294';
      ctx.lineWidth = 5 * (1 - p * 0.6);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6 - Math.PI / 6;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad * 0.65;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(212, 169, 78, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.78, 0, TAU);
      ctx.stroke();
      break;
    }
    case 'taunt_mark': {
      // 被嘲讽/破甲目标头顶的简短醒目符印
      const pop = 1 + 0.3 * Math.exp(-p * 8);
      ctx.translate(0, -6 - p * 8);
      ctx.scale(pop, pop);
      ctx.fillStyle = 'rgba(14, 24, 20, 0.85)';
      ctx.strokeStyle = effect.color || '#69f5c2';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-14, -9, 28, 17, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = effect.color || '#69f5c2';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(effect.text || '傩', 0, 0);
      break;
    }
    case 'ground_pulse': {
      // 傩面 T3 请神金身：贴地低亮青金节拍波（不与头顶/护盾糊在一起）
      const rad = (effect.maxR || 94) * (0.28 + p * 0.75);
      ctx.scale(1, 0.45);
      ctx.strokeStyle = effect.color || 'rgba(110, 245, 198, 0.52)';
      ctx.lineWidth = 2.6 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, TAU);
      ctx.stroke();
      break;
    }
    case 'guard_pulse': {
      // 石敢当护佑生效：沿连线送一道亮金脉冲，并在被保护后排脚下闪六角石盾纹
      const tx = (effect.tx ?? 0) - x;
      const ty = (effect.ty ?? 0) - y;
      const px = tx * Math.min(1, p * 2.2);
      const py = ty * Math.min(1, p * 2.2);
      ctx.strokeStyle = `rgba(255, 224, 128, ${0.85 * (1 - p)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ellipse(px, py, 5.5, 5.5, '#fff3b8');
      // 受保护后排脚下六角盾纹闪光
      ctx.save();
      ctx.translate(tx, ty);
      ctx.scale(1, 0.55);
      ctx.strokeStyle = '#ffd966';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        const hx = Math.cos(a) * (24 + p * 10);
        const hy = Math.sin(a) * (24 + p * 10);
        if (i === 0) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'kb_dust': {
      // 击退脚底拖尘轨迹，放大击退距离可读性
      const dy = (effect.toY ?? y - 24) - y;
      for (let i = 0; i < 4; i++) {
        const f = i / 3;
        const r = (5 - i * 0.7) * (1 + p * 0.6);
        ellipse((i % 2 === 0 ? -4 : 4) * (1 - f * 0.4), dy * f, r, r * 0.6, `rgba(225, 206, 165, ${0.55 * (1 - p)})`);
      }
      break;
    }
    case 'stele_shadow': {
      // 石敢当 T3 第二碑独立预落黑影（收缩聚焦预告砸落点）
      const shrink = 1.35 - p * 0.45;
      ctx.scale(shrink, shrink * 0.48);
      ctx.fillStyle = `rgba(10, 8, 6, ${0.22 + p * 0.45})`;
      ctx.strokeStyle = `rgba(245, 201, 98, ${0.4 + p * 0.5})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, TAU);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'hit_spark': {
      const size=effect.impact==='kill'?1.5:effect.impact==='crit'?1.25:1;ctx.rotate(effect.angle || 0);ctx.scale(size,size);
      line('#fff2c6',5,[-25,10,25,-10]);line('#ef654c',2,[-35,16,32,-13]);for(let i=0;i<9;i++){const a=i*TAU/9;line(i%2?'#f8ca67':'#b73c42',2,[Math.cos(a)*9,Math.sin(a)*9,Math.cos(a)*(20+p*20),Math.sin(a)*(20+p*20)]);}if(effect.impact==='crit'){line('#fff',3,[-30,0,30,0]);line('#fff',3,[0,-30,0,30]);}break;
    }
    case 'dmg_text': {
      const scale=(effect.isCrit?1.35:1)*(1+0.45*Math.exp(-p*7)*Math.sin(p*18));ctx.translate(0,-50*(1-(1-p)*(1-p)));ctx.scale(scale,scale);ctx.font='bold 25px sans-serif';ctx.textAlign='center';ctx.lineWidth=4;ctx.strokeStyle='#1b1420';ctx.fillStyle=effect.isCrit?'#ffd365':effect.trueDmg?'#ff698b':'#fff';const text=String(effect.text ?? effect.damage ?? effect.value ?? '0');ctx.strokeText(text,0,0);ctx.fillText(text,0,0);break;
    }
  }
  ctx.restore();
  return true;
}

const presets = [
  ['U01','傩面武士 · 请神上身','ult_mask'], ['U02','石敢当 · 泰山压顶','ult_stele'],
  ['U03','孟婆 · 忘川沸腾',null], ['U04','白无常 · 索命无常','ult_ribbon'],
  ['U05','纸扎法师 · 纸人抬轿','ult_paper_burst'], ['U06','判官 · 一笔勾销','ult_judge_brush'],
  ['U07','钟馗 · 天师降魔阵','ult_bagua_array'], ['U08','黑无常 · 阴差借道','ult_ghost_gate'],
  ['U09','火狐仙 · 九尾焚天','ult_ninetails'],
];
export const ULT_VFX_PRESETS = presets.map(([heroId,name,kind]) => ({
  id: heroId, heroId, name, spawn(engine) {
    if (kind) engine.effects.push({kind,x:300,y:kind==='ult_ribbon'?370:260,life:1.8,maxLife:1.8});
    else { engine.zones.push({x:300,y:240,radius:85,life:3,maxLife:3,kind:'fire'}); engine.effects.push({kind:'seal',x:300,y:240,text:'忘',color:'#ffb067',life:1.2,maxLife:1.2}); }
  },
}));
for (const [impact,name] of [['hit','普攻'],['crit','暴击'],['kill','斩杀']]) {
  ULT_VFX_PRESETS.push({id:`hit_${impact}`,heroId:null,name:`打击感 · ${name}`,spawn(engine){engine.effects.push({kind:'hit_spark',x:300,y:220,angle:-.4,impact,life:.55,maxLife:.55},{kind:'dmg_text',x:300,y:200,text:impact==='crit'?'1288':'486',isCrit:impact==='crit',trueDmg:impact==='kill',life:1,maxLife:1});}});
}
