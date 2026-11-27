// Lit cockpit instruments: a 2D canvas of glowing dials — altimeter,
// airspeed, compass, fuel and an artificial horizon — drawn fresh every
// frame and shown in cockpit view. The glow is real shadowBlur, so the
// panel reads as lit, not drawn.
export class Instruments {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  resize(w, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = w;
    this.h = h;
  }

  draw(state, headingDeg) {
    const ctx = this.ctx;
    if (!ctx || !this.w) return;
    const W = this.w, H = this.h;
    ctx.clearRect(0, 0, W, H);

    // Panel backing: dark glass with a warm top glow.
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(10,18,28,0.55)');
    g.addColorStop(1, 'rgba(8,14,22,0.94)');
    ctx.fillStyle = g;
    roundRect(ctx, 0, 0, W, H, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(140,220,255,0.35)';
    ctx.lineWidth = 1.5;
    roundRect(ctx, 0.75, 0.75, W - 1.5, H - 1.5, 14);
    ctx.stroke();

    const cy = H / 2;
    const r = Math.min(H * 0.36, W * 0.11);
    const gap = W / 5;
    this.dial(gap * 1, cy, r, state.speed, 0, 80, 'AIRSPEED', 'kt', '#5fd4ff');
    this.dial(gap * 2, cy, r, state.y, 0, 300, 'ALTITUDE', 'm', '#7dffb0');
    this.horizon(gap * 3, cy, r, state.pitch, state.bank);
    this.dial(gap * 4, cy, r, state.fuel, 0, 100, 'FUEL', '%', state.fuel < 20 ? '#ff5a3c' : '#ffd166');
    this.compass(gap * 4.62, cy, r * 0.92, headingDeg);
  }

  dial(x, y, r, value, min, max, label, unit, color) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    // Face.
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0a141d';
    ctx.fill();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // Ticks.
    ctx.strokeStyle = 'rgba(220,240,255,0.85)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
      const inner = r * (i % 5 === 0 ? 0.78 : 0.86);
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94);
      ctx.stroke();
    }
    // Needle.
    const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
    const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    // Digital readout.
    ctx.fillStyle = '#eaf7ff';
    ctx.font = `bold ${Math.max(13, r * 0.32)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.round(value)), 0, r * 0.42);
    ctx.fillStyle = 'rgba(190,225,245,0.8)';
    ctx.font = `${Math.max(9, r * 0.16)}px system-ui, sans-serif`;
    ctx.fillText(label, 0, -r * 0.62);
    ctx.fillText(unit, 0, r * 0.66);
    ctx.restore();
  }

  horizon(x, y, r, pitch, bank) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(-bank);
    const off = Math.max(-r, Math.min(r, pitch * r * 1.4));
    // Sky and sea.
    ctx.fillStyle = '#2f8fd0';
    ctx.fillRect(-r, -r, r * 2, r + off);
    ctx.fillStyle = '#0a7fa8';
    ctx.fillRect(-r, off, r * 2, r - off + 2);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(-r, off - 1, r * 2, 2);
    ctx.restore();
    // Fixed wings marker.
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.55, 0);
    ctx.lineTo(-r * 0.2, 0);
    ctx.moveTo(r * 0.2, 0);
    ctx.lineTo(r * 0.55, 0);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#5fd4ff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#5fd4ff';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(190,225,245,0.9)';
    ctx.font = `${Math.max(9, r * 0.16)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('ATTITUDE', 0, -r * 0.62);
    ctx.restore();
  }

  compass(x, y, r, headingDeg) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0a141d';
    ctx.fill();
    ctx.strokeStyle = '#5fd4ff';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#5fd4ff';
    ctx.shadowBlur = 12;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.rotate((-headingDeg * Math.PI) / 180);
    const marks = [['N', 0], ['E', 90], ['S', 180], ['W', 270]];
    ctx.fillStyle = '#eaf7ff';
    ctx.font = `bold ${Math.max(11, r * 0.24)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [label, deg] of marks) {
      const a = (deg * Math.PI) / 180 - Math.PI / 2;
      ctx.fillText(label, Math.cos(a) * r * 0.68, Math.sin(a) * r * 0.68);
    }
    for (let d = 0; d < 360; d += 30) {
      const a = (d * Math.PI) / 180 - Math.PI / 2;
      ctx.strokeStyle = 'rgba(220,240,255,0.7)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.88);
      ctx.lineTo(Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96);
      ctx.stroke();
    }
    ctx.restore();
    // Fixed lubber line at the top.
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#ffb020';
    ctx.shadowColor = '#ffb020';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.98);
    ctx.lineTo(-6, -r * 0.78);
    ctx.lineTo(6, -r * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
