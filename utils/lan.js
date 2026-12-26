import { networkInterfaces } from "node:os";

// Prefer the interface the DM used. Never build invitations from the Host header.
export function lanAddresses(socket, interfaces = networkInterfaces()) {
  const local = socket.localAddress?.replace(/^::ffff:/, "");
  const addresses = new Set();
  for (const entry of Object.values(interfaces).flat()) {
    if (entry?.family !== "IPv4" || entry.internal) continue;
    if (process.env.HOST && process.env.HOST !== "0.0.0.0" && process.env.HOST !== entry.address) continue;
    if (/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(entry.address)) {
      addresses.add(entry.address);
    }
  }
  return [...addresses].sort((a, b) => Number(b === local) - Number(a === local))
    .map(ip => `http://${ip}:${socket.localPort}/campaigns`);
}
