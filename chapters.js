const player = document.getElementById("yt-player");
const base = player.src.split("?")[0];     // the URL without any ?start=...

document.querySelectorAll(".chapters button").forEach((btn) => {
  btn.addEventListener("click", () => {
    player.src = `${base}?start=${btn.dataset.time}&autoplay=1`;
  });
});