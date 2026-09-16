// Render a complete, high-resolution branded ID card, keeping the permanent QR.
export async function downloadBadge(
  profile: Record<string, any>,
  role: string,
  qr: string,
) {
  const load = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () =>
        reject(new Error("Could not load badge artwork. Please try again."));
      image.src = src;
    });
  const [logo, code, photo] = await Promise.all([
    load("/asli-ageing-fest.png"),
    load(qr),
    profile.profile_image ? load(profile.profile_image) : Promise.resolve(null),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 5000;
  const c = canvas.getContext("2d")!;
  if (!c) throw new Error("Badge download is not supported in this browser.");
  c.fillStyle = "#ffffff";
  c.fillRect(0, 0, 900, 1800);
  c.fillStyle = "#173c38";
  c.fillRect(0, 0, 900, 370);
  c.drawImage(logo, 340, 20, 220, 220);
  c.textAlign = "center";
  c.fillStyle = "#ffffff";
  c.font = "bold 38px Arial";
  c.fillText("ASLI Ageing Fest Chennai", 450, 292);
  c.font = "24px Arial";
  c.fillText("28 & 29 September 2026", 450, 336);
  let y = 420;
  c.fillStyle = "#947336";
  c.font = "bold 23px Arial";
  c.fillText(role.toUpperCase(), 450, y);
  y += 35;
  if (photo) {
    c.save();
    c.beginPath();
    c.arc(450, y + 60, 60, 0, Math.PI * 2);
    c.clip();
    c.drawImage(photo, 390, y, 120, 120);
    c.restore();
  } else {
    c.fillStyle = "#e6eee6";
    c.beginPath();
    c.arc(450, y + 60, 60, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#173c38";
    c.font = "bold 38px Arial";
    c.fillText(
      (profile.first_name?.[0] || "") + (profile.last_name?.[0] || ""),
      450,
      y + 74,
    );
  }
  y += 170;
  function text(value: string, size: number, bold = false) {
    c.fillStyle = "#173c38";
    c.font = `${bold ? "bold " : ""}${size}px Arial`;
    let line = "";
    for (const word of String(value || "").split(" ")) {
      const next = line ? line + " " + word : word;
      if (c.measureText(next).width > 780 && line) {
        c.fillText(line, 450, y);
        y += size + 12;
        line = word;
      } else line = next;
    }
    if (line) {
      if (c.measureText(line).width > 780) c.fillText(line, 450, y, 780);
      else c.fillText(line, 450, y);
      y += size + 16;
    }
  }
  text(profile.first_name + " " + profile.last_name, 40, true);
  text(profile.designation, 28);
  text(profile.organisation, 30, true);
  text(profile.asli_member ? "ASLI Member" : "Non ASLI Member", 22);
  y += 12;
  c.drawImage(code, 210, y, 480, 480);
  y += 510;
  if (profile.linkedin_url) text(profile.linkedin_url, 21);
  y += 10;
  text("Show this card at registration, food and gifting.", 23);
  text("Share your badge to make a connection.", 23);
  y += 30;
  c.strokeStyle = "#dce4df";
  c.beginPath();
  c.moveTo(70, y);
  c.lineTo(830, y);
  c.stroke();
  y += 45;
  text("ONE BADGE. EVERY CONNECTION.", 22, true);
  // Crop to content rather than leave a blank footer, preserving high resolution.
  const output = document.createElement("canvas");
  output.width = 900;
  output.height = y + 30;
  output.getContext("2d")!.drawImage(canvas, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) =>
    output.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not export badge."))),
      "image/png",
    ),
  );
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ASLI-Ageing-Fest-${profile.first_name}-${profile.last_name}-ID.png`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
