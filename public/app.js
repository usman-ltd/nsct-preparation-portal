import { attachInstitutionSearch } from "./institution-search.js";
import { prepareAbout, mountAbout } from "./site-nav.js";
import { HEC_SOURCE, PROGRAMMES, ALL_NAMES, PART_A_MS, PART_B_MS, timeLeft, readWriting, saveWriting } from "./hec-mock.js";
const studio = () => import("./prompt-studio.js");
let hec = null;
let extraSubjects = [];
let closeStudio = null;
let clockTimer;
let attemptList = null;
let expirySubmission = null;
const fullMock = (a) => a?.paperType === "hec" && a.includeWriting !== false;

const $ = (s) => document.querySelector(s);
const main = $("#main");
const alertBox = $("#alert");
const escaped = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const attr = escaped;
const code = encodeURIComponent;
const labels = ["A", "B", "C", "D", "E", "F"];
const defaultSubjects = [
  ["ps", "Problem Solving & Analytical Skills", 20],
  ["prog", "Programming", 10],
  ["dsa", "Data Structures & Algorithms", 10],
  ["db", "Database Systems", 10],
  ["se", "Software Engineering", 10],
  ["web", "Web Development", 10],
  ["net", "Computer Networks & Cloud Computing", 10],
  ["ai", "AI, Machine Learning & Data Analytics", 10],
  ["os", "Operating Systems", 5],
  ["cyber", "Cyber Security", 5],
].map(([id, name, weight]) => ({ id, name, weight }));
let subjects = defaultSubjects;
let bankCounts = null;
let user = null;
let authReady = false;
let activeAttempt = null;
let activeQuestion = 0;
let adminData = null;
let busy = false;
let revision = 0;
let pendingEmail = "";
let reviewFilter = "all";
let adminPage = 0;
const subjectName = (id, official = false) => (official ? ALL_NAMES[id] : null) || subjects.find((s) => s.id === id)?.name || extraSubjects.find((s) => s.id === id)?.name || hec?.programmes.flatMap((p)=>p.courses).find((s)=>s.id===id)?.name || ALL_NAMES[id] || id;
const stamp = (iso) =>
  iso
    ? new Intl.DateTimeFormat("en-PK", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(iso))
    : "No activity recorded";
const modeName = (mode) => (mode === "learn" ? "Learning mode" : "Exam mode");
const day = (iso) =>
  new Intl.DateTimeFormat("en-PK", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(iso));
const route = () => location.hash.replace(/^#\/?/, "").split("/");
const go = (path) => {
  location.hash = "/" + path;
};
function warn(text) {
  alertBox.textContent = text;
  alertBox.hidden = !text;
}
async function api(action, body = {}) {
  let response;
  try {
    response = await fetch("/api/" + action, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new Error(
      "Connection unavailable. Check your internet connection and try again.",
    );
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(
      data?.error ||
        "The portal service is unavailable. Please try again shortly.",
    );
    error.status = response.status;
    throw error;
  }
  return data;
}
async function identity() {
  const data = await api("me");
  user = data.user;
  if (data.subjects?.length) subjects = data.subjects;
  hec = data.hec ?? null;
  bankCounts = data.bankCounts ?? null;
  extraSubjects = data.extendedSubjects || [];
  authReady = true;
}
const navItem = (url, label, selected = false) =>
  `<a class="navlink" href="#/${url}" ${selected ? 'aria-current="page"' : ""}>${label}</a>`;
function navigation(page) {
  $("#nav").innerHTML = user
    ? [
        navItem("", "Dashboard", page === ""),
        navItem("syllabus", "Syllabus", page === "syllabus"),
        navItem("prompt", "Prompt Studio", page.startsWith("prompt")),
        navItem("about", "About Us", page === "about"),
        navItem("profile", "Profile", page === "profile"),
        navItem("history", "History", page === "history"),
        user.admin ? navItem("admin", "Admin", page.startsWith("admin")) : "",
        '<button class="linkbtn" data-do="logout">Sign out</button>',
      ].join("")
    : [
        navItem("login", "Sign in", page === "login" || page === ""),
        navItem("syllabus", "Syllabus", page === "syllabus"),
        navItem("prompt", "Prompt Studio", page.startsWith("prompt")),
        navItem("about", "About Us", page === "about"),
      ].join("");
}
const btn = (path, label, secondary = false) =>
  `<a class="btn${secondary ? " alt" : ""}" href="#/${attr(path)}">${escaped(label)}</a>`;
const eyebrow = (text) => `<div class="eyebrow">${escaped(text)}</div>`;
const heading = (title, desc = "", tag = "NSCT Preparation Portal") =>
  `<div class="heading">${eyebrow(tag)}<h1>${escaped(title)}</h1>${desc ? `<p>${escaped(desc)}</p>` : ""}</div>`;
function subjectTable() {
  return `<section class="section panel"><div class="bar"><div><div class="eyebrow">Topic practice</div><h2>Practice subject weights</h2></div><span class="small">Share of a combined paper</span></div><p class="syllabus-note">${Number.isSafeInteger(bankCounts?.total) ? `The bank contains ${bankCounts.total.toLocaleString("en-PK")} MCQs. ` : ""}Choose one subject or combine several. Each paper draws and shuffles eligible questions from your selection.</p><div class="subjectlist">${subjects.map((s) => `<div class="subjectrow"><span>${escaped(s.name)}</span><progress value="${Number(s.weight)}" max="100" aria-label="${attr(s.name)} weight"></progress><b>${Number(s.weight)}%</b></div>`).join("")}</div></section>`;
}
function syllabus() {
  main.innerHTML = `<section class="summary syllabus-intro">
    ${eyebrow("Computer Science · 2027")}<h1>Syllabus</h1>
    <p>Use topic practice to pick your subjects, or choose an HEC-format mock for the 2027 paper structure.</p>
    <div class="actions">${btn("hec","HEC-format mock",true)}${btn("prompt","Prompt Studio",true)}</div>
    </section>
    ${subjectTable()}
    <section class="section panel"><h2>How the proportions work</h2>
    <p>In a 100-question combined paper, a 20% subject contributes 20 questions and a 10% subject contributes 10. For a shorter paper, the counts are rounded to whole questions.</p>
    <p>If you select several subjects, their weights are recalculated within your selection. For example, a 20-question paper covering two equally weighted subjects has 10 questions from each.</p>
    ${user ? btn("setup", "Build a practice paper") : btn("register", "Create an account")}</section>`;
}
const targetDate = "2027-01-22T00:00:00+05:00";
let countdownInterval;
function startCountdown() {
  const timer = document.querySelector(".countdown");
  const digits = timer.querySelectorAll("b");
  function update() {
    const seconds = Math.max(0, Math.ceil((Date.parse(targetDate) - Date.now()) / 1000));
    const parts = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24,
      Math.floor(seconds / 60) % 60, seconds % 60];
    digits.forEach((digit, index) => { digit.textContent = String(parts[index]).padStart(2, "0"); });
    if (!seconds) clearInterval(countdownInterval);
  }
  clearInterval(countdownInterval);
  countdownInterval = setInterval(update, 1000);
  update();
}

let networkFrame = 0;
let networkScenes = [];
let activeNetworkScene = null;
const networkSceneBySurface = new WeakMap();
function clearNetworkPointer(scene) {
  if (!scene) return;
  scene.leavePoint = scene.pointer;
  scene.pointer = null;
  scene.leaving = true;
}
function handleNetworkPointer(event) {
  const surface = event.target instanceof Element
    ? event.target.closest(".network-surface")
    : null;
  const nextScene = surface ? networkSceneBySurface.get(surface) : null;
  if (activeNetworkScene && activeNetworkScene !== nextScene) clearNetworkPointer(activeNetworkScene);
  activeNetworkScene = nextScene || null;
  if (!nextScene) return;
  const bounds = nextScene.canvas.getBoundingClientRect();
  const next = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  const now = performance.now();
  if (nextScene.pointer && nextScene.pointerTime) {
    const elapsed = Math.max(1, now - nextScene.pointerTime);
    nextScene.pointerVelocity = {
      x: (next.x - nextScene.pointer.x) / elapsed,
      y: (next.y - nextScene.pointer.y) / elapsed,
    };
    nextScene.pointerSpeed = Math.hypot(nextScene.pointerVelocity.x, nextScene.pointerVelocity.y) * 1000;
    if (nextScene.pointerSpeed > 1650 && now - nextScene.lastBreakAt > 260) {
      nextScene.breakImpulse = true;
      nextScene.lastBreakAt = now;
    }
  }
  nextScene.pointer = next;
  nextScene.pointerTime = now;
}
function leaveNetworkPointer() {
  clearNetworkPointer(activeNetworkScene);
  activeNetworkScene = null;
}
function animateNetworks() {
  cancelAnimationFrame(networkFrame);
  main.removeEventListener("pointermove", handleNetworkPointer);
  main.removeEventListener("pointerleave", leaveNetworkPointer);
  activeNetworkScene = null;
  networkScenes.forEach((scene) => {
    scene.observer.disconnect();
    scene.visibilityObserver.disconnect();
    scene.canvas.remove();
  });
  networkScenes = [];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const surfaces = main.querySelectorAll(".hero, .summary, .panel, .tinted");
  for (const surface of surfaces) {
    const canvas = document.createElement("canvas");
    canvas.className = "surface-network";
    canvas.setAttribute("aria-hidden", "true");
    surface.classList.add("network-surface");
    surface.prepend(canvas);
    const context = canvas.getContext("2d");
    if (!context) {
      canvas.remove();
      continue;
    }
    const color = getComputedStyle(surface).backgroundColor.match(/[\d.]+/g)?.slice(0, 3).map(Number) || [255, 255, 255];
    const lightness = (Math.max(...color) + Math.min(...color)) / 2;
    const ink = lightness < 135 ? "255, 255, 255" : "11, 49, 70";
    const node = lightness < 135 ? "232, 195, 132" : "50, 104, 126";
    const points = [];
    const scene = {
      surface, canvas, context, points, observer: new ResizeObserver(resize),
      width: 0, height: 0, ratio: 1, visible: false, visibilityObserver: null, pointer: null, pointerSpeed: 0, pointerTime: 0,
      pointerVelocity: { x: 0, y: 0 }, lastBreakAt: 0,
      breakImpulse: false, leaving: false, leavePoint: null, ink, node,
      selected: null, nearestIndices: null, nearestDistances: null,
    };
    function resize() {
      const bounds = surface.getBoundingClientRect();
      scene.width = bounds.width;
      scene.height = bounds.height;
      scene.ratio = Math.min(devicePixelRatio || 1, 1.1);
      canvas.width = Math.round(scene.width * scene.ratio);
      canvas.height = Math.round(scene.height * scene.ratio);
      points.length = 0;
      const count = Math.max(8, Math.min(22, Math.round((scene.width * scene.height) / 36000)));
      for (let i = 0; i < count; i++) points.push({
        x: Math.random() * scene.width, y: Math.random() * scene.height,
        vx: (Math.random() - .5), vy: (Math.random() - .5),
        orbitRadius: 42 + Math.random() * 46, orbitDirection: Math.random() > .5 ? 1 : -1,
        orbitSpeed: .7 + Math.random() * .3,
        radius: Math.random() * 1.25 + 1, neighbors: 2 + (Math.random() > .55 ? 1 : 0),
        alpha: 1, attached: false, attachedFor: 0, attachedLimit: 0,
        detaching: false, detachedFor: 0, fadeDuration: 0, fadeFrom: 1,
      });
      scene.selected = new Uint8Array(count * count);
      scene.nearestIndices = new Int8Array(count * 3);
      scene.nearestDistances = new Float32Array(count * 3);
      networkSceneBySurface.set(surface, scene);
    }
    function detach(point, center = scene.pointer) {
      if (!point.attached || point.detaching) return;
      point.attached = false;
      point.detaching = true;
      point.detachedFor = 0;
      point.fadeDuration = 700 + Math.random() * 650;
      point.fadeFrom = point.alpha;
      point.trailAnchor = center ? { x: center.x, y: center.y } : null;
      const dx = center ? point.x - center.x : Math.random() - .5;
      const dy = center ? point.y - center.y : Math.random() - .5;
      const length = Math.hypot(dx, dy) || 1;
      const kick = .7 + Math.random() * .5;
      point.vx += dx / length * kick;
      point.vy += dy / length * kick;
    }
    function respawn(point) {
      point.x = Math.random() * scene.width;
      point.y = Math.random() * scene.height;
      point.vx = (Math.random() - .5);
      point.vy = (Math.random() - .5);
      point.orbitRadius = 42 + Math.random() * 46;
      point.orbitDirection = Math.random() > .5 ? 1 : -1;
      point.orbitSpeed = .7 + Math.random() * .3;
      point.alpha = 0;
      point.attached = false;
      point.attachedFor = 0;
      point.attachedLimit = 0;
      point.detaching = false;
      point.detachedFor = 0;
      point.fadeDuration = 0;
      point.fadeFrom = 1;
      point.trailAnchor = null;
    }
    scene.visibilityObserver = new IntersectionObserver(([entry]) => {
      scene.visible = entry.isIntersecting;
    }, { rootMargin: "80px" });
    scene.observer.observe(surface);
    scene.visibilityObserver.observe(surface);
    resize();
    networkScenes.push(scene);
  }
  main.addEventListener("pointermove", handleNetworkPointer, { passive: true });
  main.addEventListener("pointerleave", leaveNetworkPointer, { passive: true });
  let previousTime = 0;
  let nextFrameAt = 0;
  function draw(time = performance.now()) {
    if (time < nextFrameAt) {
      networkFrame = requestAnimationFrame(draw);
      return;
    }
    nextFrameAt = time + 1000 / 30;
    const frameScale = previousTime ? Math.min(3, (time - previousTime) / (1000 / 60)) : 1;
    previousTime = time;
    for (const scene of networkScenes) {
      const { context, canvas, points, width, height, ratio, pointer, ink, node } = scene;
      if (!scene.visible || !width || !height) continue;
      const deltaMs = frameScale * (1000 / 60);
      scene.pointerSpeed *= Math.exp(-deltaMs / 170);
      if (scene.leaving || scene.breakImpulse) {
        for (const point of points) {
          const behindCursor = pointer &&
            (point.x - pointer.x) * scene.pointerVelocity.x + (point.y - pointer.y) * scene.pointerVelocity.y < 0;
          if (point.attached && (scene.leaving || (behindCursor && Math.random() < .7))) {
            detach(point, scene.leaving ? scene.leavePoint : pointer);
          }
        }
        scene.leaving = false;
        scene.breakImpulse = false;
        scene.leavePoint = null;
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      for (const point of points) {
        if (!reduced) {
          point.vx += (Math.random() - .5) * .0325 * frameScale;
          point.vy += (Math.random() - .5) * .0325 * frameScale;
          point.vx *= Math.pow(.999, frameScale);
          point.vy *= Math.pow(.999, frameScale);
          let x = point.x + point.vx * frameScale;
          let y = point.y + point.vy * frameScale;
          if (point.detaching) {
            point.detachedFor += deltaMs;
            point.alpha = point.fadeFrom * Math.max(0, 1 - point.detachedFor / point.fadeDuration);
            if (point.detachedFor >= point.fadeDuration) {
              respawn(point);
              continue;
            }
          } else if (pointer) {
            const dx = pointer.x - x, dy = pointer.y - y, distance = Math.hypot(dx, dy);
            if ((distance < 260 || (point.attached && distance < 320)) && distance > 1) {
              if (!point.attached) {
                point.attached = true;
                point.attachedFor = 0;
                point.attachedLimit = 2600 + Math.random() * 1500;
              }
              point.attachedFor += deltaMs;
              point.alpha = Math.min(1, point.alpha + deltaMs / 420);
              const pull = 1 - Math.exp(-(frameScale * (1000 / 60)) / 230);
              const radius = Math.max(point.orbitRadius, distance + (point.orbitRadius - distance) * pull);
              const angle = Math.atan2(dy, dx) + point.orbitDirection * point.orbitSpeed * frameScale / 60;
              x = pointer.x + Math.cos(angle) * radius;
              y = pointer.y + Math.sin(angle) * radius;
              point.vx *= .68;
              point.vy *= .68;
              if (point.attachedFor >= point.attachedLimit) {
                point.x = x;
                point.y = y;
                detach(point, pointer);
              }
            } else {
              point.alpha = Math.min(1, point.alpha + deltaMs / 420);
              if (point.attached) {
                point.x = x;
                point.y = y;
                detach(point, pointer);
              }
            }
          } else {
            point.alpha = Math.min(1, point.alpha + deltaMs / 420);
            if (point.attached) {
              point.x = x;
              point.y = y;
              detach(point, null);
            }
          }
          point.x = x;
          point.y = y;
          if (point.x < 0 || point.x > width) point.vx *= -1;
          if (point.y < 0 || point.y > height) point.vy *= -1;
          point.x = Math.max(0, Math.min(width, point.x));
          point.y = Math.max(0, Math.min(height, point.y));
        }
      }
      const count = points.length;
      const { selected, nearestIndices, nearestDistances } = scene;
      selected.fill(0);
      nearestIndices.fill(-1);
      nearestDistances.fill(Infinity);
      for (let i = 0; i < count; i++) {
        const limit = points[i].neighbors;
        for (let j = 0; j < count; j++) {
          if (i === j) continue;
          const a = points[i], b = points[j];
          const dx = a.x - b.x, dy = a.y - b.y;
          const distanceSquared = dx * dx + dy * dy;
          if (distanceSquared >= 175 * 175 || Math.min(a.alpha, b.alpha) <= .04) continue;
          const distance = Math.sqrt(distanceSquared);
          for (let slot = 0; slot < limit; slot++) {
            const offset = i * 3 + slot;
            if (distance >= nearestDistances[offset]) continue;
            for (let shift = limit - 1; shift > slot; shift--) {
              const to = i * 3 + shift, from = to - 1;
              nearestDistances[to] = nearestDistances[from];
              nearestIndices[to] = nearestIndices[from];
            }
            nearestDistances[offset] = distance;
            nearestIndices[offset] = j;
            break;
          }
        }
        for (let slot = 0; slot < limit; slot++) {
          const neighbor = nearestIndices[i * 3 + slot];
          if (neighbor >= 0) selected[i * count + neighbor] = 1;
        }
      }
      for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) {
        if (!selected[i * count + j] && !selected[j * count + i]) continue;
        const source = points[i], target = points[j];
        const distance = Math.hypot(source.x - target.x, source.y - target.y);
        const opacity = (.035 + .16 * (1 - distance / 175)) * Math.min(source.alpha, target.alpha);
        context.strokeStyle = `rgba(${ink}, ${opacity})`;
        context.lineWidth = 1;
        context.beginPath(); context.moveTo(source.x, source.y); context.lineTo(target.x, target.y); context.stroke();
      }
      if (pointer) {
        for (const point of points) {
          if (!point.attached || point.detaching) continue;
          const distance = Math.hypot(point.x - pointer.x, point.y - pointer.y);
          if (distance > 280) continue;
          context.strokeStyle = `rgba(${ink}, ${(.08 + .2 * (1 - distance / 280)) * point.alpha})`;
          context.lineWidth = 1.15;
          context.beginPath(); context.moveTo(pointer.x, pointer.y); context.lineTo(point.x, point.y); context.stroke();
        }
        context.fillStyle = `rgba(${node}, .9)`;
        context.beginPath(); context.arc(pointer.x, pointer.y, 3, 0, 6.28); context.fill();
      }
      for (const point of points) {
        if (!point.detaching || !point.trailAnchor || point.alpha <= .01) continue;
        context.strokeStyle = `rgba(${ink}, ${.22 * point.alpha})`;
        context.lineWidth = 1.15;
        context.beginPath(); context.moveTo(point.trailAnchor.x, point.trailAnchor.y); context.lineTo(point.x, point.y); context.stroke();
      }
      for (const point of points) {
        if (point.alpha <= .01) continue;
        context.fillStyle = `rgba(${node}, ${.7 * point.alpha})`;
        context.beginPath(); context.arc(point.x, point.y, point.radius, 0, 6.28); context.fill();
      }
    }
    if (!reduced) networkFrame = requestAnimationFrame(draw);
  }
  draw();
}

function passwordField(name, label, current = false) {
  return `<label>${label}<input name="${name}" type="password" required maxlength="128"
    autocomplete="${current ? "current-password" : "new-password"}" ${current ? "" : 'minlength="12"'}></label>`;
}
function newPasswordFields() {
  return passwordField("newPassword", "New password") + passwordField("confirmPassword", "Confirm new password")
    + '<span class="small">Use at least 12 characters.</span>';
}
function profilePage() {
  main.innerHTML = heading("My profile") + `<div class="columns section">
    <section class="panel"><h2>Account details</h2><p>${escaped(user.email)}<br>${escaped(user.institution)}</p>
    <form class="fields" data-form="saveProfile"><label>Full name<input name="name" autocomplete="name" maxlength="120" required value="${attr(user.name)}"></label>
    <button class="btn">Save name</button></form></section>
    <section class="panel"><h2>Change password</h2><form class="fields" data-form="changePassword">
    ${passwordField("oldPassword", "Current password", true)}${newPasswordFields()}<button class="btn">Change password</button>
    </form></section></div><p role="status" id="account-status"></p>`;
}
function recoveryPage(page) {
  const stages = {
    forgot: ["Forgot password", "Enter your registered email address.", "forgotPassword",
      '<label>Email address<input name="email" type="email" required maxlength="254" autocomplete="email"></label>', "Send reset code"],
    "reset-code": ["Check your email", "If your email is registered, you’ll receive a six-digit code. Enter it here within 10 minutes.", "verifyReset",
      '<label>Reset code<input name="otp" type="text" required pattern="[0-9]{6}" maxlength="6" inputmode="numeric" autocomplete="one-time-code"></label>', "Verify code"],
    "new-password": ["Choose a new password", "Enter your new password twice to confirm it.", "resetPassword", newPasswordFields(), "Save new password"]
  };
  const [title, description, action, fields, button] = stages[page];
  main.innerHTML = `<section class="panel recovery"><h1>${title}</h1><p>${description}</p>
    <form class="fields" data-form="${action}">${fields}<button class="btn">${button}</button></form>
    <p><a href="#/login">Back to sign in</a>${page === "forgot" ? "" : ' · <a href="#/forgot">Request a new code</a>'}</p></section>`;
}
function landing(page) {
  const field = (name, label, type, auto, more = "") =>
    `<label>${label}<input name="${name}" type="${type}" autocomplete="${auto}" required ${more}></label>`;
  const isRegister = page === "register",
    verify = page === "verify";
  const title = verify
    ? "Verify your email"
    : isRegister
      ? "Create your account"
      : "Student sign in";
  const desc = verify
    ? "Enter the six-digit code sent to your email."
    : isRegister
      ? "Register with your university details to save your progress."
      : "Use your email address to continue your preparation.";
  const email = field(
    "email",
    "Email address",
    "email",
    isRegister || verify ? "email" : "username",
    `maxlength="254" value="${attr(pendingEmail)}"`,
  );
  const pass = `<div class="field"><label for="account-password">Password</label>
    <div class="password-control">
      <input id="account-password" name="password" type="password" required maxlength="128"
        autocomplete="${isRegister ? "new-password" : "current-password"}" autocapitalize="none" spellcheck="false"
        ${isRegister ? 'minlength="12" title="Use at least 12 characters"' : ""}>
      <button type="button" data-do="password-visibility" aria-controls="account-password" aria-label="Show password" title="Show password">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>
          <path class="eye-slash" d="M3 3l18 18"/>
        </svg>
      </button>
    </div></div>`;
  const fields = verify
    ? email +
      field(
        "otp",
        "Verification code",
        "text",
        "one-time-code",
        'inputmode="numeric" pattern="[0-9]{6}" maxlength="6"',
      )
    : isRegister
      ? field("name", "Full name", "text", "name", 'maxlength="100"') +
        email +
        `<div class="institution-search"><label for="institution">University/College</label>
          <input id="institution" name="institution" type="text" required maxlength="250" autocomplete="off"
            placeholder="Search by institution or campus" role="combobox" aria-autocomplete="list"
            aria-expanded="false" aria-controls="institution-list">
          <input type="hidden" name="shareInstitution" value="">
          <div id="institution-list" role="listbox" aria-label="Institutions" hidden></div></div>` +
        pass
      : email + pass;
  main.innerHTML = `<section class="landing"><div class="hero"><div class="hero-copy">${eyebrow("Computer Science · 2027")}<h1>NSCT <em>Preparation</em> Portal</h1><p>Practise by subject, build a degree-specific mock, and train for Part B prompt writing.</p><div class="actions">${btn("hec","HEC mock",true)}${btn("prompt","Prompt Studio",true)}</div></div><div class="deadline"><div class="deadline-date"><span>Preparation target</span><time datetime="${targetDate}">22 January 2027</time></div><p class="countdown-lead">Just</p><div class="countdown" role="timer" aria-label="Time until the preparation target">${["Days", "Hours", "Minutes", "Seconds"].map(label => `<span><b>00</b>${label}</span>`).join("")}</div><p class="countdown-trail">is remaining!</p><p class="countdown-note">Use each practice to prepare for your one exam attempt.</p>${!isRegister && !verify ? '<a class="btn hero-cta" href="#/register">Start now!</a>' : ""}</div></div><div class="panel auth"><h2>${title}</h2><p>${desc}</p><form class="fields" data-form="${verify ? "verify" : isRegister ? "register" : "login"}">${fields}${isRegister ? '<span class="small">Use at least 12 characters for your password.</span>' : ""}<button class="btn" type="submit">${verify ? "Verify and continue" : isRegister ? "Create account" : "Sign in"}</button></form>${verify ? '<p class="switch"><button class="btn alt" data-do="resend">Resend code</button></p>' : ""}<p class="switch">${isRegister || verify ? '<a class="link" href="#/login">Back to sign in</a>' : 'New to the portal? <a class="link" href="#/register">Create an account</a>'}</p>${!verify && !isRegister ? '<a class="small" href="#/verify">Verify an existing registration</a>' : ""}${verify ? "" : '<p><a class="link" href="#/forgot">Forgot password?</a></p>'}${page === "password-updated" ? '<p role="status">Password updated. Sign in with your new password.</p>' : ""}</div></section>${subjectTable()}`;
  if (isRegister) attachInstitutionSearch(main.querySelector(".institution-search"), api);
  startCountdown();
}
function attemptItem(a) {
  const label = a.completed ? "View report" : "Resume";
  const detail = a.completed
    ? `${Number(a.score)} / ${Number(a.size)} correct`
    : `${Number(a.answered)} / ${Number(a.size)} answered`;
  return `<div class="item"><div><h3>${Number(a.size)}-question ${a.paperType === "hec" ? ("HEC mock · " + escaped(a.programme)) : a.mode === "learn" ? "practice" : "exam"}</h3><div class="small">${escaped(day(a.createdAt))} · ${escaped(detail)}</div></div>${btn((a.completed ? "report/" : "attempt/") + code(a.id), label, true)}</div>`;
}
function dashboard(attempts) {
  const completed = attempts.filter((a) => a.completed),
    active = attempts.filter((a) => !a.completed);
  main.innerHTML = `<section class="summary">${eyebrow("Student dashboard · NSCT 2027")}<h1>Welcome, ${escaped(user.name.split(/\s+/)[0])}.</h1><p>Choose a timed HEC-format mock, build a topic paper, or practise writing a prompt.</p><div class="actions">${btn("hec", "HEC-format mock")}${btn("setup", "Build a topic paper", true)}${btn("prompt", "Prompt Studio", true)}</div></section><div class="columns section"><section class="panel"><h2>In progress</h2>${active.length ? active.map(attemptItem).join("") : '<p class="empty">Your unfinished papers will appear here.</p>'}</section><section class="tinted"><h2>Your performance</h2><div class="metrics"><div><b class="metric">${completed.length}</b><span>Completed</span></div><div><b class="metric">${completed.length ? Math.round((100 * completed.reduce((sum, a) => sum + Number(a.score), 0)) / completed.reduce((sum, a) => sum + Number(a.size), 0)) + "%" : "–"}</b><span>Accuracy</span></div></div>${btn("history", "View history", true)}</section></div>${subjectTable()}`;
}
function historyPage(attempts) {
  main.innerHTML =
    heading(
      "My history",
      "Resume an unfinished paper or open a completed report.",
    ) +
    `<section class="panel"><div class="between"><h2>Practice papers</h2>${btn("setup", "New paper")}</div>${attempts.length ? attempts.map(attemptItem).join("") : '<p class="empty">You haven’t started a paper yet.</p>'}</section>`;
}
function pick(name, value, label, checked = false, type = "radio") {
  return `<label class="pick"><input type="${type}" name="${name}" value="${attr(value)}"${checked ? " checked" : ""}>${escaped(label)}</label>`;
}
function setup(preset) {
  main.innerHTML =
    heading(
      "Build a practice paper",
      "Choose the subjects, length and feedback style for this attempt.",
    ) +
    `<div class="actions section">${btn("hec", "Choose an HEC-format mock", true)}</div><div class="columns section"><form class="panel" data-form="start"><fieldset><legend>Subjects</legend><div class="choices">${pick("scope", "all", "Combined paper", !preset)}${pick("scope", "selected", "Choose subjects", !!preset)}</div><div class="choices subject-picks" id="subjects" ${preset ? "" : "hidden"}>${[...subjects,...extraSubjects].map((s) => pick("subject", s.id, s.name, s.id === preset, "checkbox")).join("")}</div></fieldset><fieldset><legend>Paper length</legend><div class="choices">${[10, 20, 50, 100].map((n) => pick("size", n, n + " questions", n === 20)).join("")}</div></fieldset><fieldset><legend>Difficulty</legend><div class="choices difficulty-picks">${pick("difficulty", "moderate", "Moderate", true)}${pick("difficulty", "hard", "Hard")}</div></fieldset><fieldset><legend>Answer feedback</legend><div class="choices">${pick("mode", "learn", "Learning mode", true)}${pick("mode", "exam", "Exam mode")}</div><p class="hint" id="modeHint"></p></fieldset><p class="hint" id="capacity"></p><button class="btn" type="submit">Start paper</button></form><aside class="tinted"><div class="eyebrow">Paper blueprint</div><h2>Subject allocation</h2><p class="hint">Weights are scaled to the subjects in your paper.</p><div id="allocation"></div></aside></div>`;
  setupChange();
}
function setupChange() {
  const form = $("[data-form=start]");
  if (!form) return;
  const data = new FormData(form),
    all = data.get("scope") === "all",
    ids = data.getAll("subject");
  $("#subjects").hidden = all;
  const selected = all ? subjects : [...subjects,...extraSubjects].filter((s) => ids.includes(s.id));
  const weight = selected.reduce((sum, s) => sum + s.weight, 0),
    size = Number(data.get("size")),
    difficulty = data.get("difficulty");
  const rows = selected.map((s) => ({
    subject: s,
    count: Math.floor((size * s.weight) / weight),
    remainder: (size * s.weight) % weight,
  }));
  const remaining = size - rows.reduce((sum, row) => sum + row.count, 0);
  for (const row of [...rows]
    .sort((a, b) => b.remainder - a.remainder)
    .slice(0, remaining))
    row.count++;
  $("#allocation").innerHTML =
    rows
      .map(
        ({ subject, count }) =>
          `<div class="item"><span>${escaped(subject.name)}</span><b>${count} MCQs</b></div>`,
      )
      .join("") || '<p class="empty">Select at least one subject.</p>';
  $("#modeHint").textContent =
    data.get("mode") === "learn"
      ? "Each selection locks immediately and reveals feedback for every option."
      : "Change your selections until you submit. Answers and explanations appear in your report.";
  const shortage = rows.find(
    ({ subject, count }) =>
      Number.isFinite(subject.count) && (difficulty === "hard" ? subject.hardCount : subject.count) < count,
  );
  $("#capacity").textContent = shortage
    ? `${shortage.subject.name} has ${difficulty === "hard" ? shortage.subject.hardCount : shortage.subject.count} available questions for its ${shortage.count}-question allocation. Choose a shorter paper or include more subjects.`
    : "";
  form.querySelector("[type=submit]").disabled =
    !selected.length || Boolean(shortage);
}
function hecSetup() {
  const programmes = hec?.programmes?.length ? hec.programmes : Object.entries(PROGRAMMES).map(([code,p])=>({code,name:p.name,courses:Object.values(p.topics).map(name=>({name})),available:false}));
  const first = programmes.find(p=>p.available)?.code;
  main.innerHTML = `${heading("HEC-format mock", "Choose your degree programme. This is an independent practice simulation.", "NSCT 2027 · Exam practice")}
    <div class="columns"><form class="panel" data-form="start-hec">
      <fieldset><legend>Degree programme</legend><div class="hec-degrees"> ${programmes.map(p=>`<label class="hec-degree"><input name="programme" value="${attr(p.code)}" type="radio" required ${!p.available ? "disabled" : p.code===first ? "checked" : ""}><span><strong>${escaped(p.name)} (${escaped(p.code)})</strong><small>${p.courses.map(c=>escaped(c.name)).join(" · ")}</small>${p.available ? "" : '<small>Question bank in preparation</small>'}</span></label>`).join("")}</div></fieldset>
      <fieldset><legend>Paper format</legend><div class="choices">${pick("paperParts","full","Full mock: Part A + Part B",true)}${pick("paperParts","a","Part A only: HEC-length MCQs")}</div></fieldset>
      <p class="hint">Each attempt draws a new length from 50 to 70 questions. The timers start when you begin each part.</p>
      <button class="btn" type="submit" ${first ? "" : "disabled"}>Start Part A</button>
    </form><aside class="tinted"><h2>What to expect</h2><p><strong>Part A · 120 minutes:</strong> 75% shared Computing Core across 10 courses (7.5% each), plus 25% from your programme’s three domain courses (about 8.33% each). The selected programme controls only the domain section. Targets are rounded to whole questions. A 60-question mock has 45 core and 15 domain questions. One correct answer per question; no negative marking.</p><p><strong>Part B · 30 minutes:</strong> write a plain-text prompt for a scenario. Your writing receives a separate, unofficial practice score out of 100.</p><p><a href="${HEC_SOURCE}">Read HEC’s official framework</a></p></aside></div>`;
}
function beginClock(deadline, element, expired) {
  clearInterval(clockTimer);
  if (!Number.isFinite(deadline)) return;
  const tick = () => {
    if (!element?.isConnected) return clearInterval(clockTimer);
    element.textContent = timeLeft(deadline);
    if (Date.now() >= deadline) { clearInterval(clockTimer); expired?.(); }
  };
  clockTimer = setInterval(tick,1000);
  tick();
}
async function transitionAfterA(a) {
  attemptList = null;
  activeAttempt = a;
  reviewFilter = "all";
  if (fullMock(a) && !readWriting(a.id)?.assessment) go("hec-writing/" + code(a.id));
  else go("report/" + code(a.id));
}
function writingIntro(a, module) {
  const current = readWriting(a.id);
  if (current?.assessment) { go("report/" + code(a.id)); return; }
  if (current?.startedAt) { writingPage(a, module); return; }
  main.innerHTML = `${heading("Part B: prompt writing", "Read your scenario after starting. Write the prompt you would give an AI assistant, not the solution it should produce.", "NSCT 2027 · Full mock")}
    <section class="panel hec-hero"><h2>Ready for the final 30 minutes?</h2><p>Use plain text only. HEC gives 300–600 words as a guideline, not a scoring requirement. This practice tool keeps your text in this browser tab and sends nothing to an AI service.</p><div class="actions"><button id="startPartB" type="button" class="btn">Start Part B</button></div></section>`;
  $("#startPartB").addEventListener("click", () => {
    saveWriting(a.id,{startedAt:Date.now(),text:""});
    writingPage(a,module);
  });
}
function writingPage(a, module) {
  const entry = readWriting(a.id);
  const scenario = module.pickPromptScenario(a.id);
  const deadline = entry.startedAt + PART_B_MS;
  main.innerHTML = `${heading("Part B: prompt writing", "", "Timed mock · 30 minutes")}
  <section class="panel hec-writing"><div class="between"><h2>${escaped(scenario.title)}</h2><strong id="hecClock" class="hec-time" aria-label="Time remaining"></strong></div>
  <p>${escaped(scenario.context)}</p><label for="partBText">Write your prompt</label><textarea id="partBText" maxlength="12000" spellcheck="false" autocomplete="off"></textarea>
  <div class="between"><p id="hecWordCount" class="hint"></p><button class="btn" id="submitPartB" type="button">Submit Part B</button></div></section>`;
  const input = $("#partBText");
  const update = () => {entry.text = input.value; $("#hecWordCount").textContent = `${entry.text.trim().split(/\s+/).filter(Boolean).length} words`;saveWriting(a.id,entry);};
  const finish = () => {
    if (readWriting(a.id)?.assessment) return;
    const result = module.assessPrompt(input.value,scenario);
    saveWriting(a.id,{assessment:result});
    go("report/" + code(a.id));
  };
  input.value=entry.text;
  input.addEventListener("input",update);
  $("#submitPartB").addEventListener("click", () => {if(confirm("Submit your prompt and see the practice results?")) finish();});
  update();
  beginClock(deadline,$("#hecClock"),finish);
}
const qurl = (a, i) => `attempt/${code(a.id)}/${i + 1}`;
// Historical papers may store the worked solution in several answer slots.
function explanationNotes(q) {
  const reasons = (q.explanations || []).map(text => (text || "").trim());
  const normalize = text => text.toLowerCase().replace(/\s+/g, " ").trim();
  const main = reasons[q.correct] || "";
  const shared = normalize(main);
  const notes = main && !/^The source identifies /i.test(main) ? [[q.correct, main]] : [];
  const normalized = reasons.map(normalize);
  for (const [i, reason] of reasons.entries()) {
    const text = normalized[i];
    if (i === q.correct || !text || (shared && (shared.includes(text) || text.includes(shared)))) continue;
    if (normalized.indexOf(text) !== normalized.lastIndexOf(text)) continue;
    notes.push([i, reason]);
  }
  return notes;
}
function feedback(q) {
  if (!Number.isInteger(q.correct)) return "";
  const right = q.choice === q.correct;
  return `<div class="feedback"><span class="badge ${right ? "good" : "bad"}">${right ? "Correct answer" : "Incorrect answer"}</span><p><strong>Correct choice ${labels[q.correct]}.</strong> ${escaped(q.options[q.correct])}</p>${explanationNotes(q).map(([i, reason]) => i === q.correct ? `<p>${escaped(reason)}</p>` : `<p><strong>${labels[i]}. ${escaped(q.options[i])}</strong><br>${escaped(reason)}</p>`).join("")}</div>`;
}
function exam(a, index) {
  activeQuestion = index;
  const q = a.questions[index], isHec = a.paperType === "hec",
    deadline = Date.parse(a.deadlineAt || a.createdAt) + (a.deadlineAt ? 0 : PART_A_MS),
    timedOut = isHec && Number.isFinite(deadline) && Date.now() >= deadline,
    locked = timedOut || (a.mode === "learn" && q.choice !== null);
  const answerStatus = locked
    ? "Answer saved and locked"
    : q.choice !== null
      ? "Answer saved · You can change your choice"
      : a.mode === "learn"
        ? "Select an option to lock your answer."
        : "Select an option. You can revise it before submitting.";
  main.innerHTML = `<div class="bar heading"><div>${eyebrow(isHec ? "HEC-format mock · " + a.programme : modeName(a.mode))}<h1>${isHec ? "Part A: Multiple-choice questions" : "Practice paper"}</h1>${isHec ? '<p id="hecClock" class="hec-time" aria-label="Time remaining"></p>' : ""}</div>${btn("", "Save & return", true)}</div><div class="exam-grid"><section class="panel"><div class="between"><b>Question ${index + 1} of ${a.size}</b><span class="small">${isHec ? (q.section === "domain" ? "Section II · " : "Section I · ") : ""}${escaped(subjectName(q.subject,isHec))}</span></div><h2 class="question">${escaped(q.stem)}</h2><p class="hint">${answerStatus}</p><div class="opts">${q.options
    .map((option, i) => {
      const cls =
        locked && q.correct === i
          ? "right"
          : locked && q.choice === i
            ? "wrong"
            : q.choice === i
              ? "selected"
              : "";
      return `<button class="option ${cls}" data-choice="${i}" ${locked ? "disabled" : ""} aria-pressed="${q.choice === i}"><span class="letter">${labels[i]}</span><span>${escaped(option)}</span></button>`;
    })
    .join(
      "",
    )}</div>${feedback(q)}<div class="actions examnav">${index > 0 ? btn(qurl(a, index - 1), "Previous", true) : ""}${index + 1 < a.size ? btn(qurl(a, index + 1), "Next question") : ""}${isHec || a.answered === a.size ? `<button class="btn" data-do="finish">${isHec ? "Submit Part A" : "Submit paper"}</button>` : ""}</div></section><aside class="tinted"><h2>Question map</h2><p class="hint">${Number(a.answered)} of ${Number(a.size)} answered</p><progress max="${a.size}" value="${a.answered}" aria-label="Questions answered"></progress><div class="map">${a.questions.map((item, i) => `<a href="#/${qurl(a, i)}" class="${item.choice !== null ? "done" : ""}" ${i === index ? 'aria-current="step"' : ""} aria-label="Question ${i + 1}, ${item.choice !== null ? "answered" : "unanswered"}">${i + 1}</a>`).join("")}</div>${a.answered < a.size ? (isHec ? '<p class="small">Unanswered questions count as zero. There is no deduction for a wrong answer.</p>' : '<p class="small">Answer every question to submit the paper.</p>') : ""}</aside></div>`;
  if (isHec) beginClock(deadline,$("#hecClock"), () => {
    if (expirySubmission === a.id) return;
    expirySubmission=a.id;
    for (const option of main.querySelectorAll("[data-choice]")) option.disabled=true;
    setTimeout(() => {
      if (activeAttempt?.id !== a.id || activeAttempt.completed || route()[0] !== "attempt") return;
      run(async () => transitionAfterA((await api("finish",{id:a.id})).attempt)).finally(()=>{expirySubmission=null;});
    }, 150);
  });
}
function report(a, adminView = false) {
  const by = new Map();
  for (const q of a.questions) {
    const r = by.get(q.subject) || { right: 0, count: 0 };
    r.count++;
    r.right += Number(q.choice === q.correct);
    by.set(q.subject, r);
  }
  const sorted = [...by].sort(
    (a, b) => a[1].right / a[1].count - b[1].right / b[1].count,
  );
  const weak = sorted[0]?.[0];
  main.innerHTML = `<section class="summary">${eyebrow("Completed paper · " + day(a.completedAt || a.createdAt))}<h1>${adminView ? "Student result" : "Your result"}</h1><div class="metric">${Number(a.score)} / ${Number(a.size)}</div><p>${Math.round((100 * a.score) / a.size)}% correct · ${escaped(modeName(a.mode))} · ${escaped(adminView ? a.studentName : user.name)}</p>${adminView ? `<p>Started ${escaped(stamp(a.createdAt))} · Completed ${escaped(stamp(a.completedAt))}</p>` : ""}</section><div class="actions section noprint">${adminView ? btn("admin-student/" + code(a.studentId), "Back to student activity", true) : btn("setup", "New randomized paper")}<button class="btn alt" data-do="csv">Download CSV</button><button class="btn alt" data-do="print">Print / Save PDF</button></div><div class="report-grid section"><section class="panel"><h2>Subject performance</h2>${sorted.map(([id, r]) => `<div class="item"><span>${escaped(subjectName(id))}</span><strong>${r.right} / ${r.count}</strong></div>`).join("")}</section><aside class="tinted"><h2>${adminView ? "Performance summary" : "Study next"}</h2>${adminView ? `<p class="hint">${a.score === a.size ? "All questions were answered correctly." : `Lowest subject accuracy: ${escaped(subjectName(weak))}.`}</p>` : weak && a.score < a.size ? `<p class="hint">Your lowest accuracy in this paper was in ${escaped(subjectName(weak))}.</p>${btn("setup/" + code(weak), "Practice this subject", true)}` : '<p class="hint">You answered every question correctly. Try another paper for fresh practice.</p>'}</aside></div><section class="section panel"><div class="between"><h2>Answer review</h2><label class="small noprint">Show <select id="reviewFilter">${[
    ["all", "All questions"],
    ["incorrect", "Incorrect"],
    ["correct", "Correct"],
  ]
    .map(
      ([v, l]) =>
        `<option value="${v}" ${v === reviewFilter ? "selected" : ""}>${l}</option>`,
    )
    .join("")}</select></label></div><div id="reviewList"></div></section>`;
  reviewList(a);
}
function reviewList(a, print = false) {
  const html = a.questions
    .map((q, i) => {
      const right = q.choice === q.correct;
      if (
        !print &&
        ((reviewFilter === "correct" && !right) ||
          (reviewFilter === "incorrect" && right))
      )
        return "";
      return `<details class="reviewentry"${print ? " open" : ""}><summary>Q${i + 1} · <span class="badge ${right ? "good" : "bad"}">${right ? "Correct" : "Incorrect"}</span> ${escaped(q.stem)}</summary><div class="reviewbody"><p>${escaped(subjectName(q.subject))} · Your choice ${labels[q.choice] || "—"}</p>${feedback(q)}</div></details>`;
    })
    .join("");
  $("#reviewList").innerHTML =
    html || '<p class="empty">No answers match this filter.</p>';
}
function downloadCsv(a) {
  const lines = [
    [
      "Question",
      "Subject",
      "Question text",
      "Your answer",
      "Correct answer",
      "Result",
      "Option explanations",
    ],
  ];
  a.questions.forEach((q, i) =>
    lines.push([
      i + 1,
      subjectName(q.subject),
      q.stem,
      q.options[q.choice],
      q.options[q.correct],
      q.choice === q.correct ? "Correct" : "Incorrect",
      explanationNotes(q).map(([i, reason]) => `${q.options[i]} — ${reason}`).join("\n"),
    ]),
  );
  const cell = (v) => {
    const s = String(v ?? "");
    return (
      '"' +
      (/^\s*[=+\-@\t\r]/.test(s) ? "'" : "") +
      s.replaceAll('"', '""') +
      '"'
    );
  };
  const url = URL.createObjectURL(
    new Blob(
      ["\ufeff", lines.map((row) => row.map(cell).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8;" },
    ),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = `NSCT-result-${a.id}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function adminStudent({ student, attempts }) {
  const completed = attempts.filter((a) => a.completed);
  const title = escaped(student.name);
  main.innerHTML = `<div class="noprint">${btn("admin", "Back to administration", true)}</div><section class="summary section">${eyebrow("Student activity")}<h1>${title}</h1><p>${escaped(student.email)}${student.institution ? " · " + escaped(student.institution) : ""}</p><p>Last active ${escaped(stamp(student.lastActiveAt))}</p></section><section class="panel section"><h2>Practice history</h2><div class="metrics"><div><b class="metric">${attempts.length}</b><span>Papers started</span></div><div><b class="metric">${completed.length}</b><span>Completed</span></div></div>${attempts.map((a) => `<article class="item"><div><h3>${Number(a.size)}-question ${a.mode === "learn" ? "practice" : "exam"}</h3><p>${a.completed ? `${Number(a.score)} / ${Number(a.size)} correct` : `${Number(a.answered)} / ${Number(a.size)} answered`}</p><div class="small">Started ${escaped(stamp(a.createdAt))}<br>${a.completed ? "Completed" : "Updated"} ${escaped(stamp(a.completedAt || a.updatedAt))}</div></div>${btn("admin-attempt/" + code(a.id), a.completed ? "View result" : "View progress", true)}</article>`).join("") || '<p class="empty">This student has not started any papers.</p>'}</section>`;
}
function adminPaper(a) {
  if (a.completed) {
    report(a, true);
    return;
  }
  main.innerHTML = `<div class="noprint">${btn("admin-student/" + code(a.studentId), "Back to student activity", true)}</div><section class="summary section">${eyebrow("In-progress paper")}<h1>${escaped(a.studentName)}</h1><p>${escaped(modeName(a.mode))} · ${Number(a.answered)} of ${Number(a.size)} questions answered</p></section><section class="panel section"><h2>Attempt activity</h2><div class="item"><strong>Started</strong><span>${escaped(stamp(a.createdAt))}</span></div><div class="item"><strong>Last updated</strong><span>${escaped(stamp(a.updatedAt))}</span></div><div class="item"><strong>Subjects</strong><span>${a.subjects.map((s) => escaped(subjectName(s))).join(", ")}</span></div><div class="section"><h3>Question progress</h3>${a.questions.map((q, i) => `<details><summary>Q${i + 1} · ${q.choice === null ? "Unanswered" : "Answered"} · ${escaped(subjectName(q.subject))}</summary><p>${escaped(q.stem)}</p>${q.choice !== null ? `<p>Selected ${labels[q.choice]}. ${escaped(q.options[q.choice])}</p>` : ""}</details>`).join("")}</div></section>`;
}
function administrator(data) {
  adminData = data;
  adminPage = 0;
  main.innerHTML =
    heading(
      "Administration",
      "Review student activity and manage the questions available for new papers.",
    ) +
    `<section class="panel"><h2>Student activity</h2><div class="metrics"><div><b class="metric">${Number(data.totalStudents)}</b><span>Students</span></div><div><b class="metric">${Number(data.totalAttempts)}</b><span>Papers started</span></div></div><div class="tablewrap"><table><thead><tr><th>Name</th><th>Email</th><th>University/College</th><th>Attempts</th><th>Last active</th></tr></thead><tbody>${data.students.map((s) => `<tr><td><a href="#/admin-student/${code(s.id)}">${escaped(s.name)}</a></td><td>${escaped(s.email)}</td><td>${escaped(s.institution || "Not provided")}</td><td>${Number(s.attempts)}</td><td>${escaped(stamp(s.lastActiveAt))}</td></tr>`).join("")}</tbody></table></div></section><section class="section panel"><h2>Question bank</h2><div class="choices section"><label class="field">Search questions<input id="bankSearch" type="search"></label><label class="field">Subject<select id="bankSubject"><option value="">All subjects</option>${subjects.map((s) => `<option value="${attr(s.id)}">${escaped(s.name)}</option>`).join("")}</select></label></div><div id="bankResults"></div></section>`;
  bankResults();
}
function bankResults() {
  const term = $("#bankSearch").value.trim().toLowerCase(),
    sub = $("#bankSubject").value;
  const rows = adminData.questions.filter(
    (q) =>
      (!sub || q.subject === sub) &&
      (!term ||
        q.stem.toLowerCase().includes(term) ||
        String(q.id).toLowerCase().includes(term)),
  );
  const count = Math.ceil(rows.length / 20);
  adminPage = Math.max(0, Math.min(adminPage, count - 1));
  $("#bankResults").innerHTML =
    `<p class="hint">${rows.length} matching questions</p>${rows
      .slice(adminPage * 20, adminPage * 20 + 20)
      .map(
        (q) =>
          `<div class="item"><div class="adminq"><span class="small">${escaped(subjectName(q.subject))} · ${q.disabled ? "Disabled" : "Available"}</span><p>${escaped(q.stem)}</p></div><button class="btn alt" data-toggle="${attr(q.id)}">${q.disabled ? "Enable" : "Disable"}</button></div>`,
      )
      .join(
        "",
      )}${count > 1 ? `<div class="actions section"><button class="btn alt" data-page="-1" ${adminPage === 0 ? "disabled" : ""}>Previous</button><span>Page ${adminPage + 1} of ${count}</span><button class="btn alt" data-page="1" ${adminPage + 1 === count ? "disabled" : ""}>Next</button></div>` : ""}`;
}
async function render() {
  clearInterval(countdownInterval);
  const turn = ++revision;
  const [page, id, n] = route();
  warn("");
  try {
    if (closeStudio) {closeStudio();closeStudio=null;}
    clearInterval(clockTimer);
    if (["about","prompt","prompt-practice"].includes(page)) {
      navigation(page);
      const identityUpdate = authReady ? Promise.resolve() : identity().then(() => { if(turn===revision) navigation(page); }).catch(()=>{});
      if (page === "about") {
        const content = await prepareAbout();
        if(turn===revision) mountAbout(main,content);
      } else {
        const module = await studio();
        if(turn!==revision) return;
        main.innerHTML = `${heading("Prompt Studio","Build an example step by step, or write your own prompt against the clock.","NSCT 2027 · Part B practice")}<div class="actions section">${btn("prompt","Learn with blocks",page==="prompt-practice")}${btn("prompt-practice","Timed writing practice",page==="prompt")}</div><div class="section" id="promptStudio"></div>`;
        closeStudio = module.mountPromptStudio($("#promptStudio"),{mode:page==="prompt-practice" ? "practice" : "train"});
      }
      void identityUpdate;
      return;
    }
    if (!authReady) await identity();
    if (turn !== revision) return;
    navigation(page);
      if (page === "syllabus") {
      syllabus();
      return;
    }
    if (!user) {
      if (page === "hec") { main.innerHTML = heading("HEC-format mock", "Sign in to save your timed mock and results.") + btn("login","Sign in") + " " + btn("register","Create an account",true); return; }
      if (["forgot", "reset-code", "new-password"].includes(page)) { recoveryPage(page); return; }
      landing(page);
      return;
    }
    if (!["attempt","report","hec-writing"].includes(page)) activeAttempt = null;
    if (page === "profile") { profilePage(); return; }
    if (page === "hec") { hecSetup(); return; }
    if (page === "setup") {
      setup(id);
      return;
    }
    if (
      ["admin", "admin-student", "admin-attempt"].includes(page) &&
      !user.admin
    ) {
      main.innerHTML =
        heading("Administrator access required") + btn("", "Back to dashboard");
      return;
    }
    if (page === "admin-student") {
      const data = await api("adminStudent", { id });
      if (turn === revision) adminStudent(data);
      return;
    }
    if (page === "admin-attempt") {
      const data = await api("adminAttempt", { id });
      if (turn === revision) {
        activeAttempt = data.attempt;
        adminPaper(activeAttempt);
      }
      return;
    }
    if (page === "admin" && user.admin) {
      const data = await api("admin");
      if (turn === revision) administrator(data);
      return;
    }
    if (["attempt","report","hec-writing"].includes(page) && id) {
      const a =
        activeAttempt?.id === id && !activeAttempt.studentId
          ? activeAttempt
          : (await api("get", { id })).attempt;
      if (turn !== revision) return;
      activeAttempt = a;
      if (a.completed) {
        if (fullMock(a) && !readWriting(a.id)?.assessment) {
          if (page !== "hec-writing") history.replaceState(null,"","#/hec-writing/" + code(id));
          const module = await studio();
          if (turn === revision) writingIntro(a,module);
          return;
        }
        if (page !== "report")
          history.replaceState(null, "", "#/report/" + code(id));
        report(a);
        if (a.paperType === "hec") {
          const module = await studio();
          if (turn === revision) {
            const assessment=readWriting(a.id)?.assessment;
            const sections=a.sections || [];
            const summary=sections.map(x=>`<div><strong>${escaped(x.label)}</strong>${Number(x.score)} / ${Number(x.count)} (${x.count ? Math.round(Number(x.score) * 100 / Number(x.count)) : 0}%)</div>`).join("");
            main.querySelector(".summary").insertAdjacentHTML("afterend",`<section class="panel section"><h2>HEC mock scores</h2><div class="hec-results">${summary}<div><strong>Part B · prompt writing</strong>${assessment ? Number(assessment.score) + " / 100 (practice)" : "Not attempted"}</div></div></section>${assessment ? `<section class="section ps-studio">${module.renderPromptAssessment(assessment)}</section>` : ""}`);
          }
        }
      } else {
        const firstOpen = a.questions.findIndex((q) => q.choice === null),
          asked = Number(n);
        const i = Math.min(
          a.size - 1,
          Math.max(
            0,
            Number.isInteger(asked) && asked > 0 ? asked - 1 : firstOpen,
          ),
        );
        if (page !== "attempt" || !n)
          history.replaceState(null, "", "#/" + qurl(a, i));
        exam(a, i);
      }
      return;
    }
    const { attempts } = attemptList || await api("list");
    if (turn === revision) attemptList = { attempts };
    if (turn !== revision) return;
    if (page === "history") historyPage(attempts);
    else {
      if (page) history.replaceState(null, "", "#/");
      navigation("");
      dashboard(attempts);
    }
  } catch (error) {
    if (turn !== revision) return;
    if (!user || error.status === 401) {
      user = null;
      activeAttempt = null;
      navigation(page);
      landing(page);
    } else {
      main.innerHTML = `<section class="panel"><h1>Unable to open this page</h1><div class="actions section"><button class="btn" data-do="retry">Try again</button>${btn("", "Dashboard", true)}</div></section>`;
    }
    warn(error.message);
  } finally {
    document.body.classList.remove("booting");
  }
}
async function run(task, element) {
  if (busy) return;
  busy = true;
  warn("");
  if (element) element.disabled = true;
  try {
    await task();
  } catch (error) {
    if (error.status === 410 && route()[0] === "verify") {
      go("register");
      return;
    }
    warn(error.message);
    if (error.status === 401 && user) {
      user = null;
      activeAttempt = null;
      adminData = null;
      navigation("login");
      landing("login");
    }
  } finally {
    busy = false;
    if (element?.isConnected) element.disabled = false;
  }
}
document.addEventListener("submit", (event) => {
  const form = event.target.closest("form[data-form]");
  if (!form) return;
  event.preventDefault();
  const data = new FormData(form),
    values = Object.fromEntries(data);
  const action = form.dataset.form;
  run(async () => {
    if (action === "start-hec") {
      const result=await api("start",{paperType:"hec",programme:values.programme,includeWriting:values.paperParts==="full"});
      activeAttempt=result.attempt;
      attemptList=null;
      go(qurl(activeAttempt,0));
      return;
    }
    if (action === "start") {
      const result = await api("start", {
          size: Number(values.size),
          difficulty: values.difficulty,
        mode: values.mode,
        subjects:
          values.scope === "all"
            ? subjects.map((s) => s.id)
            : data.getAll("subject"),
      });
      activeAttempt = result.attempt;
      attemptList = null;
      go(qurl(activeAttempt, 0));
      return;
    }
    if (values.newPassword !== values.confirmPassword) throw new Error("The new passwords do not match.");
    await api(action, values);
    if (action === "forgotPassword") { go("reset-code"); return; }
    if (action === "verifyReset") { go("new-password"); return; }
    if (action === "resetPassword") { go("password-updated"); return; }
    if (action === "changePassword" || action === "saveProfile") {
      if (action === "saveProfile") user.name = values.name.trim();
      profilePage();
      $("#account-status").textContent = action === "saveProfile" ? "Name saved." : "Password updated.";
      return;
    }
    if (action === "register") {
      pendingEmail = values.email;
      go("verify");
      return;
    }
    attemptList=null;
    await identity();
    pendingEmail = "";
    if (location.hash === "#/") await render();
    else go("");
  }, event.submitter);
});
document.addEventListener("click", (event) => {
  const el = event.target.closest("button");
  if (!el || el.disabled || (el.type === "submit" && el.form)) return;
  const { choice, toggle, page, do: action } = el.dataset;
  if (action === "password-visibility") {
    const input = el.form.elements.namedItem("password");
    const reveal = input.type === "password";
    input.type = reveal ? "text" : "password";
    el.title = reveal ? "Hide password" : "Show password";
    el.setAttribute("aria-label", el.title);
    return;
  }
  if (page) {
    adminPage += Number(page);
    bankResults();
    return;
  }
  if (action === "print") {
    window.print();
    return;
  }
  if (action === "csv") {
    downloadCsv(activeAttempt);
    return;
  }
  if (action === "retry") {
    render();
    return;
  }
  if (choice === undefined && toggle === undefined && !action) return;
  run(async () => {
    if (choice !== undefined) {
      const i = activeQuestion,
        id = activeAttempt.id,
        turn = revision;
      const { attempt } = await api("answer", {
        id,
        index: i,
        choice: Number(choice),
      });
      attemptList=null;
      if (activeAttempt?.id === id && !activeAttempt.studentId) activeAttempt = attempt;
      if (turn === revision) exam(attempt, i);
      else if (route()[0] === "attempt" && route()[1] === id) await render();
    } else if (toggle !== undefined) {
      const q = adminData.questions.find((q) => String(q.id) === toggle),
        disabled = !q.disabled;
      await api("toggle", { id: q.id, disabled });
      q.disabled = disabled;
      if ($("#bankResults")) bankResults();
    } else if (action === "logout") {
      await api("logout");
      attemptList=null;
      user = null;
      activeAttempt = null;
      adminData = null;
      pendingEmail = "";
      authReady = false;
      if (location.hash === "#/login") await render();
      else go("login");
    } else if (action === "resend") {
      const email = $("input[name=email]");
      if (!email.reportValidity()) return;
      await api("resend", { email: email.value });
      pendingEmail = email.value;
      warn("Check your inbox for your verification code.");
    } else if (action === "finish") {
      const isHec=activeAttempt.paperType==="hec";
      if (!confirm(isHec ? "Submit Part A? You cannot change these answers afterwards." : "Submit this paper and see your final report?")) return;
      const { attempt } = await api("finish", { id: activeAttempt.id });
      await transitionAfterA(attempt);
    }
  }, el);
});
document.addEventListener("change", (event) => {
  if (event.target.closest("[data-form=start]")) setupChange();
  if (event.target.id === "reviewFilter") {
    reviewFilter = event.target.value;
    reviewList(activeAttempt);
  }
  if (event.target.id === "bankSubject") {
    adminPage = 0;
    bankResults();
  }
});
document.addEventListener("input", (event) => {
  if (event.target.id === "bankSearch") {
    adminPage = 0;
    bankResults();
  }
});
window.addEventListener("keydown", (e) => {
  if (
    route()[0] !== "attempt" ||
    !activeAttempt ||
    busy ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey ||
    e.shiftKey
  )
    return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  if (/^[1-4]$/.test(e.key)) {
    const el = $(`[data-choice="${Number(e.key) - 1}"]`);
    if (el && !el.disabled) {
      e.preventDefault();
      el.click();
    }
  } else if (
    e.key === "ArrowRight" &&
    activeQuestion + 1 < activeAttempt.size
  ) {
    e.preventDefault();
    go(qurl(activeAttempt, activeQuestion + 1));
  } else if (e.key === "ArrowLeft" && activeQuestion > 0) {
    e.preventDefault();
    go(qurl(activeAttempt, activeQuestion - 1));
  }
});
window.addEventListener("beforeprint", () => {
  if ($("#reviewList")) reviewList(activeAttempt, true);
});
window.addEventListener("afterprint", () => {
  if ($("#reviewList")) reviewList(activeAttempt);
});
window.addEventListener("hashchange", async () => {
  await render();
  window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    authReady = false;
    activeAttempt = null;
    adminData = null;
    attemptList = null;
    render();
  }
});
document.body.classList.add("booting");
render();
if (typeof requestIdleCallback === "function") requestIdleCallback(() => prepareAbout().catch(() => {}));

document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  main.focus();
});
