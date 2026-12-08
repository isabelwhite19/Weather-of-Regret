// ==========================================
// THE WEATHER OF REGRET
// ==========================================

let rainVideo; // MP4/WebM video element for rain
let imgFrame, imgStreak;
let imgWindow, imgRust;
let cloudImgs = [];
let memoryImgs = [];
let bgMusic;    // lalaland.mp3
let rainSound;  // rain.mp3
let windSound;  // wind.wav

let currentAsset = null;
let assetsLoaded = false;
let audioStarted = false;
let nextSpawnTime = 0;

// Helper that works reliably in BOTH p5.js 1.x and p5.js 2.0
function loadImageAsync(path) {
  return new Promise((resolve, reject) => {
    loadImage(
      path,
      (img) => resolve(img),
      (err) => reject(err)
    );
  });
}

async function setup() {
  createCanvas(windowWidth, windowHeight);
  imageMode(CENTER);
  textFont('Georgia');

  try {
    // 1. Load rain video (MP4/WebM first for Chrome compatibility)
    rainVideo = createVideo(['rainonwindow.mp4', 'rainonwindow.webm', 'rainonwindow.mov']);
    rainVideo.elt.muted = true;
    rainVideo.elt.playsInline = true;
    rainVideo.elt.loop = true;
    rainVideo.volume(0);
    rainVideo.hide();

    // Helper that logs a warning instead of crashing setup if one file fails
    const safeLoad = (path) =>
      loadImageAsync(path).catch(() => {
        console.warn(`Could not load image: ${path}`);
        return null;
      });

    // 2. Load structural and texture assets safely
    [imgFrame, imgStreak, imgWindow, imgRust] = await Promise.all([
      safeLoad('blackframe.png'),
      safeLoad('pencilstreak.png'),
      safeLoad('windowpane.png'),
      safeLoad('rustsquare.png')
    ]);

    // 3. Load clouds safely
    let cloudBase = await safeLoad('cloud.png');
    if (cloudBase) {
      cloudImgs.push(cloudBase, cloudBase, cloudBase);
    }

    // 4. Safely load memories 1 through 7
    let memoryPromises = [];
    for (let i = 1; i <= 7; i++) {
      memoryPromises.push(safeLoad(`memory${i}.png`));
    }

    let loadedMemories = await Promise.all(memoryPromises);
    memoryImgs = loadedMemories.filter((img) => img !== null);

    // 5. Initialize HTML5 audio elements
    bgMusic = createAudio('lalaland.mp3');
    bgMusic.elt.loop = true;
    bgMusic.volume(0.4);

    rainSound = createAudio('rain.mp3');
    rainSound.elt.loop = true;
    rainSound.volume(0.15);

    windSound = createAudio('wind.wav');
    windSound.volume(0.35);

    assetsLoaded = true;
  } catch (err) {
    console.error('Error during setup initialization:', err);
    assetsLoaded = true; // Allow entering sketch even if a non-critical asset errors
  }
}

function draw() {
  // Waiting screen while loading or awaiting Chrome user gesture
  if (!assetsLoaded || !audioStarted) {
    background(20, 22, 28);
    fill(220, 220, 240, 200);
    textAlign(CENTER, CENTER);
    textSize(18);

    if (!assetsLoaded) {
      text('Loading handmade assets...', width / 2, height / 2);
    } else {
      text('The Weather of Regret\n\n[ Click anywhere to enter & start audio ]', width / 2, height / 2);
    }
    return;
  }

  // 1. BASE BACKGROUND: Clean dark paper tone
  background(30, 32, 40);

  // 2. PAPER & TEXTURE BACKGROUND LAYER
  if (imgRust) {
    push();
    blendMode(BLEND);
    tint(255, 60);
    image(imgRust, width / 2, height / 2, width, height);
    pop();
  }

  // 3. WEATHER / DYNAMIC VIDEO RAIN LAYER
  push();
  blendMode(SCREEN);
  // Only draw video once Chrome has buffered valid video frames (readyState >= 2)
  if (rainVideo && rainVideo.elt && rainVideo.elt.readyState >= 2) {
    tint(255, 60);
    image(rainVideo, width / 2, height / 2, width, height);
  }

  if (imgStreak) {
    tint(255, 40);
    image(imgStreak, width / 2, height / 2, width, height);
  }
  pop();

  // 4. THREE SLOWLY DRIFTING CLOUD LAYERS
  push();
  blendMode(SCREEN);
  for (let i = 0; i < cloudImgs.length; i++) {
    if (!cloudImgs[i]) continue;
    let speedOffset = i * 150;
    let cX = map(noise(frameCount * 0.0002 + speedOffset), 0, 1, width * 0.15, width * 0.85);
    let cY = map(noise(frameCount * 0.0003 + 500 + speedOffset), 0, 1, height * 0.3, height * 0.7);

    let cloudAlpha = map(sin(frameCount * 0.0006 + i), -1, 1, 10, 35);
    tint(255, cloudAlpha);
    image(cloudImgs[i], cX, cY, width * 0.8, height * 0.5);
  }
  pop();

  // 5. FULL-SCREEN WINDOWPANE LAYER
  if (imgWindow) {
    push();
    blendMode(MULTIPLY);
    tint(255, 140);
    image(imgWindow, width / 2, height / 2, width, height);
    pop();
  }

  // 6. THE ACTIVE MEMORY (Blended into atmosphere using SCREEN mode)
  if (currentAsset) {
    currentAsset.update();
    currentAsset.display();
  }

  if (millis() > nextSpawnTime && (!currentAsset || currentAsset.isDead())) {
    spawnNewMemory();
  }

  // 7. OUTER VIGNETTE FRAME
  if (imgFrame) {
    push();
    blendMode(MULTIPLY);
    tint(255, 200);
    image(imgFrame, width / 2, height / 2, width, height);
    pop();
  }

  // 8. INTERACTION HINT
  push();
  fill(220, 220, 240, 80);
  textAlign(CENTER, CENTER);
  textSize(12);
  text('move cursor gently to alter the wind & interact with memories', width / 2, height - 25);
  pop();
}

// Chrome requires a user click before starting audio or unmuted media
function mousePressed() {
  if (assetsLoaded && !audioStarted) {
    if (rainVideo) {
      rainVideo.elt.muted = true;
      rainVideo.loop();
    }
    if (bgMusic) bgMusic.play();
    if (rainSound) rainSound.play();

    audioStarted = true;
    spawnNewMemory();
    nextSpawnTime = millis() + 5000;
  }
}

function spawnNewMemory() {
  if (memoryImgs.length === 0) return;

  let chosenImg = random(memoryImgs);
  let startX = random(width * 0.3, width * 0.7);
  let startY = random(height * 0.55, height * 0.75);

  currentAsset = new DriftingAsset(chosenImg, 0.15, startX, startY);
  nextSpawnTime = millis() + 5000;
}

// ==========================================
// DRIFTING ASSET CLASS (Atmospherically Blended)
// ==========================================
class DriftingAsset {
  constructor(img, baseScale, startX, startY) {
    this.img = img;
    this.x = startX;
    this.y = startY;
    this.scale = baseScale * random(0.9, 1.1);

    this.noiseOffset = random(10000);
    this.lifespan = 450;
    this.age = 0;
    this.currentAlpha = 0;
    this.maxAlpha = 200;
    this.isHovered = false;
  }

  update() {
    this.age++;

    let n = noise(this.noiseOffset + frameCount * 0.001);
    let driftX = map(n, 0, 1, -0.15, 0.15);
    let windX = map(mouseX, 0, width, -0.1, 0.1);

    this.x += driftX + windX;
    this.y -= 0.04;

    let fadeInTime = 90;
    let fadeOutTime = 90;
    if (this.age < fadeInTime) {
      this.currentAlpha = map(this.age, 0, fadeInTime, 0, this.maxAlpha);
    } else if (this.age > this.lifespan - fadeOutTime) {
      this.currentAlpha = map(this.age, this.lifespan - fadeOutTime, this.lifespan, this.maxAlpha, 0);
    } else {
      this.currentAlpha = this.maxAlpha;
    }

    let d = dist(mouseX, mouseY, this.x, this.y);
    if (d < 120) {
      if (!this.isHovered) {
        this.isHovered = true;
        if (windSound) {
          windSound.time(0);
          windSound.play();
        }
      }

      let angle = atan2(this.y - mouseY, this.x - mouseX);
      this.x += cos(angle) * 0.3;
      this.y += sin(angle) * 0.3;
    } else {
      this.isHovered = false;
    }
  }

  display() {
    if (!this.img) return;

    push();
    translate(this.x, this.y);
    blendMode(SCREEN);
    tint(255, this.currentAlpha);

    let drawWidth = this.img.width * this.scale;
    let drawHeight = this.img.height * this.scale;

    image(this.img, 0, 0, drawWidth, drawHeight);
    pop();
  }

  isDead() {
    return this.age >= this.lifespan || this.y < -150;
  }
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}