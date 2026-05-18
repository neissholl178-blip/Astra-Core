import { useEffect, useRef } from "react";

export function DeepSpaceBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: -1000, y: -1000 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;
    let W = window.innerWidth;
    let H = window.innerHeight;
    let time = 0;

    const resize = () => { W = window.innerWidth; H = window.innerHeight; canvas.width = W; canvas.height = H; };
    const onMouse = (e: MouseEvent) => { mouseRef.current = { x: e.clientX, y: e.clientY }; };
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", onMouse);
    resize();

    // Generate noise texture once
    const noiseCanvas = document.createElement("canvas");
    noiseCanvas.width = 256; noiseCanvas.height = 256;
    const nCtx = noiseCanvas.getContext("2d")!;
    const noiseData = nCtx.createImageData(256, 256);
    for (let i = 0; i < noiseData.data.length; i += 4) {
      const v = Math.random() * 255;
      noiseData.data[i] = v; noiseData.data[i+1] = v; noiseData.data[i+2] = v; noiseData.data[i+3] = 12;
    }
    nCtx.putImageData(noiseData, 0, 0);

    // Stars with 3 depth layers
    const stars: { x: number; y: number; r: number; a: number; da: number; ma: number; layer: number; hue: number }[] = [];
    for (let i = 0; i < 500; i++) {
      const layer = i < 300 ? 0 : i < 420 ? 1 : 2;
      stars.push({
        x: Math.random() * W, y: Math.random() * H,
        r: layer === 0 ? Math.random() * 0.7 : layer === 1 ? Math.random() * 1.1 + 0.3 : Math.random() * 1.6 + 0.6,
        a: Math.random(), da: (Math.random() * 0.008 + 0.003) * (Math.random() > 0.5 ? 1 : -1),
        ma: Math.random() * 0.7 + 0.2, layer,
        hue: Math.random() > 0.85 ? (Math.random() > 0.5 ? 30 : 220) : 220, // occasional warm stars
      });
    }

    // Shooting stars
    interface Shoot { x: number; y: number; len: number; speed: number; opacity: number; active: boolean; angle: number; }
    const shoots: Shoot[] = [];
    const newShoot = (): Shoot => ({
      x: Math.random() * W * 1.2, y: Math.random() * -100 - 50,
      len: Math.random() * 140 + 60, speed: Math.random() * 2.5 + 1.5,
      opacity: 1, active: true,
      angle: (Math.random() * 15 + 35) * Math.PI / 180,
    });
    shoots.push(newShoot());

    const render = () => {
      time += 0.003;
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;

      // Base gradient
      const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W);
      g.addColorStop(0, "#0a0e24"); g.addColorStop(1, "#040408");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

      // Nebula clouds
      const drawNebula = (cx: number, cy: number, rx: number, ry: number, r: number, g: number, b: number, a: number) => {
        ctx.save(); ctx.globalAlpha = a;
        const ng = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
        ng.addColorStop(0, `rgba(${r},${g},${b},1)`); ng.addColorStop(0.6, `rgba(${r},${g},${b},0.3)`); ng.addColorStop(1, "transparent");
        ctx.fillStyle = ng; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      };
      const drift = Math.sin(time) * 30;
      drawNebula(W * 0.2 + drift, H * 0.45, 400, 250, 20, 18, 60, 0.18);
      drawNebula(W * 0.78 - drift * 0.7, H * 0.25, 320, 200, 35, 15, 55, 0.14);
      drawNebula(W * 0.5 + drift * 0.5, H * 0.75, 450, 280, 12, 20, 45, 0.1);

      // Cursor glow
      if (mx > 0 && my > 0) {
        ctx.save(); ctx.globalAlpha = 0.06;
        const cg = ctx.createRadialGradient(mx, my, 0, mx, my, 250);
        cg.addColorStop(0, "rgba(180,200,255,1)"); cg.addColorStop(1, "transparent");
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(mx, my, 250, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }

      // Stars with parallax
      stars.forEach(s => {
        s.a += s.da;
        if (s.a <= 0) { s.a = 0; s.da *= -1; }
        else if (s.a >= s.ma) { s.a = s.ma; s.da *= -1; }

        const px = s.layer === 2 ? Math.sin(time * 0.5) * 2.5 : s.layer === 1 ? Math.sin(time * 0.3) * 1 : 0;
        const py = s.layer === 2 ? Math.cos(time * 0.4) * 2 : s.layer === 1 ? Math.cos(time * 0.2) * 0.5 : 0;
        const sx = s.x + px;
        const sy = s.y + py;

        // Near bright stars get halo
        if (s.layer === 2 && s.a > 0.5) {
          ctx.save(); ctx.globalAlpha = s.a * 0.08;
          const hg = ctx.createRadialGradient(sx, sy, 0, sx, sy, s.r * 8);
          hg.addColorStop(0, `hsla(${s.hue},60%,85%,1)`); hg.addColorStop(1, "transparent");
          ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(sx, sy, s.r * 8, 0, Math.PI * 2); ctx.fill(); ctx.restore();

          // Cross diffraction spikes for brightest
          if (s.a > 0.7 && s.r > 1.5) {
            ctx.save(); ctx.globalAlpha = s.a * 0.15;
            ctx.strokeStyle = `hsla(${s.hue},50%,90%,1)`; ctx.lineWidth = 0.5;
            const spikeLen = s.r * 12;
            ctx.beginPath(); ctx.moveTo(sx - spikeLen, sy); ctx.lineTo(sx + spikeLen, sy); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(sx, sy - spikeLen); ctx.lineTo(sx, sy + spikeLen); ctx.stroke();
            ctx.restore();
          }
        }

        ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${s.hue},${s.layer === 2 ? 40 : 30}%,${s.layer === 2 ? 90 : 85}%,${s.a})`;
        ctx.fill();
      });

      // Shooting stars
      shoots.forEach((s, i) => {
        if (!s.active) return;
        s.x += s.speed * Math.cos(s.angle); s.y += s.speed * Math.sin(s.angle); s.opacity -= 0.004;
        if (s.opacity <= 0 || s.y > H || s.x > W + 200) {
          s.active = false;
          setTimeout(() => { shoots[i] = newShoot(); }, Math.random() * 6000 + 3000);
          return;
        }
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
        const lg = ctx.createLinearGradient(0, 0, -s.len, 0);
        lg.addColorStop(0, `rgba(220,230,255,${s.opacity})`); lg.addColorStop(0.3, `rgba(180,200,255,${s.opacity * 0.5})`);
        lg.addColorStop(1, "rgba(255,255,255,0)");
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s.len, 0); ctx.lineWidth = 1.2; ctx.strokeStyle = lg; ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255,255,255,${s.opacity})`; ctx.fill();
        ctx.restore();
      });

      // Noise overlay
      ctx.save(); ctx.globalAlpha = 0.035;
      for (let x = 0; x < W; x += 256) {
        for (let y = 0; y < H; y += 256) {
          ctx.drawImage(noiseCanvas, x, y);
        }
      }
      ctx.restore();

      animId = requestAnimationFrame(render);
    };
    render();
    return () => { window.removeEventListener("resize", resize); window.removeEventListener("mousemove", onMouse); cancelAnimationFrame(animId); };
  }, []);

  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-[-1]" />;
}
