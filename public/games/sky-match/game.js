// Sky Match — reusable game logic.
// Pure functions + a small state machine so tests can exercise real behavior.

export const SYMBOLS = ["☀️", "🌧️", "⛅", "❄️", "🌈", "🍃"];
export const WIN_SCORE = 3;

// Build a round: one target symbol plus three labeled choices (target + 2 dummies).
// `rng` is injectable for deterministic tests.
export function makeRound(rng = Math.random) {
  const pool = [...SYMBOLS];
  // Fisher–Yates shuffle using the provided rng.
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const target = pool[0];
  const choices = [target, pool[1], pool[2]];
  // Shuffle the three choices so the target isn't always first.
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return { target, choices };
}

// Create a fresh game state.
export function createGame(rng = Math.random) {
  const round = makeRound(rng);
  return { score: 0, won: false, round };
}

// Evaluate a choice. Returns { state, result } where result is:
//   "correct"  -> score +1 (and won if it reaches WIN_SCORE)
//   "wrong"    -> friendly feedback, round preserved
export function choose(state, choice) {
  if (state.won) return { state, result: "already-won" };

  const next = { ...state, round: state.round };
  if (choice === state.round.target) {
    next.score = state.score + 1;
    if (next.score >= WIN_SCORE) {
      next.won = true;
    } else {
      next.round = makeRound(state._rng || Math.random);
    }
    return { state: next, result: "correct" };
  }
  // Wrong: keep the same round and score.
  return { state: next, result: "wrong" };
}

// Reset the game to a fresh round with score 0.
export function restart(rng = Math.random) {
  return createGame(rng);
}

// Friendly, kid-appropriate feedback messages.
export const FEEDBACK = {
  correct: ["Great match! 🎉", "You got it!", "Nice sky spot!"],
  wrong: ["Not that one — try again!", "Close! Look for the target.", "Oops, keep going!"],
  win: "You matched them all — you win! 🏆",
};

export function feedbackFor(result, rng = Math.random) {
  const bank = FEEDBACK[result] || [result];
  return bank[Math.floor(rng() * bank.length)];
}

// ---- Browser wiring (only runs when loaded in a page) ---------------------
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    const targetEl = document.getElementById("target");
    const choicesEl = document.getElementById("choices");
    const scoreEl = document.getElementById("score");
    const statusEl = document.getElementById("status");
    const winOverlay = document.getElementById("win");
    const playAgainBtn = document.getElementById("play-again");

    let game = createGame();
    // Remember rng so advancing rounds stay consistent.
    game._rng = Math.random;

    function render() {
      targetEl.textContent = game.round.target;
      scoreEl.textContent = String(game.score);

      choicesEl.innerHTML = "";
      game.round.choices.forEach((choice, i) => {
        const btn = document.createElement("button");
        btn.className = "choice";
        btn.textContent = choice;
        btn.setAttribute("aria-label", `Choice ${i + 1}: ${choice}`);
        btn.dataset.index = String(i);
        btn.addEventListener("click", () => onPick(choice));
        choicesEl.appendChild(btn);
      });

      statusEl.textContent = "Find the symbol that matches the target!";
      winOverlay.hidden = !game.won;
    }

    function onPick(choice) {
      const { state, result } = choose(game, choice);
      game = state;
      if (result === "correct") {
        statusEl.textContent = feedbackFor("correct");
      } else if (result === "wrong") {
        statusEl.textContent = feedbackFor("wrong");
      } else if (result === "already-won") {
        statusEl.textContent = feedbackFor("win");
      }
      render();
    }

    playAgainBtn.addEventListener("click", () => {
      game = restart();
      statusEl.textContent = "Find the symbol that matches the target!";
      render();
    });

    // Keyboard shortcuts 1/2/3 (Enter/Space work natively on focused buttons).
    document.addEventListener("keydown", (e) => {
      if (game.won && e.key === "Enter") return; // let Play again handle it
      const map = { "1": 0, "2": 1, "3": 2 };
      if (e.key in map && !game.won) {
        const choice = game.round.choices[map[e.key]];
        if (choice !== undefined) onPick(choice);
      }
    });

    render();
  });
}
