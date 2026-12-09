const visual = document.getElementById("visual");
const orbWrap = document.getElementById("orbWrap");
const scan = document.getElementById("scan");
const editBio = document.getElementById("editBio");
const editableFields = document.querySelectorAll("[data-editable]");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const exploreRoom = document.getElementById("exploreRoom");
const roomViewport = document.getElementById("roomViewport");
const roomWorld = document.getElementById("roomWorld");
const roomReadout = document.getElementById("roomReadout");
const closeRoom = document.getElementById("closeRoom");
const touchControls = document.getElementById("touchControls");
const studentIdentities = document.getElementById("studentIdentities");
const identityCardLabels = document.querySelectorAll(".data-card .card-label");
const identityCardValues = document.querySelectorAll(".data-card .card-value");

const uploadPhotoBtn = document.getElementById("uploadPhotoBtn");
const photoInput = document.getElementById("photoInput");
const profilePhoto = document.getElementById("profilePhoto");
const defaultPortrait = document.getElementById("defaultPortrait");
const downloadBtn = document.getElementById("downloadBtn");
const resetBioBtn = document.getElementById("resetBioBtn");
const navSekolah = document.getElementById("navSekolah");
const jumpToSchool = document.getElementById("jumpToSchool");
const navLinks = document.querySelectorAll(".topbar nav a");
const homeExploreBtn = document.getElementById("homeExploreBtn");

const STORAGE_KEY_BIO = "sif_student_biodata_v1";
const STORAGE_KEY_PHOTO = "sif_student_photo_v1";

const pressedKeys = new Set();
const camera = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
let roomFrame = 0;
let lastFrameTime = 0;
let previousFocus = null;
let previousOverflow = "";
let lookPointer = null;
let lastPointerX = 0;
let lastPointerY = 0;

// === 1. PENYIMPANAN OTOMATIS (LOCALSTORAGE) ===
function saveBiodata() {
  const data = {};
  editableFields.forEach((field) => {
    const key = field.dataset.field;
    const text = field.textContent.trim();
    data[key] = text === field.dataset.placeholder ? "" : text;
  });
  localStorage.setItem(STORAGE_KEY_BIO, JSON.stringify(data));
}

function loadBiodata() {
  const saved = localStorage.getItem(STORAGE_KEY_BIO);
  if (saved) {
    try {
      const data = JSON.parse(saved);
      editableFields.forEach((field) => {
        const key = field.dataset.field;
        field.textContent = data[key] ? data[key] : field.dataset.placeholder;
      });
    } catch (e) {
      console.error("Gagal memuat biodata tersimpan:", e);
    }
  }

  const savedPhoto = localStorage.getItem(STORAGE_KEY_PHOTO);
  if (savedPhoto) {
    profilePhoto.src = savedPhoto;
    profilePhoto.hidden = false;
    defaultPortrait.hidden = true;
  }

  updateStudentIdentities();
}

// === 2. UPLOAD & KOMPRESI FOTO PROFIL ===
uploadPhotoBtn.addEventListener("click", () => photoInput.click());

photoInput.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const size = 400;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");

      const minSide = Math.min(img.width, img.height);
      const sx = (img.width - minSide) / 2;
      const sy = (img.height - minSide) / 2;
      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

      const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.85);
      profilePhoto.src = compressedDataUrl;
      profilePhoto.hidden = false;
      defaultPortrait.hidden = true;

      try {
        localStorage.setItem(STORAGE_KEY_PHOTO, compressedDataUrl);
      } catch (err) {
        alert("Ukuran foto terlalu besar untuk disimpan permanen, namun tetap tampil sementara.");
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
});

// === 3. UNDUH KARTU BIODATA SEBAGAI PNG ===
downloadBtn.addEventListener("click", async () => {
  if (typeof html2canvas === "undefined") {
    alert("Library ekspor sedang dimuat, coba klik lagi beberapa detik lagi.");
    return;
  }

  if (editBio.getAttribute("aria-pressed") === "true") {
    editBio.click();
  }

  const originalText = downloadBtn.textContent;
  downloadBtn.textContent = "⏳ Memproses...";
  downloadBtn.disabled = true;

  try {
    const captureArea = document.getElementById("captureArea");
    const canvas = await html2canvas(captureArea, {
      backgroundColor: "#06101a",
      scale: 2,
      useCORS: true
    });

    const link = document.createElement("a");
    const studentName = editableFields[0].textContent.trim();
    const fileName = studentName && studentName !== editableFields[0].dataset.placeholder
      ? `Kartu-ID-${studentName.replace(/\s+/g, "-")}.png`
      : "Kartu-Biodata-SMK-IT-IF.png";

    link.download = fileName;
    link.href = canvas.toDataURL("image/png");
    link.click();
  } catch (error) {
    console.error("Gagal mengekspor kartu:", error);
    alert("Terjadi kesalahan saat menyimpan gambar kartu.");
  } finally {
    downloadBtn.textContent = originalText;
    downloadBtn.disabled = false;
  }
});

// === 4. RESET BIODATA ===
resetBioBtn.addEventListener("click", () => {
  if (!confirm("Yakin ingin menghapus semua isi biodata dan foto profil?")) return;

  localStorage.removeItem(STORAGE_KEY_BIO);
  localStorage.removeItem(STORAGE_KEY_PHOTO);

  editableFields.forEach((field) => {
    field.textContent = field.dataset.placeholder;
  });

  profilePhoto.hidden = true;
  profilePhoto.removeAttribute("src");
  defaultPortrait.hidden = false;

  identityCardLabels[0].textContent = "Identitas";
  identityCardValues[0].textContent = "SANTRI";
  identityCardLabels[1].textContent = "Institusi";
  identityCardValues[1].textContent = "SMK IT";

  updateStudentIdentities();
});

// === 5. EFEK 3D HOLOGRAM & EDIT BIODATA ===
visual.addEventListener("mousemove", (event) => {
  if (reducedMotion.matches) return;

  const rect = visual.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - 0.5;
  const y = (event.clientY - rect.top) / rect.height - 0.5;
  orbWrap.style.transform = `rotateY(${x * 12}deg) rotateX(${y * -10}deg)`;
});

visual.addEventListener("mouseleave", () => {
  orbWrap.style.transform = "rotateY(0deg) rotateX(0deg)";
});

editableFields.forEach((field) => {
  field.addEventListener("focus", () => {
    if (field.textContent.trim() === field.dataset.placeholder) {
      field.textContent = "";
    }
  });
  field.addEventListener("blur", () => {
    if (!field.textContent.trim()) {
      field.textContent = field.dataset.placeholder;
    }
    saveBiodata();
    updateStudentIdentities();
  });
});

editBio.addEventListener("click", () => {
  const isEditing = editBio.getAttribute("aria-pressed") !== "true";
  editBio.setAttribute("aria-pressed", String(isEditing));
  editBio.textContent = isEditing ? "Selesai mengedit" : "Edit biodata";

  editableFields.forEach((field) => {
    field.contentEditable = String(isEditing);
    field.setAttribute("aria-label", field.previousElementSibling.textContent);
  });

  if (isEditing) {
    editableFields[0].focus();
  } else {
    saveBiodata();
    updateStudentIdentities();
  }
});

function updateStudentIdentities() {
  const identities = Array.from(editableFields, (field, index) => ({
    label: field.previousElementSibling.textContent.trim(),
    value: field.textContent.trim() === field.dataset.placeholder
      ? "Belum diisi"
      : field.textContent.trim() || "Belum diisi",
    index
  }));

  const studentName = identities[0].value;
  const studentClass = identities[2].value;

  if (studentName !== "Belum diisi") {
    identityCardLabels[0].textContent = "Nama siswa";
    identityCardValues[0].textContent = studentName;
  }
  if (studentClass !== "Belum diisi") {
    identityCardLabels[1].textContent = "Kelas / jurusan";
    identityCardValues[1].textContent = studentClass;
  }

  studentIdentities.replaceChildren(...identities.map(({ label, value, index }) => {
    const card = document.createElement("article");
    card.className = "student-identity";
    card.style.setProperty("--card-index", index);
    card.setAttribute("aria-label", `${label}: ${value}`);

    const cardLabel = document.createElement("span");
    cardLabel.className = "object-label";
    cardLabel.textContent = label;

    const cardValue = document.createElement("strong");
    cardValue.textContent = value;

    card.append(cardLabel, cardValue);
    return card;
  }));
}

// === 6. RUANG EKSPLORASI 3D, ZONA SEKOLAH & KONTROL SENTUH ===
function moveCameraToSchoolZone() {
  camera.x = 0;
  camera.y = 0;
  camera.z = 540;
  camera.yaw = 0;
  camera.pitch = 0;
}

function resetCameraPosition() {
  camera.x = 0;
  camera.y = 0;
  camera.z = 0;
  camera.yaw = 0;
  camera.pitch = 0;
}

scan.addEventListener("click", () => {
  resetCameraPosition();
  if (reducedMotion.matches) {
    openRoom();
    return;
  }

  scan.disabled = true;
  const scanEffect = orbWrap.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(1.045)", filter: "brightness(1.45)" },
      { transform: "scale(1)" }
    ],
    { duration: 600, easing: "ease-out" }
  );
  scanEffect.onfinish = openRoom;
});

if (homeExploreBtn) {
  homeExploreBtn.addEventListener("click", () => {
    resetCameraPosition();
    openRoom();
  });
}

navSekolah.addEventListener("click", (event) => {
  event.preventDefault();
  moveCameraToSchoolZone();
  openRoom();
});

jumpToSchool.addEventListener("click", () => {
  if (camera.z < 300) {
    moveCameraToSchoolZone();
    jumpToSchool.textContent = "← Ke Zona Siswa";
  } else {
    resetCameraPosition();
    jumpToSchool.textContent = "Ke Zona Sekolah →";
  }
});

navLinks.forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.forEach((item) => item.classList.remove("active"));
    link.classList.add("active");
  });
});

window.addEventListener("scroll", () => {
  if (!exploreRoom.hidden) return;
  const biodataSection = document.getElementById("biodata");
  if (!biodataSection) return;

  const rect = biodataSection.getBoundingClientRect();
  const activeKey = rect.top <= 180 ? "biodata" : "beranda";

  navLinks.forEach((link) => {
    link.classList.toggle("active", link.dataset.nav === activeKey);
  });
}, { passive: true });

function openRoom() {
  if (!exploreRoom.hidden) return;

  previousFocus = document.activeElement;
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  exploreRoom.hidden = false;
  pressedKeys.clear();
  lastFrameTime = 0;
  jumpToSchool.textContent = camera.z >= 300 ? "← Ke Zona Siswa" : "Ke Zona Sekolah →";
  roomViewport.focus();
  roomFrame = requestAnimationFrame(updateRoom);
}

function leaveRoom() {
  if (exploreRoom.hidden) return;

  exploreRoom.hidden = true;
  document.body.style.overflow = previousOverflow;
  pressedKeys.clear();
  lookPointer = null;
  cancelAnimationFrame(roomFrame);
  roomFrame = 0;
  scan.disabled = false;
  if (previousFocus instanceof HTMLElement) previousFocus.focus();
}

function isPressed(key) {
  return pressedKeys.has(key);
}

function updateRoom(timestamp) {
  if (exploreRoom.hidden) {
    roomFrame = 0;
    return;
  }

  const delta = lastFrameTime
    ? Math.min((timestamp - lastFrameTime) / 1000, 0.05)
    : 0;
  lastFrameTime = timestamp;

  const forward = Number(isPressed("w")) - Number(isPressed("s"));
  const strafe = Number(isPressed("d")) - Number(isPressed("a"));
  const vertical = Number(isPressed("e")) - Number(isPressed("q"));
  const turn = 78 * delta;
  const movement = 240 * delta;
  const yawRadians = camera.yaw * Math.PI / 180;

  camera.yaw += (Number(isPressed("arrowright")) - Number(isPressed("arrowleft"))) * turn;
  camera.pitch = Math.max(
    -55,
    Math.min(
      55,
      camera.pitch + (Number(isPressed("arrowdown")) - Number(isPressed("arrowup"))) * turn
    )
  );
  camera.x -= (Math.sin(yawRadians) * forward + Math.cos(yawRadians) * strafe) * movement;
  camera.z += (Math.cos(yawRadians) * forward - Math.sin(yawRadians) * strafe) * movement;
  camera.y += vertical * movement;

  roomWorld.style.setProperty("--camera-x", `${camera.x}px`);
  roomWorld.style.setProperty("--camera-y", `${camera.y}px`);
  roomWorld.style.setProperty("--camera-z", `${camera.z}px`);
  roomWorld.style.setProperty("--camera-yaw", `${camera.yaw}deg`);
  roomWorld.style.setProperty("--camera-pitch", `${camera.pitch}deg`);

  const position = `POS ${Math.round(camera.x)} / ${Math.round(camera.y)} / ${Math.round(camera.z)}`;
  if (roomReadout.textContent !== position) roomReadout.textContent = position;
  roomFrame = requestAnimationFrame(updateRoom);
}

closeRoom.addEventListener("click", leaveRoom);

document.addEventListener("keydown", (event) => {
  if (exploreRoom.hidden) return;

  const key = event.key.toLowerCase();
  if (key === "escape") {
    event.preventDefault();
    leaveRoom();
    return;
  }

  if (["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
    event.preventDefault();
    pressedKeys.add(key);
  }
});

document.addEventListener("keyup", (event) => {
  pressedKeys.delete(event.key.toLowerCase());
});

touchControls.addEventListener("pointerdown", (event) => {
  const button = event.target.closest("[data-control]");
  if (!button) return;

  event.preventDefault();
  pressedKeys.add(button.dataset.control);
  button.classList.add("is-pressed");
  button.setPointerCapture(event.pointerId);
});

["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
  touchControls.addEventListener(eventName, (event) => {
    const button = event.target.closest("[data-control]");
    if (button) {
      pressedKeys.delete(button.dataset.control);
      button.classList.remove("is-pressed");
    }
  });
});

roomViewport.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "mouse" && event.button !== 0) return;

  lookPointer = event.pointerId;
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
  roomViewport.setPointerCapture(event.pointerId);
});

roomViewport.addEventListener("pointermove", (event) => {
  if (event.pointerId !== lookPointer) return;

  camera.yaw += (lastPointerX - event.clientX) * 0.16;
  camera.pitch = Math.max(-55, Math.min(55, camera.pitch + (event.clientY - lastPointerY) * 0.16));
  lastPointerX = event.clientX;
  lastPointerY = event.clientY;
});

["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
  roomViewport.addEventListener(eventName, () => {
    lookPointer = null;
  });
});

window.addEventListener("blur", () => {
  pressedKeys.clear();
  document.querySelectorAll(".touch-controls button.is-pressed").forEach((btn) => {
    btn.classList.remove("is-pressed");
  });
});

// === 7. JAM REAL-TIME WIB ===
function updateClock() {
  document.getElementById("clock").textContent = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).format(new Date());
}

loadBiodata();
updateClock();
setInterval(updateClock, 1000);