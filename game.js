const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const message = document.getElementById("message");
const messageTitle = document.getElementById("messageTitle");
const messageText = document.getElementById("messageText");
const restartButton = document.getElementById("restartButton");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const GRAVITY = 0.42;
const PLAYER_SIZE = 28;
const MOVE_SPEED = 0.48;
const MAX_HORIZONTAL_SPEED = 5.2;

const NORMAL_JUMP = -11.4;
const HELD_JUMP = -17.0;

const TOTAL_HEIGHT = 200;
const PLATFORM_GAP = 50;

const keys = {};

let player;
let platforms;
let cameraY;
let highestHeight;
let gameOver;
let won;
let lastTime = 0;

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();

  keys[key] = true;

  if (["w", "a", "s", "d"].includes(key)) {
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  keys[event.key.toLowerCase()] = false;
});

restartButton.addEventListener("click", resetGame);

function resetGame() {
  player = {
    x: WIDTH / 2 - PLAYER_SIZE / 2,
    y: HEIGHT - 155,
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
    vx: 0,
    vy: 0
  };

  platforms = [];
  cameraY = 0;
  highestHeight = 0;
  gameOver = false;
  won = false;

  message.classList.remove("show");

  createPlatforms();
}

function createPlatforms() {
  const startPlatform = {
    number: 0,
    x: WIDTH / 2,
    y: HEIGHT - 95,
    width: 145,
    height: 16,
    landed: false,
    endPlatform: false,
    spikes: []
  };

  platforms.push(startPlatform);

  let routeX = startPlatform.x;

  for (let level = 1; level <= TOTAL_HEIGHT; level++) {
    const isEndPlatform = level === TOTAL_HEIGHT;
    const y = HEIGHT - 95 - level * PLATFORM_GAP;

    if (isEndPlatform) {
      platforms.push({
        number: level,
        x: WIDTH / 2,
        y,
        width: 350,
        height: 16,
        landed: false,
        endPlatform: true,
        spikes: []
      });

      continue;
    }

    let routeMovement = randomBetween(-150, 150);

    // Prevent the route platforms from turning into a nearly straight column.
    if (Math.abs(routeMovement) < 55) {
      routeMovement = routeMovement < 0 ? -55 : 55;
    }

    routeX = clamp(routeX + routeMovement, 75, WIDTH - 75);

    const routePlatform = {
      number: level,
      x: routeX,
      y,
      width: randomBetween(108, 145),
      height: 16,
      landed: false,
      endPlatform: false,
      spikes: []
    };

    addSpikes(routePlatform);
    platforms.push(routePlatform);

    // Add one extra platform on about 72% of levels.
    if (Math.random() < 0.72) {
      const width = randomBetween(78, 118);
      let extraX;
      let attempts = 0;

      do {
        extraX = randomBetween(
          width / 2 + 10,
          WIDTH - width / 2 - 10
        );

        attempts++;
      } while (
        Math.abs(extraX - routeX) < 115 &&
        attempts < 20
      );

      const extraPlatform = {
        number: level,
        x: extraX,
        y: y + randomBetween(-12, 12),
        width,
        height: 16,
        landed: false,
        endPlatform: false,
        spikes: []
      };

      addSpikes(extraPlatform);
      platforms.push(extraPlatform);
    }
  }
}

function addSpikes(platform) {
  const heightNumber = platform.number;

  // No spikes before 100 platforms high.
  if (heightNumber <= 100) return;

  // Heights 101–150: occasional small stationary groups.
  if (heightNumber <= 150) {
    if (Math.random() > 0.20) return;

    platform.spikes.push({
      type: "smallGroup",
      x: randomSpikeX(platform, 74),
      offset: 0,
      speed: 0,
      direction: 1,
      count: Math.random() < 0.5 ? 3 : 4
    });

    return;
  }

  // Heights 151–199: somewhat more likely mixed hazards.
  if (Math.random() > 0.27) return;

  const types = [
    "smallGroup",
    "longSingle",
    "movingSmallGroup",
    "movingLongGroup"
  ];

  const type = types[Math.floor(Math.random() * types.length)];

  if (type === "smallGroup") {
    platform.spikes.push({
      type,
      x: randomSpikeX(platform, 74),
      offset: 0,
      speed: 0,
      direction: 1,
      count: Math.random() < 0.5 ? 3 : 4
    });
  }

  if (type === "longSingle") {
    platform.spikes.push({
      type,
      x: randomSpikeX(platform, 22),
      offset: 0,
      speed: 0,
      direction: 1,
      count: 1
    });
  }

  if (type === "movingSmallGroup") {
    platform.spikes.push({
      type,
      x: randomSpikeX(platform, 75),
      offset: 0,
      speed: randomBetween(0.55, 1.15),
      direction: Math.random() < 0.5 ? -1 : 1,
      count: Math.random() < 0.5 ? 3 : 4
    });
  }

  if (type === "movingLongGroup") {
    platform.spikes.push({
      type,
      x: randomSpikeX(platform, 66),
      offset: 0,
      speed: randomBetween(0.45, 0.95),
      direction: Math.random() < 0.5 ? -1 : 1,
      count: Math.random() < 0.5 ? 2 : 3
    });
  }
}

function randomSpikeX(platform, groupWidth) {
  const left = platform.x - platform.width / 2 + 14;
  const right = platform.x + platform.width / 2 - groupWidth - 14;

  return randomBetween(left, Math.max(left, right));
}

function update(delta) {
  if (gameOver || won) return;

  const dt = Math.min(delta / 16.67, 1.8);

  if (keys.a) player.vx -= MOVE_SPEED * dt;
  if (keys.d) player.vx += MOVE_SPEED * dt;

  if (!keys.a && !keys.d) {
    player.vx *= Math.pow(0.8, dt);
  }

  player.vx = clamp(
    player.vx,
    -MAX_HORIZONTAL_SPEED,
    MAX_HORIZONTAL_SPEED
  );

  player.x += player.vx * dt;

  if (player.x > WIDTH) player.x = -player.width;
  if (player.x + player.width < 0) player.x = WIDTH;

  player.vy += GRAVITY * dt;
  player.y += player.vy * dt;

  updateMovingSpikes(dt);
  checkPlatformLandings();
  checkSpikeCollisions();
  updateHighestHeight();

  if (player.y - cameraY < HEIGHT * 0.31) {
    cameraY = player.y - HEIGHT * 0.31;
  }

  if (player.y - cameraY > HEIGHT + 70) {
    endGame(false);
  }
}

function updateHighestHeight() {
  const startY = HEIGHT - 95;
  const heightReached = Math.floor(
    (startY - player.y) / PLATFORM_GAP
  );

  highestHeight = Math.max(
    highestHeight,
    clamp(heightReached, 0, TOTAL_HEIGHT)
  );
}

function updateMovingSpikes(dt) {
  for (const platform of platforms) {
    for (const spike of platform.spikes) {
      if (!spike.type.includes("moving")) continue;

      const groupWidth =
        spike.type === "movingLongGroup"
          ? spike.count * 22
          : spike.count * 18;

      const minOffset = -26;
      const maxOffset = Math.max(
        minOffset,
        platform.width - groupWidth - 30
      );

      spike.offset += spike.speed * spike.direction * dt;

      if (spike.offset < minOffset) {
        spike.offset = minOffset;
        spike.direction = 1;
      }

      if (spike.offset > maxOffset) {
        spike.offset = maxOffset;
        spike.direction = -1;
      }
    }
  }
}

function checkPlatformLandings() {
  if (player.vy <= 0) return;

  const playerBottom = player.y + player.height;
  const previousBottom = playerBottom - player.vy;

  for (const platform of platforms) {
    const platformLeft = platform.x - platform.width / 2;
    const platformRight = platform.x + platform.width / 2;

    const overlapsPlatform =
      player.x + player.width > platformLeft &&
      player.x < platformRight;

    const crossedPlatformTop =
      previousBottom <= platform.y &&
      playerBottom >= platform.y;

    if (!overlapsPlatform || !crossedPlatformTop) continue;

    player.y = platform.y - player.height;

    if (platform.endPlatform) {
      player.vy = 0;
      endGame(true);
      return;
    }

    player.vy = keys.w ? HELD_JUMP : NORMAL_JUMP;
    return;
  }
}

function checkSpikeCollisions() {
  for (const platform of platforms) {
    for (const spike of platform.spikes) {
      const spikeBoxes = getSpikeBoxes(platform, spike);

      for (const box of spikeBoxes) {
        const collided =
          player.x < box.x + box.width &&
          player.x + player.width > box.x &&
          player.y < box.y + box.height &&
          player.y + player.height > box.y;

        // Spikes damage from the top, sides, and bottom.
        if (collided) {
          endGame(false);
          return;
        }
      }
    }
  }
}

function getSpikeBoxes(platform, spike) {
  const boxes = [];

  let spikeWidth;
  let spikeHeight;
  let count;

  if (
    spike.type === "smallGroup" ||
    spike.type === "movingSmallGroup"
  ) {
    spikeWidth = 15;
    spikeHeight = PLAYER_SIZE / 2;
    count = spike.count;
  } else {
    spikeWidth = 18;
    spikeHeight = PLAYER_SIZE * 1.5;
    count = spike.count;
  }

  const startX = spike.x + spike.offset;

  for (let i = 0; i < count; i++) {
    boxes.push({
      x: startX + i * (spikeWidth + 3),
      y: platform.y - spikeHeight,
      width: spikeWidth,
      height: spikeHeight
    });
  }

  return boxes;
}

function endGame(playerWon) {
  if (gameOver || won) return;

  won = playerWon;
  gameOver = !playerWon;

  messageTitle.textContent = playerWon ? "The End" : "Game Over";

  messageText.textContent = playerWon
    ? "You reached 200 platforms high!"
    : `Highest height: ${highestHeight} / ${TOTAL_HEIGHT}`;

  restartButton.textContent = playerWon ? "Play Again" : "Restart";
  message.classList.add("show");
}

function draw() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  drawBackground();
  drawPlatforms();
  drawPlayer();
  drawHUD();
}

function drawBackground() {
  ctx.fillStyle = "#75c9f5";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";

  for (let i = 0; i < 10; i++) {
    const x = (i * 91 + 30) % WIDTH;
    const y = ((i * 127 - cameraY * 0.15) % (HEIGHT + 100)) - 50;

    ctx.beginPath();
    ctx.ellipse(x, y, 50, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlatforms() {
  for (const platform of platforms) {
    const screenY = platform.y - cameraY;

    if (screenY < -80 || screenY > HEIGHT + 80) continue;

    ctx.beginPath();
    ctx.ellipse(
      platform.x,
      screenY,
      platform.width / 2,
      platform.height / 2,
      0,
      0,
      Math.PI * 2
    );

    ctx.fillStyle = platform.endPlatform ? "#facc15" : "#22c55e";
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = platform.endPlatform ? "#a16207" : "#15803d";
    ctx.stroke();

    if (platform.endPlatform) {
      ctx.fillStyle = "#713f12";
      ctx.font = "bold 16px Arial";
      ctx.textAlign = "center";
      ctx.fillText("FINAL PLATFORM", platform.x, screenY + 5);
    }

    for (const spike of platform.spikes) {
      drawSpikes(spike, platform, screenY);
    }
  }
}

function drawSpikes(spike, platform, screenY) {
  const boxes = getSpikeBoxes(platform, spike);

  for (const box of boxes) {
    ctx.beginPath();
    ctx.moveTo(box.x, screenY);
    ctx.lineTo(box.x + box.width / 2, screenY - box.height);
    ctx.lineTo(box.x + box.width, screenY);
    ctx.closePath();

    ctx.fillStyle = "#ef4444";
    ctx.fill();

    ctx.lineWidth = 2;
    ctx.strokeStyle = "#7f1d1d";
    ctx.stroke();
  }
}

function drawPlayer() {
  const screenY = player.y - cameraY;

  ctx.fillStyle = "#4f46e5";
  ctx.fillRect(player.x, screenY, player.width, player.height);

  ctx.lineWidth = 3;
  ctx.strokeStyle = "#1e1b4b";
  ctx.strokeRect(player.x, screenY, player.width, player.height);

  ctx.fillStyle = "white";
  ctx.fillRect(player.x + 6, screenY + 7, 5, 5);
  ctx.fillRect(player.x + 17, screenY + 7, 5, 5);
}

function drawHUD() {
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.fillRect(WIDTH - 145, 12, 133, 46);

  ctx.fillStyle = "white";
  ctx.textAlign = "center";

  ctx.font = "bold 16px Arial";
  ctx.fillText("Height", WIDTH - 78, 31);

  ctx.font = "bold 18px Arial";
  ctx.fillText(`${highestHeight} / ${TOTAL_HEIGHT}`, WIDTH - 78, 51);
}

function gameLoop(timestamp) {
  const delta = timestamp - lastTime;
  lastTime = timestamp;

  update(delta);
  draw();

  requestAnimationFrame(gameLoop);
}

function randomBetween(min, max) {
  return Math.random() * (max - min) + min;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

resetGame();
requestAnimationFrame(gameLoop);