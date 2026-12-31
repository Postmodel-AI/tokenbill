const movieType = 'video/mp4;codecs=avc1.420028';
$('movie').hidden =
  !globalThis.MediaRecorder?.isTypeSupported(movieType) ||
  !HTMLCanvasElement.prototype.captureStream ||
  !hasTitle;
$('movie').onclick = async () => {
  if (exporting || roastMode()) return;
  exporting = true;
  const button = $('movie'),
    version = revision;
  let stream, rec;
  try {
    button.disabled = true;
    button.textContent = 'Preparing video…';
    const reel = slides.slice();
    const frames = await Promise.all(reel.map(slideCanvas));
    // Hide only the parts that will be drawn separately. PDF and PNG stay static.
    const plates = await Promise.all(
      reel.map(async (slide, i) => {
        const svg = slide.svg
          .replaceAll('data-motion=', 'opacity="0" data-motion=')
          .replace('<g id="printed-total">', '<g opacity="0">');
        if (svg === slide.svg) return frames[i];
        const image = await slideCanvas({ svg });
        const plate = document.createElement('canvas');
        plate.width = 1080;
        plate.height = 1350;
        plate.getContext('2d').drawImage(image, 0, 0, 1080, 1350);
        image.width = 0;
        return plate;
      }),
    );
    const stamps = reel.map((s) => s.svg.split('data-motion="stamp"').length - 1);
    const mark = new Image();
    mark.src = ASSETS['tokenbill-mark.svg'];
    await mark.decode();
    const backs = frames.map((f) => {
      const b = document.createElement('canvas');
      b.width = 270;
      b.height = 480;
      const ctx = b.getContext('2d');
      ctx.filter = 'blur(12px)';
      ctx.drawImage(f, -90, -30, 450, 550);
      ctx.fillStyle = 'rgba(10,22,17,.62)';
      ctx.fillRect(0, 0, 270, 480);
      return b;
    });
    const duration = reel.map(
      (s) =>
        ({
          bill: 3500,
          comparison: 3600,
          menu: 3200,
          activity: 3600,
          peak: 3100,
          relationship: 3500,
          certificate: 4100,
          'get-yours': 2300,
        })[s.id],
    );
    const total = duration.reduce((a, b) => a + b, 0);
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1920;
    const g = c.getContext('2d'),
      chunks = [];
    stream = c.captureStream(30);
    rec = new MediaRecorder(stream, { mimeType: movieType, videoBitsPerSecond: 8000000 });
    rec.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise((resolve) => {
      rec.onstop = resolve;
      rec.onerror = () => resolve();
    });
    rec.start();
    const start = performance.now();
    const clamp = (x) => Math.max(0, Math.min(1, x));
    const ease = (x) => x * x * (3 - 2 * x);
    function paint(i, p) {
      const id = reel[i].id;
      g.drawImage(backs[i], 0, 0, 1080, 1920);
      g.save();
      g.translate(540, 950);
      const zoom = 0.94 + 0.055 * ease(p);
      g.scale(zoom, zoom);
      g.rotate((i % 2 ? 1 : -1) * 0.025 * (1 - p));
      if (id === 'bill') {
        const feed = ease(clamp(p / 0.3));
        const metal = g.createLinearGradient(0, -744, 0, -650);
        metal.addColorStop(0, '#f3efe3');
        metal.addColorStop(0.6, '#aea99c');
        metal.addColorStop(1, '#655f53');
        g.fillStyle = metal;
        g.beginPath();
        g.roundRect(-460, -750, 920, 112, 30);
        g.fill();
        g.fillStyle = '#101812';
        g.fillRect(-417, -688, 834, 30);
        g.fillStyle = '#ff965c';
        g.beginPath();
        g.arc(386, -718, 8, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.rect(-540, -674, 1080, 1350);
        g.clip();
        g.translate(0, -1350 * (1 - feed));
        // Follow the physical receipt edge in the 1080 x 1350 crop.
        g.beginPath();
        g.moveTo(-351, -605);
        g.lineTo(-331, -616);
        g.lineTo(272, -645);
        g.lineTo(342, 631);
        g.lineTo(-293, 650);
        g.closePath();
        g.clip();
      }
      g.shadowColor = '#080c09aa';
      g.shadowBlur = 44;
      g.shadowOffsetY = 25;
      g.drawImage(plates[i], -540, -675, 1080, 1350);
      g.shadowColor = 'transparent';
      // Match SVG artwork coordinates in the 4:5 export.
      g.save();
      g.translate(-540, -675);
      g.scale(1080 / 1122, 1350 / 1402);
      function reveal(x, y, w, h, scale = 1) {
        g.save();
        g.translate(x + w / 2, y + h / 2);
        g.scale(scale, scale);
        g.drawImage(
          frames[i],
          (x * 2160) / 1122,
          (y * 2700) / 1402,
          (w * 2160) / 1122,
          (h * 2700) / 1402,
          -w / 2,
          -h / 2,
          w,
          h,
        );
        g.restore();
      }
      if (id === 'bill') {
        const ink = ease(clamp((p - 0.3) / 0.09));
        if (ink > 0) reveal(250, 545, 640 * ink, 292);
      } else if (id === 'menu') {
        const arc = ease(clamp((p - 0.12) / 0.32)) * Math.PI * 2;
        g.translate(340, 750);
        g.rotate((-8 * Math.PI) / 180);
        g.lineCap = 'round';
        g.lineWidth = 5;
        g.strokeStyle = '#ae4520';
        g.beginPath();
        g.ellipse(0, 0, 155, 94, 0, -1.3, arc - 1.3);
        g.stroke();
      } else if (id === 'peak') {
        const hit = clamp((p - 0.18) / 0.12);
        if (hit > 0) {
          g.globalAlpha *= Math.min(1, hit * 3);
          reveal(264, 878, 594, 128, 1 + 0.32 * (1 - hit) ** 3 - 0.06 * Math.sin(Math.PI * hit));
        }
      } else if (id === 'relationship') {
        for (let k = 0; k < stamps[i]; k++) {
          const hit = clamp((p - 0.05 - k * 0.05) / 0.12);
          if (!hit) break;
          g.save();
          g.translate(313 + (k % 5) * 124, 765 + Math.floor(k / 5) * 135);
          const size = 1 + 0.8 * (1 - hit) ** 3 - 0.14 * Math.sin(Math.PI * hit);
          g.scale(size, size);
          g.globalAlpha *= Math.min(1, hit * 2);
          g.drawImage(mark, -36, -18, 72, 36);
          g.restore();
        }
      } else if (id === 'certificate') {
        const width = 810 * ease(clamp((p - 0.18) / 0.22));
        if (width > 0) reveal(156, 730, width, 112);
      }
      g.restore();
      if (id === 'certificate') {
        const x = -900 + 2200 * p;
        const shine = g.createLinearGradient(x - 200, 0, x + 200, -120);
        for (const [offset, color] of [
          [0, '#ffffff00'],
          [0.5, '#ffffff38'],
          [1, '#ffffff00'],
        ])
          shine.addColorStop(offset, color);
        g.fillStyle = shine;
        g.fillRect(-370, -550, 740, 1010);
      }
      g.restore();
      g.fillStyle = '#fffaf1';
      g.font = '500 47px Host';
      g.textAlign = 'center';
      const title = {
        bill: 'What if I paid API rates?',
        comparison: 'My subscription vs. API pricing',
        menu: 'Where it went',
        activity: 'Time together',
        peak: 'One very expensive day',
        relationship: 'Relationship status',
        certificate: 'My official roast',
        'get-yours': 'Your turn.',
      };
      g.fillText(title[id], 540, 185, 940);
      for (let k = 0; k < frames.length; k++) {
        g.fillStyle = '#ffffff55';
        const w = 830 / frames.length,
          x = 125 + k * w;
        g.fillRect(x, 1734, w - 10, 6);
        g.fillStyle = '#fffaf1';
        g.fillRect(x, 1734, (w - 10) * (k < i ? 1 : k === i ? p : 0), 6);
      }
    }
    while (performance.now() - start < total) {
      if (document.hidden || revision !== version || rec.state === 'inactive')
        throw Error('Keep this tab visible and unchanged during recording.');
      const elapsed = performance.now() - start;
      let t = elapsed,
        i = 0;
      while (i < duration.length - 1 && t >= duration[i]) t -= duration[i++];
      const p = clamp(t / duration[i]),
        a = ease(clamp((t - duration[i] + 470) / 470));
      if (a > 0 && i < frames.length - 1) {
        g.save();
        if (reel[i + 1].id === 'certificate') {
          // The final punched sun rises from its own position on the refill card.
          paint(i, p);
          const last = stamps[i] - 1;
          const x = last < 0 ? 540 : 540 + (313 + (last % 5) * 124 - 561) * 0.95;
          const y = last < 0 ? 960 : 950 + (783 + Math.floor(last / 5) * 135 - 701) * 0.95;
          const horizon = y + (1930 - y) * a;
          const radius = 34 + 2090 * a;
          g.drawImage(mark, x - radius, horizon - radius, 2 * radius, radius);
          if (a > 0.16) {
            g.globalAlpha = ease((a - 0.16) / 0.84);
            g.beginPath();
            g.arc(x, horizon, radius, Math.PI, 2 * Math.PI);
            g.closePath();
            g.clip();
            paint(i + 1, 0);
          }
        } else {
          paint(i + 1, 0);
          const dir = i % 2 ? 1 : -1;
          g.translate(dir * 1340 * a, -210 * a);
          g.rotate(dir * 0.16 * a);
          paint(i, p);
          const x = dir < 0 ? 1080 : 0;
          const grad = g.createLinearGradient(x, 0, x + dir * 165, 0);
          grad.addColorStop(0, '#fff9ecbb');
          grad.addColorStop(0.28, '#100d0b44');
          grad.addColorStop(1, '#00000000');
          g.fillStyle = grad;
          g.fillRect(0, 0, 1080, 1920);
        }
        g.restore();
      } else paint(i, p);
      button.textContent = 'Recording ' + Math.floor((100 * elapsed) / total) + '%';
      await new Promise((r) => setTimeout(r, 30));
    }
    rec.stop();
    await done;
    const blob = new Blob(chunks, { type: 'video/mp4' });
    if (!blob.size || revision !== version) throw Error('Video unavailable');
    downloadBlob(blob, 'tokenbill-' + DATA.year + '.mp4');
    offerStar();
  } catch (e) {
    status(e.message + ' You can still download the PDF.');
  } finally {
    if (rec?.state === 'recording') rec.stop();
    stream?.getTracks().forEach((t) => t.stop());
    button.disabled = false;
    button.textContent = 'Save video · MP4 ↓';
    exporting = false;
  }
};
