(() => {
    const canvas = document.querySelector('#view'), ctx = canvas.getContext('2d'), keys = new Set(), held = new Set();
    let state = Orchard.create(), last = 0, lastMessage = '', scene3d = null, turn = 0, frameTime = 0;
    if (typeof document.createElement === 'function' && new URLSearchParams(location.search).get('view') === 'three') {
        const threeCanvas = document.createElement('canvas');
        threeCanvas.width = 960;
        threeCanvas.height = 650;
        threeCanvas.setAttribute('aria-label', canvas.getAttribute('aria-label'));
        threeCanvas.style.display = 'none';
        canvas.after(threeCanvas);
        import('./scene3d.js').then(({ createScene }) => { try {
            scene3d = createScene(threeCanvas);
            canvas.style.display = 'none';
            threeCanvas.style.display = 'block';
            document.querySelectorAll('[data-camera]').forEach(b => b.hidden = false);
            document.querySelector('#camera-hint').hidden = false;
        }
        catch (error) {
            console.warn('3D unavailable; using the original view.', error);
        } }).catch(error => console.warn('3D unavailable; using the original view.', error));
    }
    const project = (x, y) => ({ x: 480 + (x - y) * 39, y: 94 + (x + y) * 24 });
    function poly(points, fill, stroke) { ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2;
        ctx.stroke();
    } }
    function ellipse(x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
    function line(x1, y1, x2, y2, color, width = 3) { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
    function ground() { ctx.clearRect(0, 0, 960, 650); ctx.fillStyle = '#dcebc4'; ctx.fillRect(0, 0, 960, 650); poly([project(0, 0), project(10, 0), project(10, 10), project(0, 10)], '#a8cf88', '#729f6a'); for (let y = 0; y < 10; y++)
        for (let x = 0; x < 10; x++)
            if ((x + y) % 2 === 0)
                poly([project(x, y), project(x + 1, y), project(x + 1, y + 1), project(x, y + 1)], 'rgba(255,255,255,.035)'); let n = project(state.nest.x, state.nest.y); ellipse(n.x, n.y, 48, 23, '#c9a767'); ellipse(n.x, n.y, 34, 14, '#e7cf8c'); for (let i = 0; i < 7; i++)
        line(n.x - 28 + i * 8, n.y - 7, n.x - 18 + i * 8, n.y + 7, '#af8a4d', 2); ctx.fillStyle = '#775b31'; ctx.font = 'bold 16px system-ui'; ctx.fillText('NEST', n.x - 21, n.y + 38); }
    function tree(x, y) { let p = project(x, y); ellipse(p.x, p.y + 2, 28, 11, '#8aaf72'); line(p.x, p.y, p.x, p.y - 49, '#805a38', 12); ellipse(p.x, p.y - 54, 32, 25, '#5b935f'); ellipse(p.x - 20, p.y - 44, 22, 19, '#6ca86b'); ellipse(p.x + 21, p.y - 47, 24, 20, '#70ac70'); ellipse(p.x + 6, p.y - 66, 25, 20, '#80b879'); ellipse(p.x - 8, p.y - 50, 4, 4, '#e4ae58'); ellipse(p.x + 18, p.y - 40, 4, 4, '#e4ae58'); }
    function item(i) { if (i.carried)
        return; let p = project(i.x, i.y); ellipse(p.x, p.y + 3, 18, 7, '#80aa71'); if (i.id === 'basket') {
        ellipse(p.x, p.y - 8, 16, 10, '#af7442');
        ellipse(p.x, p.y - 12, 13, 5, '#e0b77e');
        ctx.strokeStyle = '#86572e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 14, 10, Math.PI, 0);
        ctx.stroke();
    }
    else if (i.id === 'pear') {
        ellipse(p.x, p.y - 9, 9, 11, '#d9c753');
        ellipse(p.x, p.y - 16, 6, 7, '#d9c753');
        line(p.x, p.y - 22, p.x + 3, p.y - 26, '#76512f', 2);
    }
    else if (i.id === 'hat') {
        ellipse(p.x, p.y - 4, 18, 6, '#ab7953');
        ellipse(p.x, p.y - 10, 11, 8, '#c79768');
    }
    else {
        line(p.x - 15, p.y - 7, p.x + 15, p.y - 7, '#d96b75', 7);
        ellipse(p.x, p.y - 7, 5, 4, '#f3a5a4');
    } }
    function tap() { let p = project(state.tap.x, state.tap.y); ellipse(p.x, p.y + 3, 18, 8, '#80aa71'); line(p.x, p.y, p.x, p.y - 32, '#638e8e', 8); line(p.x, p.y - 30, p.x + 15, p.y - 30, '#638e8e', 7); line(p.x - 7, p.y - 39, p.x + 7, p.y - 39, '#d6a052', 4); if (state.items.ribbon.tied) {
        line(p.x - 9, p.y - 21, p.x + 9, p.y - 21, '#d96b75', 6);
        ellipse(p.x, p.y - 21, 5, 4, '#f3a5a4');
    } if (state.tap.on) {
        for (let j = 0; j < 3; j++)
            ellipse(p.x + 17 + j * 5, p.y - 18 + j * 9, 4, 6, '#84c9d0');
        ellipse(p.x + 20, p.y + 2, 26, 8, '#84c9d0');
    } }
    function goose() { const g = state.goose, p = project(g.x, g.y), v = { x: g.dx - g.dy, y: (g.dx + g.dy) * .62 }, len = Math.hypot(v.x, v.y) || 1, side = v.x / len >= 0 ? 1 : -1; ellipse(p.x, p.y + 5, 24, 9, '#719b69'); ellipse(p.x, p.y - 11, 24, 15, '#faf8e9'); ellipse(p.x - side * 3, p.y - 12, 15, 9, '#e3e8d9'); line(p.x + side * 13, p.y - 14, p.x + side * 18, p.y - 37, '#faf8e9', 10); ellipse(p.x + side * 20, p.y - 38, 9, 8, '#faf8e9'); poly([{ x: p.x + side * 26, y: p.y - 40 }, { x: p.x + side * 37, y: p.y - 36 }, { x: p.x + side * 26, y: p.y - 33 }], '#dc9c4b'); ellipse(p.x + side * 22, p.y - 40, 1.8, 1.8, '#283c31'); const stride = g.running ? Math.sin(frameTime / 65) * 5 : 0; line(p.x - 8, p.y + 1, p.x - 10 + stride, p.y + 7, '#d59849', 3); line(p.x + 4, p.y + 1, p.x + 6 - stride, p.y + 7, '#d59849', 3); if (g.carrying) {
        ctx.font = '20px system-ui';
        ctx.fillText({ basket: '🧺', pear: '🍐', ribbon: '🎀', hat: '👒' }[g.carrying], p.x + side * 28, p.y - 20);
    } }
    function farmer() {
        let f = state.farmer, p = project(f.x, f.y);
        // Arrow follows the world heading projected into the isometric screen.
        const v = { x: (f.dx - f.dy) * 39, y: (f.dx + f.dy) * 24 }, length = Math.hypot(v.x, v.y) || 1, ux = v.x / length, uy = v.y / length, cx = p.x, cy = p.y - 90, tip = { x: cx + ux * 20, y: cy + uy * 20 }, tail = { x: cx - ux * 9, y: cy - uy * 9 };
        line(tail.x, tail.y, tip.x, tip.y, '#283c31', 8);
        line(tail.x, tail.y, tip.x, tip.y, '#fff9d8', 4);
        poly([tip, { x: tip.x - ux * 11 - uy * 7, y: tip.y - uy * 11 + ux * 7 }, { x: tip.x - ux * 11 + uy * 7, y: tip.y - uy * 11 - ux * 7 }], '#fff9d8', '#283c31');
        ellipse(p.x, p.y + 5, 22, 9, '#719b69');
        const stride = f.state === 'tap' ? Math.sin(frameTime / 65) * 5 : 0;
        line(p.x - 6, p.y - 5, p.x - 8 + stride, p.y + 3, '#604d43', 6);
        line(p.x + 6, p.y - 5, p.x + 8 - stride, p.y + 3, '#604d43', 6);
        ellipse(p.x, p.y - 23, 15, 20, '#688d9b');
        ellipse(p.x, p.y - 45, 11, 12, '#d7aa87');
        if (f.wearingHat) {
            ellipse(p.x, p.y - 54, 16, 5, '#ab7953');
            ellipse(p.x, p.y - 58, 10, 6, '#c79768');
        }
        line(p.x - 12, p.y - 29, p.x - 19, p.y - 16, '#d7aa87', 5);
        line(p.x + 12, p.y - 29, p.x + 18, p.y - 18, '#d7aa87', 5);
        if (f.state !== 'working' || (state.goose.carrying && f.exposure > 0)) {
            ctx.fillStyle = '#fffdf4';
            ellipse(p.x + 23, p.y - 74, 18, 15, '#fffdf4');
            ctx.fillStyle = '#3e6045';
            ctx.font = 'bold 20px system-ui';
            ctx.fillText(f.state === 'chase' ? '!' : f.state === 'investigate' || (state.goose.carrying && f.exposure > 0) ? '?' : f.state === 'tap' ? '♪' : '…', p.x + 17, p.y - 68);
        }
    }
    function hedge(r) { const points = [project(r.x1, r.y1), project(r.x2, r.y1), project(r.x2, r.y2), project(r.x1, r.y2)]; poly(points, '#426f4c', '#30553a'); for (let x = r.x1 + .15; x < r.x2; x += .3)
        for (let y = r.y1 + .15; y < r.y2; y += .3) {
            const p = project(x, y);
            ellipse(p.x, p.y - 8, 11, 9, '#5a9864');
        } }
    function draw() { ground(); poly(Orchard.visionPolygon(state.farmer).map(p => project(p.x, p.y)), 'rgba(255,236,151,.30)'); let objects = [...Orchard.cover.map(r => ({ x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2, draw: () => hedge(r) })), ...[[2, 2], [4, 1], [9.2, 8.5], [3.5, 6], [5.4, 8.9]].map(([x, y]) => ({ x, y, draw: () => tree(x, y) })), ...Object.values(state.items).filter(i => !i.carried && !i.tied && !(i.id === 'hat' && state.farmer.wearingHat)).map(i => ({ x: i.x, y: i.y, draw: () => item(i) })), { ...state.tap, draw: tap }, { ...state.goose, draw: goose }, { ...state.farmer, draw: farmer }]; objects.sort((a, b) => (a.x + a.y) - (b.x + b.y)); objects.forEach(o => o.draw()); }
    function rotateInput(x, y) { for (let i = 0; i < (turn + 4) % 4; i++) {
        [x, y] = [-y, x];
    } return { x, y }; }
    function input() { let left = keys.has('ArrowLeft') || keys.has('a') || held.has('left'), right = keys.has('ArrowRight') || keys.has('d') || held.has('right'), up = keys.has('ArrowUp') || keys.has('w') || held.has('up'), down = keys.has('ArrowDown') || keys.has('s') || held.has('down'); let sx = Number(right) - Number(left), sy = Number(down) - Number(up); return { ...rotateInput(sx + sy, sy - sx), run: keys.has('Shift') || held.has('run') }; }
    function sync() { for (const [id, done] of Object.entries(state.goals))
        document.querySelector(`[data-goal="${id}"]`).classList.toggle('done', done); document.querySelector('#win').hidden = !state.completed; document.querySelector('#action').textContent = Orchard.hint(state); document.querySelector('#status').textContent = (state.hidden ? 'Hedge blocks sight' : state.inSight ? 'In sight' : 'Outside sight') + (state.goose.running ? ' · RUNNING' : '') + ' · facing ' + Orchard.facing(state.farmer) + ' · ' + (state.farmer.state === 'chase' ? 'chasing' : state.goose.carrying && state.farmer.exposure > 0 ? 'being noticed' : ({ working: 'working', investigate: 'investigating', restore: 'tidying', return: 'returning an object', tap: 'running to the tap', untie: 'untying the ribbon', turnoff: 'turning off the tap' }[state.farmer.state] || state.farmer.state)); if (state.message !== lastMessage) {
        lastMessage = state.message;
        document.querySelector('#message').textContent = state.message;
    } }
    function frame(t) { frameTime = t; if (last && !document.hidden)
        Orchard.update(state, Math.min((t - last) / 1000, .05), input()); last = t; if (scene3d)
        scene3d.draw(state);
    else
        draw(); sync(); requestAnimationFrame(frame); }
    document.addEventListener('keydown', e => { if (e.repeat)
        return; let k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k))
        e.preventDefault(); if (e.target.tagName === 'BUTTON' && (k === ' ' || k === 'Enter'))
        return; keys.add(k); if (scene3d && (k === 'q' || k === 'e')) {
        let delta = k === 'q' ? -1 : 1;
        turn = (turn + delta + 4) % 4;
        scene3d.rotate(delta);
    } if (k === ' ')
        Orchard.interact(state); if (k === 'h')
        Orchard.honk(state); });
    document.addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
    window.addEventListener('blur', () => { keys.clear(); held.clear(); });
    document.addEventListener('visibilitychange', () => { last = 0; keys.clear(); held.clear(); });
    document.querySelectorAll('[data-dir],#run').forEach(b => { let name = b.dataset.dir || 'run'; b.addEventListener('pointerdown', e => { e.preventDefault(); held.add(name); b.setPointerCapture(e.pointerId); }); for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
        b.addEventListener(event, () => held.delete(name)); b.addEventListener('click', e => { if (e.detail === 0 && name !== 'run') {
        const vectors = { up: { x: -1, y: -1 }, down: { x: 1, y: 1 }, left: { x: -1, y: 1 }, right: { x: 1, y: -1 } };
        for (let i = 0; i < 5; i++)
            Orchard.update(state, .05, rotateInput(vectors[name].x, vectors[name].y));
    } }); });
    document.querySelectorAll('[data-camera]').forEach(b => b.addEventListener('click', () => { if (scene3d) {
        let delta = Number(b.dataset.camera);
        turn = (turn + delta + 4) % 4;
        scene3d.rotate(delta);
    } }));
    document.querySelector('#action').addEventListener('click', () => Orchard.interact(state));
    document.querySelector('#honk').addEventListener('click', () => Orchard.honk(state));
    document.querySelector('#reset').addEventListener('click', () => { state = Orchard.create(); keys.clear(); held.clear(); lastMessage = ''; });
    requestAnimationFrame(frame);
})();
