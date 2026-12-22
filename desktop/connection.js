// Runs in the connection window (connection.html).
const form = document.getElementById("form");
const address = document.getElementById("address");
const row = document.getElementById("address-row");
const message = document.getElementById("message");
const save = document.getElementById("save");
const mode = () => new FormData(form).get("mode");

function refresh() {
  const server = mode() === "server";
  row.hidden = !server;
  save.textContent = server ? "Bağlan" : "Bu bilgisayarı kullan";
}
form.addEventListener("change", () => {
  message.textContent = "";
  refresh();
  if (mode() === "server") address.focus();
});
address.addEventListener("input", () => {
  message.textContent = "";
});
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  save.disabled = true;
  message.textContent = "";
  if (mode() === "server") save.textContent = "Bağlanılıyor…";
  // The window closes when this succeeds.
  const { error } = await window.connection.save({
    mode: mode(),
    address: address.value,
  });
  message.textContent = error ?? "";
  save.disabled = false;
  refresh();
});
document
  .getElementById("cancel")
  .addEventListener("click", () => window.connection.cancel());
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") window.connection.cancel();
});

void window.connection.load().then((current) => {
  form.elements.mode.value = current.mode;
  address.value = current.origin;
  refresh();
});
