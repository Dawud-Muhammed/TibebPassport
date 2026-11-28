// Editable source for Tibeb's chapter button. Run with Node to regenerate the Rive asset.
import { writeFileSync } from "node:fs";
import { Buffer } from "node:buffer";

const bytes = [];
const uint = (value) => {
  while (value >= 128) {
    bytes.push((value % 128) | 128);
    value = Math.floor(value / 128);
  }
  bytes.push(value);
};
const scalar = (key, value) => {
  uint(key);
  const data = Buffer.alloc(4);
  data.writeFloatLE(value);
  bytes.push(...data);
};
const integer = (key, value) => {
  uint(key);
  uint(value);
};
const string = (key, value) => {
  const data = Buffer.from(value);
  uint(key);
  uint(data.length);
  bytes.push(...data);
};
const color = (value) => {
  uint(37);
  const data = Buffer.alloc(4);
  data.writeUInt32LE(value);
  bytes.push(...data);
};
const object = (type, fields) => {
  uint(type);
  fields();
  uint(0);
};
const parent = (id) => integer(5, id);

bytes.push(...Buffer.from("RIVE"), 7, 0, 0, 0);
object(23, () => {}); // Backboard
object(1, () => {
  string(4, "Woven mark");
  scalar(7, 128);
  scalar(8, 128);
});
object(2, () => {
  string(4, "Centre");
  parent(0);
  scalar(13, 64);
  scalar(14, 64);
});
let nextId = 2;
function thread(name, x, y, angle, length, width, ink) {
  const shape = nextId;
  object(3, () => {
    string(4, name);
    parent(1);
    scalar(13, x);
    scalar(14, y);
    scalar(15, angle);
  });
  object(7, () => {
    parent(shape);
    scalar(20, length);
    scalar(21, width);
  });
  object(20, () => parent(shape));
  object(18, () => {
    parent(shape + 2);
    color(ink);
  });
  nextId += 4;
}
function diamond(radius, width, ink) {
  const corners = [
    [0, -radius],
    [radius, 0],
    [0, radius],
    [-radius, 0],
  ];
  corners.forEach(([x, y], index) => {
    const [toX, toY] = corners[(index + 1) % 4];
    thread(
      "Thread " + index,
      (x + toX) / 2,
      (y + toY) / 2,
      Math.atan2(toY - y, toX - x),
      Math.hypot(toX - x, toY - y),
      width,
      ink,
    );
  });
}
diamond(48, 6, 0xfff7e8ce);
diamond(31, 5, 0xffd7a95c);
thread("Seed", 0, 0, Math.PI / 4, 20, 20, 0xfff7e8ce);

// One quarter turn. The mark finishes in the same pose and can be replayed on each click.
object(31, () => {
  string(55, "Turn");
  integer(56, 30);
  integer(57, 10);
});
object(25, () => integer(51, 1));
object(26, () => integer(53, 15));
object(30, () => {
  integer(68, 1);
  scalar(70, 0);
});
object(30, () => {
  integer(67, 10);
  integer(68, 1);
  scalar(70, Math.PI / 2);
});

// An entry transition starts the turn once whenever the button resets this machine.
object(53, () => string(55, "Chapter"));
object(57, () => string(138, "Turn layer"));
object(61, () => integer(149, 0));
object(63, () => {});
object(65, () => integer(151, 0));
object(64, () => {});
object(62, () => {});

writeFileSync(
  new URL("../../../public/film/woven-mark.riv", import.meta.url),
  Buffer.from(bytes),
);
