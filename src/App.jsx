import React, { useCallback, useEffect, useRef, useState } from "react";

const TEAMS = [
  ["Arsenal", "ARS", "#ef3340"], ["Aston Villa", "AVL", "#8b1e41"],
  ["Bournemouth", "BOU", "#d71920"], ["Brentford", "BRE", "#e33b32"],
  ["Brighton", "BHA", "#0876bd"], ["Burnley", "BUR", "#7a263a"],
  ["Chelsea", "CHE", "#1765ad"], ["Crystal Palace", "CRY", "#1b4b91"],
  ["Everton", "EVE", "#17449b"], ["Fulham", "FUL", "#d9dce5"],
  ["Liverpool", "LIV", "#c8102e"], ["Man City", "MCI", "#6caddf"],
  ["Man United", "MUN", "#da291c"], ["Newcastle", "NEW", "#e7e8ed"],
  ["Nottingham", "NFO", "#d51f2a"], ["Tottenham", "TOT", "#e8edf7"],
  ["West Ham", "WHU", "#7a263a"], ["Wolves", "WOL", "#f4b323"],
  ["Leeds", "LEE", "#f4f0dc"], ["Sunderland", "SUN", "#d71920"]
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const norm = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ARENA_SIDES = { circle: 0, triangle: 3, square: 4, hexagon: 6, octagon: 8 };
const VISUAL_STYLES = {
  neon: {
    center: "#111a43", middle: "#0a1232", edge: "#05091d",
    ring: "#ffc928", guide: "rgba(255,255,255,.10)",
    paddle: "#f5f7ff", paddleGlow: "#eaf4ff", paddleCore: "rgba(255,255,255,.65)", hub: "#ffd52e",
    ball: "#ff9bd4", trail: "rgba(255,145,211,.45)", ballGlow: "#ff8bc9", spark: "#a9d8ff"
  },
  sunset: {
    center: "#4b1f40", middle: "#24132f", edge: "#100b20",
    ring: "#ff875f", guide: "rgba(255,220,200,.14)",
    paddle: "#fff0d6", paddleGlow: "#ffc28c", paddleCore: "rgba(255,240,214,.7)", hub: "#ffbf69",
    ball: "#ffd166", trail: "rgba(255,145,90,.48)", ballGlow: "#ff7b54", spark: "#ffe3b3"
  },
  ice: {
    center: "#16415b", middle: "#0b243c", edge: "#061323",
    ring: "#69e4ff", guide: "rgba(200,245,255,.16)",
    paddle: "#e7fbff", paddleGlow: "#8ceaff", paddleCore: "rgba(231,251,255,.7)", hub: "#75ddff",
    ball: "#b6a4ff", trail: "rgba(182,164,255,.48)", ballGlow: "#ad8cff", spark: "#c1fbff"
  },
  forest: {
    center: "#17483e", middle: "#0b2a28", edge: "#061715",
    ring: "#8dff8d", guide: "rgba(210,255,220,.14)",
    paddle: "#ebffe8", paddleGlow: "#a0ff91", paddleCore: "rgba(235,255,232,.7)", hub: "#a0ff91",
    ball: "#ffcf70", trail: "rgba(255,207,112,.48)", ballGlow: "#ffc857", spark: "#c2ffb5"
  }
};

function getArenaVertices(sides, radius) {
  const startAngle = -Math.PI / 2 - Math.PI / sides;
  return Array.from({ length: sides }, (_, i) => {
    const angle = startAngle + i * Math.PI * 2 / sides;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
}

function getTeamPosition(index, teamCount, arenaRadius, badgeRadius, sides) {
  if (!sides) {
    const angle = -Math.PI / 2 + index * Math.PI * 2 / teamCount;
    const radius = arenaRadius - badgeRadius * .45;
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  }

  const vertices = getArenaVertices(sides, arenaRadius);
  const lengths = vertices.map((vertex, i) => {
    const next = vertices[(i + 1) % sides];
    return Math.hypot(next.x - vertex.x, next.y - vertex.y);
  });
  let distanceAlongEdge = lengths.reduce((sum, length) => sum + length, 0) * index / teamCount;

  for (let i = 0; i < sides; i++) {
    const start = vertices[i];
    const end = vertices[(i + 1) % sides];
    const length = lengths[i];
    if (distanceAlongEdge <= length) {
      const dx = end.x - start.x, dy = end.y - start.y;
      const progress = distanceAlongEdge / length;
      const inwardX = -dy / length, inwardY = dx / length;
      return {
        x: start.x + dx * progress + inwardX * badgeRadius * .45,
        y: start.y + dy * progress + inwardY * badgeRadius * .45
      };
    }
    distanceAlongEdge -= length;
  }

  return vertices[0];
}

function traceArenaPath(ctx, x, y, radius, sides) {
  ctx.beginPath();
  if (!sides) {
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    return;
  }
  const vertices = getArenaVertices(sides, radius);
  vertices.forEach((vertex, i) => {
    const px = x + vertex.x, py = y + vertex.y;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

function makeGame(teams = TEAMS) {
  const start = Math.random() * Math.PI * 2;
  return {
    angle: start,
    omega: 1.9,
    ball: { x: 0, y: 0, vx: 205, vy: -115, r: 8 },
    alive: teams.map((team, i) => ({
      ...team,
      name: team[0] ?? team.name,
      icon: team[1] ?? team.icon,
      color: team[2] ?? team.color,
      id: i,
      alive: true,
      lives: 3
    })),
    eliminationOrder: [],
    particles: [],
    running: true,
    round: 1,
    winner: null
  };
}

export default function App() {
  const [teamSettings, setTeamSettings] = useState(() =>
    TEAMS.map(([name, icon]) => ({ name, icon }))
  );
  const canvasRef = useRef(null);
  const gameRef = useRef(makeGame(teamSettings));
  const frameRef = useRef(0);
  const lastTimeRef = useRef(0);
  const [running, setRunning] = useState(true);
  const [remaining, setRemaining] = useState(20);
  const [winner, setWinner] = useState(null);
  const [speed, setSpeed] = useState(1);
  const [arenaShape, setArenaShape] = useState("circle");
  const [visualStyle, setVisualStyle] = useState("neon");
  const [sound, setSound] = useState(false);
  const [, setLifeVersion] = useState(0);
  const [iconUploadError, setIconUploadError] = useState("");
  const badgeImagesRef = useRef(new Map());

  const reset = useCallback(() => {
    gameRef.current = makeGame(teamSettings);
    setRemaining(20);
    setWinner(null);
    setRunning(true);
    setLifeVersion(0);
  }, [teamSettings]);

  const updateTeamSetting = (index, key, value) => {
    setTeamSettings(teams => teams.map((team, i) =>
      i === index ? { ...team, [key]: value } : team
    ));
  };

  useEffect(() => {
    teamSettings.forEach((settings, index) => {
      const team = gameRef.current.alive[index];
      team.name = settings.name;
      team.icon = settings.icon;
      team.image = settings.image;
    });
  }, [teamSettings]);

  const uploadTeamIcon = (index, file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setIconUploadError("Choose an image file for the badge icon.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setIconUploadError("The selected icon could not be read.");
        return;
      }
      updateTeamSetting(index, "image", reader.result);
      setIconUploadError("");
    };
    reader.onerror = () => setIconUploadError("The selected icon could not be read.");
    reader.readAsDataURL(file);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    let width = 0, height = 0, dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width; height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (time) => {
      const g = gameRef.current;
      const frameDt = Math.min((time - (lastTimeRef.current || time)) / 1000, 0.032);
      const ballDt = frameDt * Math.max(1, speed);
      const fanDt = frameDt * speed;
      lastTimeRef.current = time;
      const cx = width / 2, cy = height / 2;
      const arenaR = Math.min(width, height) * 0.405;
      const arenaSides = ARENA_SIDES[arenaShape];
      const theme = VISUAL_STYLES[visualStyle];
      const polygonPerimeter = arenaSides
        ? 2 * arenaSides * arenaR * Math.sin(Math.PI / arenaSides)
        : Infinity;
      const badgeR = arenaSides
        ? Math.max(12, Math.min(29, arenaR * .09, polygonPerimeter / (TEAMS.length * 2.1)))
        : Math.max(20, Math.min(29, arenaR * .09));
      const paddleHalf = arenaR * 0.47;
      const ball = g.ball;

      if (g.running && running) {
        const steps = Math.max(1, Math.ceil(ballDt / 0.005));
        const ballStep = ballDt / steps;
        const fanStep = fanDt / steps;
        const fanSpeedRatio = fanStep / ballStep;
        for (let s = 0; s < steps; s++) {
          if (!g.running) break;
          g.angle += g.omega * fanStep;
          ball.x += ball.vx * ballStep;
          ball.y += ball.vy * ballStep;

          // Reflect from the rotating paddle. The paddle's local surface velocity
          // is tangential; reflecting relative velocity gives a more physical bounce.
          const ux = Math.cos(g.angle), uy = Math.sin(g.angle);
          const along = ball.x * ux + ball.y * uy;
          const perp = -ball.x * uy + ball.y * ux;
          if (Math.abs(along) < paddleHalf + ball.r && Math.abs(perp) < ball.r + 2) {
            const sign = perp >= 0 ? 1 : -1;
            const nx = -uy * sign, ny = ux * sign;
            const contactX = ball.x, contactY = ball.y;
            const surfaceVx = -g.omega * fanSpeedRatio * contactY;
            const surfaceVy = g.omega * fanSpeedRatio * contactX;
            const rvx = ball.vx - surfaceVx, rvy = ball.vy - surfaceVy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const impulse = 1.88 * vn;
              ball.vx -= impulse * nx;
              ball.vy -= impulse * ny;
              ball.x += nx * 3;
              ball.y += ny * 3;
              g.particles.push({ x: ball.x, y: ball.y, life: 0.28 });
            }
          }

          // A team loses a life only when the ball physically contacts its badge.
          for (let i = 0; i < g.alive.length; i++) {
            const target = g.alive[i];
            if (!target.alive) continue;

            const teamPosition = getTeamPosition(i, g.alive.length, arenaR, badgeR, arenaSides);
            const teamX = teamPosition.x;
            const teamY = teamPosition.y;
            const dx = ball.x - teamX;
            const dy = ball.y - teamY;
            const distance = Math.hypot(dx, dy);
            const contactDistance = ball.r + badgeR;
            if (distance >= contactDistance || distance === 0) continue;

            const nx = dx / distance, ny = dy / distance;
            const vn = ball.vx * nx + ball.vy * ny;
            if (vn >= 0) continue;

            target.lives = Math.max(0, target.lives - 1);
            g.particles.push({ x: ball.x, y: ball.y, life: 0.28 });
            setLifeVersion(v => v + 1);
            if (target.lives === 0) {
              target.alive = false;
              g.eliminationOrder.push(target.id);
            }

            const reflectedVx = ball.vx - 2 * vn * nx;
            const reflectedVy = ball.vy - 2 * vn * ny;
            const reflectedSpeed = Math.hypot(reflectedVx, reflectedVy);
            const reflectedAngle = Math.atan2(reflectedVy, reflectedVx);
            const normalAngle = Math.atan2(ny, nx);
            const relativeAngle = norm(reflectedAngle - normalAngle);
            const maxDeflection = .5;
            const minOffset = Math.max(-maxDeflection, -Math.PI / 2 + .05 - relativeAngle);
            const maxOffset = Math.min(maxDeflection, Math.PI / 2 - .05 - relativeAngle);
            const impactAngle = reflectedAngle + minOffset + Math.random() * (maxOffset - minOffset);
            const impactSpeed = reflectedSpeed * (.9 + Math.random() * .2);
            ball.vx = Math.cos(impactAngle) * impactSpeed;
            ball.vy = Math.sin(impactAngle) * impactSpeed;
            ball.x = teamX + nx * (contactDistance + 0.5);
            ball.y = teamY + ny * (contactDistance + 0.5);

            const survivors = g.alive.filter(t => t.alive);
            if (survivors.length <= 1) {
              g.winner = survivors[0]?.name || "No winner";
              g.running = false;
              break;
            }
          }

          if (!arenaSides) {
            const dist = Math.hypot(ball.x, ball.y);
            const limit = arenaR - ball.r - 3;
            if (dist > limit) {
              const nx = ball.x / dist, ny = ball.y / dist;
              const vn = ball.vx * nx + ball.vy * ny;
              if (vn > 0) {
                ball.vx -= 2 * vn * nx;
                ball.vy -= 2 * vn * ny;
              }
              ball.x = nx * (limit - 1);
              ball.y = ny * (limit - 1);
            }
          } else {
            const apothem = arenaR * Math.cos(Math.PI / arenaSides);
            const wallLimit = apothem - ball.r - 3;
            for (let i = 0; i < arenaSides; i++) {
              const angle = -Math.PI / 2 + i * Math.PI * 2 / arenaSides;
              const nx = Math.cos(angle), ny = Math.sin(angle);
              const penetration = ball.x * nx + ball.y * ny - wallLimit;
              if (penetration > 0) {
                ball.x -= nx * penetration;
                ball.y -= ny * penetration;
                const vn = ball.vx * nx + ball.vy * ny;
                if (vn > 0) {
                  ball.vx -= 2 * vn * nx;
                  ball.vy -= 2 * vn * ny;
                }
              }
            }
          }
          // Gentle drag and speed cap.
          ball.vx *= 0.9998; ball.vy *= 0.9998;
          const v = Math.hypot(ball.vx, ball.vy);
          if (v > 430) { ball.vx *= 430 / v; ball.vy *= 430 / v; }
        }
        g.particles = g.particles.filter(p => (p.life -= ballDt) > 0);
        setRemaining(g.alive.filter(t => t.alive).length);
        if (g.winner) setWinner(g.winner);
      }

      ctx.clearRect(0, 0, width, height);
      const bg = ctx.createRadialGradient(cx, cy, 5, cx, cy, Math.max(width, height) * 0.7);
      bg.addColorStop(0, theme.center); bg.addColorStop(0.62, theme.middle); bg.addColorStop(1, theme.edge);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);

      // Soft arena glow and outer ring.
      ctx.save();
      ctx.shadowColor = theme.ring; ctx.shadowBlur = 24;
      ctx.strokeStyle = theme.ring; ctx.lineWidth = 4;
      traceArenaPath(ctx, cx, cy, arenaR, arenaSides); ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = theme.guide; ctx.lineWidth = 1;
      ctx.setLineDash([3, 12]); traceArenaPath(ctx, cx, cy, arenaR * .77, arenaSides); ctx.stroke();
      ctx.setLineDash([]);

      // Team badges around the circumference.
      g.alive.forEach((team, i) => {
        const teamPosition = getTeamPosition(i, g.alive.length, arenaR, badgeR, arenaSides);
        const x = cx + teamPosition.x;
        const y = cy + teamPosition.y;
        ctx.save();
        ctx.globalAlpha = team.alive ? 1 : .18;
        ctx.shadowColor = team.alive ? team.color : "#000";
        ctx.shadowBlur = team.alive ? 13 : 0;
        ctx.fillStyle = "#f4f5fb"; ctx.beginPath(); ctx.arc(x, y, badgeR, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
        const badgeImageUrl = team.alive && team.image;
        let badgeImage = badgeImageUrl ? badgeImagesRef.current.get(badgeImageUrl) : null;
        if (badgeImageUrl && !badgeImage) {
          badgeImage = new Image();
          badgeImage.src = badgeImageUrl;
          badgeImagesRef.current.set(badgeImageUrl, badgeImage);
        }
        if (badgeImage?.complete && badgeImage.naturalWidth > 0) {
          const iconSize = badgeR * 1.35;
          ctx.save();
          ctx.beginPath();
          ctx.arc(x, y, iconSize / 2, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(badgeImage, x - iconSize / 2, y - iconSize / 2, iconSize, iconSize);
          ctx.restore();
        } else {
          ctx.fillStyle = team.color; ctx.font = `900 ${badgeR * .43}px Arial`;
          ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(team.icon, x, y + 1, badgeR * 1.7);
        }
        // Three small status lights below each badge.
        for (let k = 0; k < 3; k++) {
          ctx.fillStyle = k < team.lives ? "#35f58a" : "#3c455f";
          ctx.beginPath(); ctx.arc(x + (k - 1) * 8, y + badgeR + 8, 2.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      });

      // Rotating white bar with neon bloom.
      const dx = Math.cos(g.angle) * paddleHalf, dy = Math.sin(g.angle) * paddleHalf;
      ctx.save();
      ctx.lineCap = "round"; ctx.shadowColor = theme.paddleGlow; ctx.shadowBlur = 20;
      ctx.strokeStyle = theme.paddle; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(cx - dx, cy - dy); ctx.lineTo(cx + dx, cy + dy); ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = theme.paddleCore; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx - dx, cy - dy); ctx.lineTo(cx + dx, cy + dy); ctx.stroke();
      ctx.fillStyle = theme.hub; ctx.fillRect(cx - 5, cy - 5, 10, 10);
      ctx.restore();

      // Collision sparks.
      g.particles.forEach(p => {
        ctx.save(); ctx.globalAlpha = p.life / .28; ctx.fillStyle = "#fff";
        ctx.shadowColor = theme.spark; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.arc(cx + p.x, cy + p.y, 3 + (1 - p.life / .28) * 5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      });

      // Ball with pink trail and glow.
      ctx.save();
      ctx.strokeStyle = theme.trail; ctx.lineWidth = 5; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(cx + ball.x - ball.vx * .035, cy + ball.y - ball.vy * .035); ctx.lineTo(cx + ball.x, cy + ball.y); ctx.stroke();
      ctx.shadowColor = theme.ballGlow; ctx.shadowBlur = 20; ctx.fillStyle = theme.ball;
      ctx.beginPath(); ctx.arc(cx + ball.x, cy + ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();

      frameRef.current = requestAnimationFrame(draw);
    };
    frameRef.current = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frameRef.current); ro.disconnect(); };
  }, [running, speed, arenaShape, visualStyle]);

  const aliveTeams = gameRef.current.alive.filter(t => t.alive);
  const finalTeams = winner
    ? [
      ...gameRef.current.alive.filter(t => t.alive),
      ...gameRef.current.eliminationOrder.slice().reverse().map(id => gameRef.current.alive[id])
    ]
    : [];
  const podiumTeams = [1, 0, 2]
    .filter(rankIndex => finalTeams[rankIndex])
    .map(rankIndex => ({ team: finalTeams[rankIndex], rank: rankIndex + 1 }));
  const remainingTeams = finalTeams.slice(3);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-mark"><span className="brand-dot" /> ARENA<span className="brand-light"> SURVIVAL</span></div>
        <div className="live-pill"><span /> LIVE SIMULATION</div>
      </header>

      <section className="game-layout">
        <div className="game-heading">
          <div className="eyebrow">THE LAST TEAM STANDING</div>
          <h1>Which team <span>survives?</span> ⚽</h1>
          <p>One ball. One spinning bar. Only one team left.</p>
        </div>

        <div className="arena-card">
          <div className="arena-topline">
            <span>ROUND 1 · 20 TEAMS</span>
            <span className="remaining"><b>{remaining}</b> STILL IN</span>
          </div>
          <div className="arena-wrap">
            <canvas ref={canvasRef} aria-label="Rotating arena game" />
            {winner && <div className="winner-overlay">
              <div className="leaderboard-content">
                <div className="winner-kicker">GAME COMPLETE</div>
                <h2 className="leaderboard-title">FINAL LEADERBOARD</h2>
                <p className="leaderboard-winner"><b>{winner}</b> takes the title</p>
                <div className="leaderboard-podium" aria-label="Top three teams">
                  {podiumTeams.map(({ team, rank }) => (
                    <div className={`podium-card podium-rank-${rank}`} key={team.id}>
                      <span className="podium-place">{rank === 1 ? "CHAMPION" : rank === 2 ? "RUNNER-UP" : "3RD PLACE"}</span>
                      {team.image
                        ? <img className="podium-icon" src={team.image} alt="" />
                        : <span className="podium-icon">{team.icon}</span>}
                      <b className="podium-team-name">{team.name}</b>
                    </div>
                  ))}
                </div>
                <div className="standings-heading"><span>FINAL STANDINGS</span><span>{remainingTeams.length} TEAMS</span></div>
                <ol className="leaderboard-list" start="4" aria-label="Final standings, fourth place and below">
                  {remainingTeams.map((team, index) => (
                    <li className="leaderboard-row" key={team.id}>
                      <b>{index + 4}</b>
                      {team.image
                        ? <img className="leaderboard-icon" src={team.image} alt="" />
                        : <span className="leaderboard-icon">{team.icon}</span>}
                      <span className="leaderboard-team-name">{team.name}</span>
                      <small>ELIMINATED</small>
                    </li>
                  ))}
                </ol>
                <button onClick={reset}>PLAY AGAIN</button>
              </div>
            </div>}
            {!running && !winner && <div className="pause-overlay">PAUSED</div>}
          </div>
          <div className="game-controls">
            <button className="primary-btn" onClick={() => setRunning(v => !v)}>{running ? "Ⅱ  PAUSE" : "▶  RESUME"}</button>
            <button className="secondary-btn" onClick={reset}>↻  RESTART</button>
            <label className="speed-control">SPEED
              <select value={speed} onChange={e => setSpeed(Number(e.target.value))}>
                <option value="0.65">0.65×</option><option value="1">1×</option><option value="1.4">1.4×</option><option value="1.8">1.8×</option>
                <option value="2">2×</option><option value="5">5×</option><option value="10">10×</option>
              </select>
            </label>
            <label className="speed-control">ARENA
              <select value={arenaShape} onChange={e => setArenaShape(e.target.value)}>
                <option value="circle">CIRCLE</option><option value="triangle">TRIANGLE</option>
                <option value="square">SQUARE</option><option value="hexagon">HEXAGON</option>
                <option value="octagon">OCTAGON</option>
              </select>
            </label>
            <label className="speed-control">STYLE
              <select value={visualStyle} onChange={e => setVisualStyle(e.target.value)}>
                <option value="neon">NEON</option><option value="sunset">SUNSET</option>
                <option value="ice">ICE</option><option value="forest">FOREST</option>
              </select>
            </label>
          </div>
        </div>

        <aside className="side-panel">
          <div className="stat-card">
            <div className="stat-label">TEAMS REMAINING</div>
            <div className="stat-number">{remaining}<small> / 20</small></div>
            <div className="progress-track"><div style={{width: `${remaining / 20 * 100}%`}} /></div>
            <div className="stat-foot">Eliminated: {20 - remaining}</div>
          </div>
          <div className="team-card">
            <div className="panel-title">COMPETING TEAMS <span>{aliveTeams.length}</span></div>
            <div className="team-list">
              {teamSettings.map((settings, i) => {
                const team = gameRef.current.alive[i];
                const alive = team?.alive;
                return <div className={`team-row ${alive ? "" : "out"}`} key={i}>
                  <i style={{background: TEAMS[i][2]}} /> <span>{settings.name || TEAMS[i][0]}</span>
                  <b>{alive ? `${team.lives} LIFE${team.lives === 1 ? "" : "S"}` : "OUT"}</b>
                </div>;
              })}
            </div>
            <details className="badge-settings">
              <summary>EDIT BADGE NAMES &amp; ICONS</summary>
              <div className="badge-settings-list">
                {teamSettings.map((team, i) => (
                  <div className="badge-setting-row" key={i}>
                    <label>
                      <span>{TEAMS[i][0]}</span>
                      <input
                        aria-label={`${TEAMS[i][0]} badge name`}
                        maxLength={24}
                        value={team.name}
                        onChange={event => updateTeamSetting(i, "name", event.target.value)}
                      />
                    </label>
                    <label className="badge-icon-field">
                      <span>ICON</span>
                      <input
                        aria-label={`${TEAMS[i][0]} badge icon`}
                        maxLength={4}
                        value={team.icon}
                        onChange={event => updateTeamSetting(i, "icon", event.target.value)}
                      />
                    </label>
                    <label className="badge-image-field">
                      <span>IMAGE ICON</span>
                      <input
                        aria-label={`Upload ${TEAMS[i][0]} badge image`}
                        type="file"
                        accept="image/*"
                        onChange={event => {
                          uploadTeamIcon(i, event.target.files?.[0]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                    {team.image && (
                      <button
                        className="remove-badge-image"
                        type="button"
                        aria-label={`Remove ${TEAMS[i][0]} badge image`}
                        onClick={() => updateTeamSetting(i, "image", "")}
                      >
                        REMOVE IMAGE
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {iconUploadError && <p className="badge-upload-error" role="alert">{iconUploadError}</p>}
            </details>
          </div>
          <div className="hint-card"><span>✦</span><div><b>HOW TO PLAY</b><p>Each team starts with 3 lives. Only a direct hit on a team badge removes a life; wall bounces do not.</p></div></div>
        </aside>
      </section>
      <footer>BUILT FOR THE LAST TEAM STANDING <span>● PHYSICS-BASED ARCADE GAME</span></footer>
    </main>
  );
}